import { estimateReadingTime } from "./utils.js";

export type RecommendedArticle = {
  title: string;
  source: string;
  url: string;
  topic: string;
  difficulty: string;
  summary: string;
  content: string;
};

export const recommendedArticles: RecommendedArticle[] = [
  {
    title: "Why Small Habits Make Learning Easier",
    source: "Daily English Assistant",
    url: "https://en.wikipedia.org/wiki/Habit",
    topic: "learning habits",
    difficulty: "B1+",
    summary: "A short reading about how small daily actions make language learning easier to continue.",
    content:
      "Many learners wait for a perfect moment to study. They imagine a free weekend, a quiet room, and two hours of strong focus. But real learning usually grows from smaller actions. A person who reads for fifteen minutes every day may learn more than someone who studies for five hours only once a month.\n\nSmall habits are powerful because they reduce pressure. When a task feels easy to start, we are more likely to repeat it. Reading one short article, saving three useful words, and reviewing them the next day can build a steady rhythm. The rhythm matters because language learning needs repeated contact with words and ideas.\n\nA good habit also creates evidence. Each completed reading session tells the learner, \"I can do this.\" Over time, confidence becomes part of the process. The learner does not need to feel highly motivated every day. The habit carries them forward even on ordinary days."
  },
  {
    title: "How Walking Can Clear the Mind",
    source: "Daily English Assistant",
    url: "https://en.wikipedia.org/wiki/Walking",
    topic: "health",
    difficulty: "B1",
    summary: "A simple article about walking, thinking, and mental energy.",
    content:
      "Walking is one of the simplest forms of exercise, but it can also be a useful way to think. When people sit in the same place for a long time, their ideas may feel stuck. A short walk changes the body, the view, and the rhythm of thought.\n\nDuring a walk, the mind often becomes quieter. The learner can review a problem, remember new words, or prepare for a conversation. Walking does not require special equipment, and it can fit into many parts of the day. A person can walk after lunch, before work, or while listening to an English podcast.\n\nThe goal does not have to be speed or distance. Even a slow walk can help the body wake up and the mind organize itself. For language learners, this can be a good moment to repeat sentences aloud or describe the things they see in English."
  },
  {
    title: "The Value of Asking Better Questions",
    source: "Daily English Assistant",
    url: "https://en.wikipedia.org/wiki/Question",
    topic: "communication",
    difficulty: "B2",
    summary: "A reading about how better questions improve learning and conversation.",
    content:
      "Questions are more than a way to get information. They also show how a person is thinking. A simple question may bring a simple answer, but a careful question can open a deeper conversation.\n\nFor example, instead of asking, \"Is this word useful?\" a learner can ask, \"In what situations would a native speaker use this word?\" The second question invites examples, context, and comparison. It helps the learner understand not only the meaning of a word, but also its natural use.\n\nBetter questions are also helpful in speaking practice. They keep a conversation moving and show interest in the other person. A learner who asks follow-up questions can practice listening, grammar, and pronunciation at the same time. In this way, questions become a tool for both learning and connection."
  },
  {
    title: "Why Sleep Helps Memory",
    source: "Daily English Assistant",
    url: "https://en.wikipedia.org/wiki/Sleep_and_memory",
    topic: "memory",
    difficulty: "B1+",
    summary: "A short reading about sleep, memory, and vocabulary review.",
    content:
      "Many students try to learn more by sleeping less, but this often has the opposite effect. Sleep is important for attention, mood, and memory. When the brain rests, it also organizes information from the day.\n\nThis matters for vocabulary learning. A learner may meet a new word in an article, save it, and review it later. Sleep gives the brain time to connect that word with examples and meaning. The next day, the word may feel more familiar, especially if the learner sees it again in a new sentence.\n\nGood sleep does not replace practice, but it makes practice more effective. A simple routine can help: read a short text, review a few words, and stop studying before the mind becomes too tired. Learning English is not only about effort. It is also about giving the brain the right conditions to remember."
  },
  {
    title: "A Better Way to Read the News",
    source: "Daily English Assistant",
    url: "https://en.wikipedia.org/wiki/News_literacy",
    topic: "media",
    difficulty: "B2",
    summary: "A reading about slowing down and reading news with more attention.",
    content:
      "News can help language learners meet real English, but it can also feel overwhelming. There are many topics, many opinions, and many unfamiliar words. A better approach is to read less, but read more carefully.\n\nBefore reading a news article, it helps to look at the title and ask, \"What do I already know about this topic?\" This prepares the mind for the content. During reading, the learner can focus on the main idea first. It is not necessary to understand every word immediately.\n\nAfter reading, the learner can write a three-sentence summary: what happened, why it matters, and one useful expression from the article. This small activity turns passive reading into active learning. The goal is not to consume more news. The goal is to understand more clearly."
  },
  {
    title: "How Music Supports Language Learning",
    source: "Daily English Assistant",
    url: "https://en.wikipedia.org/wiki/Music_and_language",
    topic: "culture",
    difficulty: "B1+",
    summary: "A short article about music, rhythm, pronunciation, and memory.",
    content:
      "Music can make language learning more enjoyable. Songs contain rhythm, repeated phrases, and strong emotions. These features can help learners remember words and sounds more easily.\n\nHowever, songs are not always the best model for everyday grammar. Singers may change pronunciation, shorten words, or use poetic expressions. For this reason, learners should treat music as support, not as the only teacher. A song can introduce useful phrases, but examples from articles and conversations are still important.\n\nOne practical method is to choose a short part of a song and listen several times. The learner can write down the words, check the meaning, and repeat the lines aloud. This improves listening and pronunciation while keeping practice enjoyable."
  },
  {
    title: "The Skill of Explaining Simply",
    source: "Daily English Assistant",
    url: "https://en.wikipedia.org/wiki/Plain_language",
    topic: "communication",
    difficulty: "B2",
    summary: "A reading about clear explanations and plain language.",
    content:
      "Explaining an idea simply is not always easy. It requires the speaker to understand the idea well enough to choose clear words. Long sentences and difficult terms can sometimes hide weak thinking. Clear language often reveals strong thinking.\n\nFor English learners, simple explanations are excellent practice. When learners explain a topic in basic English, they must choose the most important information. They also learn to connect ideas with words like because, however, for example, and as a result.\n\nA useful exercise is to explain a difficult idea to a beginner. The goal is not to sound impressive. The goal is to make the listener understand. This skill is valuable in study, work, and everyday conversation."
  }
];

export function pickRecommendationForDate(date: Date) {
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  return recommendedArticles[dayOfYear % recommendedArticles.length];
}

export function toArticleCreateData(article: RecommendedArticle, dateAssigned: Date) {
  return {
    ...article,
    estimatedReadingTime: estimateReadingTime(article.content),
    dateAssigned
  };
}
