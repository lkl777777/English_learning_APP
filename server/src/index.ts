import cors from "cors";
import "dotenv/config";
import express from "express";
import { existsSync } from "node:fs";
import path from "node:path";
import { generateArticleImage, inferArticleDifficulty } from "./articleImages.js";
import { fetchArticleFromUrl } from "./crawler.js";
import { fetchCuratedCandidates } from "./curatedSources.js";
import { prisma, getDefaultUser, startOfDay } from "./db.js";
import { estimateReadingTime, fail, inferSentence, mockVocabularyAnalysis, ok, parseJsonArray } from "./utils.js";
import { pickReviewWords } from "./review.js";
import { pickRecommendationForDate, toArticleCreateData } from "./recommendations.js";

const app = express();
const port = Number(process.env.PORT || 4000);
const clientDistPath = path.resolve(process.cwd(), "client/dist");
const clientIndexPath = path.join(clientDistPath, "index.html");

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://127.0.0.1:5173" }));
app.use(express.json({ limit: "8mb" }));

app.get("/api/health", (_req, res) => ok(res, { status: "ok" }));

app.get("/api/dashboard", async (_req, res) => {
  const user = await getDefaultUser();
  const today = startOfDay();
  const [task, stats, speakingTopic, reviewSession] = await Promise.all([
    prisma.readingTask.findUnique({ where: { userId_date: { userId: user.id, date: today } }, include: { article: true } }),
    prisma.$transaction([
      prisma.article.count(),
      prisma.highlight.count({ where: { userId: user.id } }),
      prisma.vocabulary.count({ where: { userId: user.id, masteryLevel: "mastered" } }),
      prisma.vocabulary.count({ where: { userId: user.id, masteryLevel: { not: "mastered" } } })
    ]),
    prisma.speakingTopic.findFirst({ where: { userId: user.id, date: today } }),
    prisma.reviewSession.findFirst({ where: { userId: user.id, date: today }, orderBy: { createdAt: "desc" } })
  ]);

  ok(res, {
    user,
    todayArticle: task?.article || null,
    readingStatus: task?.status || "pending",
    reviewCompleted: Boolean(reviewSession),
    speakingReviewCompleted: false,
    todayReviewCount: user.dailyReviewCount,
    speakingTopic: speakingTopic ? { ...speakingTopic, keywords: parseJsonArray(speakingTopic.keywords) } : null,
    streakDays: task?.status === "completed" ? 1 : 0,
    totalArticles: stats[0],
    totalHighlights: stats[1],
    masteredCount: stats[2],
    pendingReviewCount: stats[3]
  });
});

app.get("/api/articles/today", async (_req, res) => {
  const user = await getDefaultUser();
  const task = await prisma.readingTask.findUnique({
    where: { userId_date: { userId: user.id, date: startOfDay() } },
    include: { article: true }
  });
  if (!task) return ok(res, null);
  ok(res, { ...task.article, dateAssigned: task.date, readingStatus: task.status });
});

app.get("/api/articles", async (_req, res) => {
  const articles = await prisma.article.findMany({ orderBy: { createdAt: "desc" } });
  ok(res, articles);
});

app.get("/api/articles/curated-candidates", async (req, res) => {
  try {
    const topic = typeof req.query.topic === "string" ? req.query.topic : "";
    const candidates = await fetchCuratedCandidates(topic);
    ok(res, candidates);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load curated article candidates";
    fail(res, 400, "CURATED_FEEDS_FAILED", message);
  }
});

app.get("/api/articles/:id", async (req, res) => {
  const article = await prisma.article.findUnique({ where: { id: req.params.id } });
  if (!article) return fail(res, 404, "NOT_FOUND", "Article not found");
  ok(res, article);
});

app.post("/api/articles/fetch-url", async (req, res) => {
  const { url, generateImage, topic } = req.body;
  if (!url || typeof url !== "string") return fail(res, 400, "BAD_REQUEST", "URL is required");

  try {
    const article = await fetchArticleFromUrl(url);
    const enriched = {
      ...article,
      topic: typeof topic === "string" && topic ? topic : undefined,
      difficulty: inferArticleDifficulty(article.content),
      estimatedReadingTime: estimateReadingTime(article.content)
    };
    if (!generateImage) return ok(res, enriched);

    const image = await generateArticleImage(enriched);
    ok(res, { ...enriched, ...image });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not import the article from this URL";
    fail(res, 400, "ARTICLE_FETCH_FAILED", message);
  }
});

app.post("/api/articles/recommend-today", async (_req, res) => {
  const user = await getDefaultUser();
  const today = startOfDay();
  const recommendation = pickRecommendationForDate(today);

  const article =
    (await prisma.article.findFirst({
      where: { title: recommendation.title, source: recommendation.source }
    })) ||
    (await prisma.article.create({
      data: toArticleCreateData(recommendation, today)
    }));

  await prisma.readingTask.upsert({
    where: { userId_date: { userId: user.id, date: today } },
    update: { articleId: article.id, status: "pending", completedAt: null },
    create: { userId: user.id, articleId: article.id, date: today }
  });

  ok(res, { ...article, dateAssigned: today, readingStatus: "pending" });
});

app.post("/api/articles", async (req, res) => {
  const user = await getDefaultUser();
  const { title, source, url, content, topic, difficulty, summary, imageUrl, imagePrompt, generateImage, setAsToday } = req.body;
  if (!title || !content) return fail(res, 400, "BAD_REQUEST", "Title and content are required");
  const generatedImage = generateImage && !imageUrl ? await generateArticleImage({ title, summary, topic, content }) : null;

  const article = await prisma.article.create({
    data: {
      title,
      source,
      url,
      content,
      summary,
      imageUrl: imageUrl || generatedImage?.imageUrl,
      imagePrompt: imagePrompt || generatedImage?.imagePrompt,
      topic,
      difficulty,
      estimatedReadingTime: estimateReadingTime(content),
      dateAssigned: setAsToday ? startOfDay() : null
    } as any
  });

  if (setAsToday) {
    await prisma.readingTask.upsert({
      where: { userId_date: { userId: user.id, date: startOfDay() } },
      update: { articleId: article.id, status: "pending", completedAt: null },
      create: { userId: user.id, articleId: article.id, date: startOfDay() }
    });
  }

  ok(res, article);
});

app.post("/api/articles/:id/generate-image", async (req, res) => {
  const article = await prisma.article.findUnique({ where: { id: req.params.id } });
  if (!article) return fail(res, 404, "NOT_FOUND", "Article not found");

  try {
    const image = await generateArticleImage(article);
    const updated = await prisma.article.update({ where: { id: article.id }, data: image as any });
    ok(res, updated);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not generate an article image";
    fail(res, 400, "IMAGE_GENERATION_FAILED", message);
  }
});

app.post("/api/articles/:id/complete", async (req, res) => {
  const user = await getDefaultUser();
  const task = await prisma.readingTask.findUnique({ where: { userId_date: { userId: user.id, date: startOfDay() } } });
  if (!task || task.articleId !== req.params.id) return fail(res, 404, "NOT_FOUND", "Today's reading task not found");
  const updated = await prisma.readingTask.update({
    where: { id: task.id },
    data: { status: "completed", completedAt: new Date() }
  });
  ok(res, updated);
});

app.post("/api/highlights", async (req, res) => {
  const user = await getDefaultUser();
  const { articleId, text, sentence, isPhrase } = req.body;
  if (!articleId || !text) return fail(res, 400, "BAD_REQUEST", "Article ID and highlighted text are required");
  const article = await prisma.article.findUnique({ where: { id: articleId } });
  if (!article) return fail(res, 404, "NOT_FOUND", "Article not found");

  const highlight = await prisma.highlight.create({
    data: {
      userId: user.id,
      articleId,
      text: text.trim(),
      sentence: sentence || inferSentence(article.content, text.trim()),
      isPhrase: typeof isPhrase === "boolean" ? isPhrase : text.trim().split(/\s+/).length > 1
    }
  });
  ok(res, highlight);
});

app.get("/api/highlights/article/:articleId", async (req, res) => {
  const user = await getDefaultUser();
  const highlights = await prisma.highlight.findMany({
    where: { userId: user.id, articleId: req.params.articleId },
    orderBy: { createdAt: "asc" }
  });
  ok(res, highlights);
});

app.get("/api/highlights/today", async (_req, res) => {
  const user = await getDefaultUser();
  const task = await prisma.readingTask.findUnique({ where: { userId_date: { userId: user.id, date: startOfDay() } } });
  if (!task) return ok(res, []);
  const highlights = await prisma.highlight.findMany({ where: { userId: user.id, articleId: task.articleId }, orderBy: { createdAt: "desc" } });
  ok(res, highlights);
});

app.patch("/api/highlights/:id", async (req, res) => {
  const allowed = ["lemma", "translation", "englishDefinition", "partOfSpeech", "rootFamily", "isPhrase"] as const;
  const data = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key as (typeof allowed)[number])));
  const highlight = await prisma.highlight.update({ where: { id: req.params.id }, data });
  ok(res, highlight);
});

app.delete("/api/highlights/:id", async (req, res) => {
  await prisma.highlight.delete({ where: { id: req.params.id } });
  ok(res, { deleted: true });
});

app.post("/api/highlights/process", async (req, res) => {
  const { highlightIds } = req.body;
  if (!Array.isArray(highlightIds)) return fail(res, 400, "BAD_REQUEST", "highlightIds must be an array");
  const highlights = await prisma.highlight.findMany({ where: { id: { in: highlightIds } } });
  const updates = await Promise.all(
    highlights.map((highlight) => {
      const analysis = mockVocabularyAnalysis(highlight.text, highlight.sentence);
      return prisma.highlight.update({
        where: { id: highlight.id },
        data: {
          lemma: analysis.lemma,
          translation: analysis.translation,
          englishDefinition: analysis.englishDefinition,
          partOfSpeech: analysis.partOfSpeech,
          rootFamily: analysis.rootFamily,
          isPhrase: analysis.isPhrase
        }
      });
    })
  );
  ok(res, updates);
});

app.get("/api/vocabulary", async (req, res) => {
  const user = await getDefaultUser();
  const q = typeof req.query.q === "string" ? req.query.q : "";
  const masteryLevel = typeof req.query.masteryLevel === "string" ? req.query.masteryLevel : "";
  const rootFamily = typeof req.query.rootFamily === "string" ? req.query.rootFamily : "";
  const sort = typeof req.query.sort === "string" ? req.query.sort : "createdAt";
  const sortMap: Record<string, object> = {
    frequency: { frequency: "desc" },
    wrongCount: { wrongCount: "desc" },
    createdAt: { createdAt: "desc" },
    lastReviewedAt: { lastReviewedAt: "desc" }
  };

  const vocabulary = await prisma.vocabulary.findMany({
    where: {
      userId: user.id,
      ...(q ? { OR: [{ word: { contains: q } }, { lemma: { contains: q } }, { translation: { contains: q } }] } : {}),
      ...(masteryLevel ? { masteryLevel } : {}),
      ...(rootFamily ? { rootFamily } : {})
    },
    orderBy: sortMap[sort] || sortMap.createdAt
  });
  ok(res, vocabulary);
});

app.post("/api/vocabulary", async (req, res) => {
  const user = await getDefaultUser();
  const { word, lemma, rootFamily, translation, englishDefinition, partOfSpeech, exampleSentence, isPhrase } = req.body;
  if (!word) return fail(res, 400, "BAD_REQUEST", "Word is required");
  const vocabulary = await prisma.vocabulary.upsert({
    where: { userId_word: { userId: user.id, word } },
    update: { frequency: { increment: 1 }, highlightCount: { increment: 1 }, lastSeenAt: new Date() },
    create: { userId: user.id, word, lemma, rootFamily, translation, englishDefinition, partOfSpeech, exampleSentence, isPhrase: Boolean(isPhrase) }
  });
  ok(res, vocabulary);
});

app.post("/api/vocabulary/import-from-highlights", async (req, res) => {
  const user = await getDefaultUser();
  const { highlightIds } = req.body;
  if (!Array.isArray(highlightIds)) return fail(res, 400, "BAD_REQUEST", "highlightIds must be an array");
  const highlights = await prisma.highlight.findMany({ where: { id: { in: highlightIds }, userId: user.id } });
  const imported = [];
  for (const highlight of highlights) {
    const analysis = highlight.lemma ? highlight : mockVocabularyAnalysis(highlight.text, highlight.sentence);
    const item = await prisma.vocabulary.upsert({
      where: { userId_word: { userId: user.id, word: highlight.text } },
      update: { frequency: { increment: 1 }, highlightCount: { increment: 1 }, lastSeenAt: new Date() },
      create: {
        userId: user.id,
        word: highlight.text,
        lemma: analysis.lemma,
        rootFamily: analysis.rootFamily,
        translation: analysis.translation,
        englishDefinition: analysis.englishDefinition,
        partOfSpeech: analysis.partOfSpeech,
        exampleSentence: highlight.sentence,
        isPhrase: highlight.isPhrase
      }
    });
    await prisma.highlight.update({ where: { id: highlight.id }, data: { addedToVocabulary: true } });
    imported.push(item);
  }
  ok(res, imported);
});

app.patch("/api/vocabulary/:id", async (req, res) => {
  const data = req.body;
  const vocabulary = await prisma.vocabulary.update({ where: { id: req.params.id }, data });
  ok(res, vocabulary);
});

app.delete("/api/vocabulary/:id", async (req, res) => {
  await prisma.vocabulary.delete({ where: { id: req.params.id } });
  ok(res, { deleted: true });
});

app.get("/api/vocabulary/stats", async (_req, res) => {
  const user = await getDefaultUser();
  const since7 = new Date(Date.now() - 7 * 86_400_000);
  const since30 = new Date(Date.now() - 30 * 86_400_000);
  const vocabulary = await prisma.vocabulary.findMany({ where: { userId: user.id } });
  const familyCounts = new Map<string, number>();
  for (const item of vocabulary) {
    if (item.rootFamily) familyCounts.set(item.rootFamily, (familyCounts.get(item.rootFamily) || 0) + item.frequency);
  }
  ok(res, {
    totalVocabulary: vocabulary.length,
    masteredCount: vocabulary.filter((item) => item.masteryLevel === "mastered").length,
    pendingReviewCount: vocabulary.filter((item) => item.masteryLevel !== "mastered").length,
    topWords: vocabulary.filter((item) => !item.isPhrase).sort((a, b) => b.frequency - a.frequency).slice(0, 20),
    topPhrases: vocabulary.filter((item) => item.isPhrase).sort((a, b) => b.frequency - a.frequency).slice(0, 20),
    topRootFamilies: [...familyCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([rootFamily, count]) => ({ rootFamily, count })),
    newWordsLast7Days: vocabulary.filter((item) => item.createdAt >= since7).length,
    newWordsLast30Days: vocabulary.filter((item) => item.createdAt >= since30).length
  });
});

app.get("/api/review/today", async (req, res) => {
  const user = await getDefaultUser();
  const requestedCount = Number(req.query.count || user.dailyReviewCount);
  const count = [20, 25, 30].includes(requestedCount) ? requestedCount : user.dailyReviewCount;
  const vocabulary = await prisma.vocabulary.findMany({ where: { userId: user.id } });
  ok(res, pickReviewWords(vocabulary, count));
});

app.post("/api/review/submit", async (req, res) => {
  const user = await getDefaultUser();
  const { items } = req.body;
  if (!Array.isArray(items)) return fail(res, 400, "BAD_REQUEST", "items must be an array");
  const knownCount = items.filter((item) => item.result === "known").length;
  const unsureCount = items.filter((item) => item.result === "unsure").length;
  const unknownCount = items.filter((item) => item.result === "unknown").length;
  const session = await prisma.reviewSession.create({
    data: { userId: user.id, date: startOfDay(), totalWords: items.length, knownCount, unsureCount, unknownCount }
  });

  for (const item of items) {
    await prisma.reviewItem.create({ data: { reviewSessionId: session.id, vocabularyId: item.vocabularyId, result: item.result } });
    const data =
      item.result === "known"
        ? { reviewCount: { increment: 1 }, masteryLevel: "reviewing", lastReviewedAt: new Date() }
        : item.result === "unsure"
          ? { reviewCount: { increment: 1 }, masteryLevel: "learning", lastReviewedAt: new Date() }
          : { reviewCount: { increment: 1 }, wrongCount: { increment: 1 }, masteryLevel: "learning", lastReviewedAt: new Date() };
    await prisma.vocabulary.update({ where: { id: item.vocabularyId }, data });
  }

  const focusWords = await prisma.vocabulary.findMany({ where: { id: { in: items.filter((item) => item.result === "unknown").map((item) => item.vocabularyId) } } });
  ok(res, {
    sessionId: session.id,
    totalWords: items.length,
    knownCount,
    unsureCount,
    unknownCount,
    accuracy: items.length ? knownCount / items.length : 0,
    focusWords
  });
});

app.get("/api/review/history", async (_req, res) => {
  const user = await getDefaultUser();
  const sessions = await prisma.reviewSession.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, include: { items: true } });
  ok(res, sessions);
});

app.get("/api/speaking/today", async (_req, res) => {
  const user = await getDefaultUser();
  let topic = await prisma.speakingTopic.findFirst({ where: { userId: user.id, date: startOfDay() }, orderBy: { createdAt: "desc" } });
  if (!topic) {
    topic = await prisma.speakingTopic.create({
      data: {
        userId: user.id,
        date: startOfDay(),
        topic: "How can reading help improve spoken English?",
        chineseExplanation: "讨论阅读如何帮助口语表达。",
        keywords: JSON.stringify(["reading", "spoken English", "active vocabulary"]),
        usefulExpressions: JSON.stringify(["turn passive vocabulary into active vocabulary", "express ideas more naturally"]),
        referenceIdeas: JSON.stringify(["Reading provides useful examples.", "Speaking practice helps activate vocabulary."]),
        prompt: "Please have a spoken English conversation with me about how reading can improve speaking."
      }
    });
  }
  ok(res, {
    ...topic,
    keywords: parseJsonArray(topic.keywords),
    usefulExpressions: parseJsonArray(topic.usefulExpressions),
    referenceIdeas: parseJsonArray(topic.referenceIdeas)
  });
});

if (existsSync(clientIndexPath)) {
  app.use(express.static(clientDistPath));
  app.get(/^\/(?!api).*/, (_req, res) => {
    res.sendFile(clientIndexPath);
  });
} else {
  app.get("/", (_req, res) => {
    res
      .status(200)
      .send("Frontend build not found. Run `npm.cmd run build`, then start the server again to open the app here.");
  });
}

app.listen(port, () => {
  console.log(`API server listening on http://127.0.0.1:${port}`);
});
