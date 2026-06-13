import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const today = startOfDay(new Date());

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

async function main() {
  const user = await prisma.user.upsert({
    where: { email: "learner@example.local" },
    update: {},
    create: {
      name: "English Learner",
      email: "learner@example.local",
      level: "B1+",
      preferredTopics: "technology, education, culture",
      dailyReviewCount: 25
    }
  });

  const article = await prisma.article.create({
    data: {
      title: "How Small Daily Habits Shape Language Learning",
      source: "Sample Reading",
      url: "https://example.com/language-learning-habits",
      topic: "learning habits",
      difficulty: "B1+",
      estimatedReadingTime: 6,
      summary:
        "A short sample article about how consistent reading, vocabulary review, and reflection help language learners improve.",
      dateAssigned: today,
      content:
        "Many language learners believe that progress depends on dramatic effort. In reality, sustainable improvement often comes from small daily habits. When learners read a short article every day, they meet words in meaningful contexts instead of memorizing isolated lists.\n\nHighlighting unfamiliar words is useful because it captures the learner's real difficulties. A word that appears several times across different articles is probably more valuable than a rare word from a random list. Over time, these highlights become a personal map of what the learner needs to review.\n\nDaily review should be brief but consistent. A simple card can show the English word first, then reveal a translation, an English definition, and the original sentence. If the learner marks a word as unknown, the system can show it again sooner. If the learner knows it well, the word can appear less often.\n\nSpeaking practice completes the learning cycle. After reading and reviewing vocabulary, the learner can discuss a related question aloud. This turns passive knowledge into active expression, which is essential for real communication."
    }
  });

  await prisma.readingTask.upsert({
    where: { userId_date: { userId: user.id, date: today } },
    update: { articleId: article.id },
    create: {
      userId: user.id,
      articleId: article.id,
      date: today,
      status: "pending"
    }
  });

  await prisma.speakingTopic.create({
    data: {
      userId: user.id,
      date: today,
      topic: "Do small daily habits matter more than occasional intensive study?",
      chineseExplanation: "讨论稳定的小习惯和偶尔高强度学习，哪一种对长期语言进步更重要。",
      keywords: JSON.stringify(["daily habits", "consistency", "intensive study", "long-term progress"]),
      usefulExpressions: JSON.stringify([
        "from my perspective",
        "build momentum",
        "make steady progress",
        "it depends on the learner's goal"
      ]),
      referenceIdeas: JSON.stringify([
        "Small habits are easier to maintain.",
        "Intensive study can help before exams.",
        "A balanced routine may work best."
      ]),
      prompt:
        "I want to practice spoken English. Please have a voice conversation with me about whether small daily habits matter more than occasional intensive study. Ask follow-up questions and correct my English gently."
    }
  });

  const seedWords = [
    ["sustainable", "可持续的", "able to continue over a period of time", "adjective", "sustain"],
    ["context", "语境；背景", "the situation in which something happens", "noun", "context"],
    ["isolated", "孤立的", "separate from others", "adjective", "isolate"],
    ["consistent", "持续稳定的", "done in the same way over time", "adjective", "consist"],
    ["reflection", "复盘；反思", "careful thought about something", "noun", "reflect"]
  ];

  for (const [word, translation, definition, partOfSpeech, rootFamily] of seedWords) {
    await prisma.vocabulary.upsert({
      where: { userId_word: { userId: user.id, word } },
      update: {},
      create: {
        userId: user.id,
        word,
        lemma: word,
        translation,
        englishDefinition: definition,
        partOfSpeech,
        rootFamily,
        exampleSentence: "Small daily habits can create sustainable improvement.",
        masteryLevel: "learning",
        frequency: 2,
        highlightCount: 1
      }
    });
  }
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
