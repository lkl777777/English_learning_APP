import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const statements = [
  `CREATE TABLE IF NOT EXISTS User (
    id TEXT NOT NULL PRIMARY KEY,
    name TEXT,
    email TEXT,
    level TEXT NOT NULL DEFAULT 'B1',
    preferredTopics TEXT,
    dailyReviewCount INTEGER NOT NULL DEFAULT 25,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS User_email_key ON User(email)`,
  `CREATE TABLE IF NOT EXISTS Article (
    id TEXT NOT NULL PRIMARY KEY,
    title TEXT NOT NULL,
    source TEXT,
    url TEXT,
    content TEXT NOT NULL,
    summary TEXT,
    imageUrl TEXT,
    imagePrompt TEXT,
    difficulty TEXT,
    topic TEXT,
    estimatedReadingTime INTEGER,
    dateAssigned DATETIME,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ReadingTask (
    id TEXT NOT NULL PRIMARY KEY,
    userId TEXT NOT NULL,
    articleId TEXT NOT NULL,
    date DATETIME NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    completedAt DATETIME,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL,
    CONSTRAINT ReadingTask_userId_fkey FOREIGN KEY (userId) REFERENCES User (id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT ReadingTask_articleId_fkey FOREIGN KEY (articleId) REFERENCES Article (id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS ReadingTask_userId_date_key ON ReadingTask(userId, date)`,
  `CREATE TABLE IF NOT EXISTS Highlight (
    id TEXT NOT NULL PRIMARY KEY,
    userId TEXT NOT NULL,
    articleId TEXT NOT NULL,
    text TEXT NOT NULL,
    lemma TEXT,
    sentence TEXT,
    translation TEXT,
    englishDefinition TEXT,
    partOfSpeech TEXT,
    rootFamily TEXT,
    isPhrase BOOLEAN NOT NULL DEFAULT false,
    addedToVocabulary BOOLEAN NOT NULL DEFAULT false,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT Highlight_userId_fkey FOREIGN KEY (userId) REFERENCES User (id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT Highlight_articleId_fkey FOREIGN KEY (articleId) REFERENCES Article (id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS Vocabulary (
    id TEXT NOT NULL PRIMARY KEY,
    userId TEXT NOT NULL,
    word TEXT NOT NULL,
    lemma TEXT,
    rootFamily TEXT,
    translation TEXT,
    englishDefinition TEXT,
    partOfSpeech TEXT,
    exampleSentence TEXT,
    isPhrase BOOLEAN NOT NULL DEFAULT false,
    frequency INTEGER NOT NULL DEFAULT 1,
    highlightCount INTEGER NOT NULL DEFAULT 1,
    wrongCount INTEGER NOT NULL DEFAULT 0,
    reviewCount INTEGER NOT NULL DEFAULT 0,
    masteryLevel TEXT NOT NULL DEFAULT 'new',
    firstSeenAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    lastSeenAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    lastReviewedAt DATETIME,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL,
    CONSTRAINT Vocabulary_userId_fkey FOREIGN KEY (userId) REFERENCES User (id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS Vocabulary_userId_word_key ON Vocabulary(userId, word)`,
  `CREATE TABLE IF NOT EXISTS ReviewSession (
    id TEXT NOT NULL PRIMARY KEY,
    userId TEXT NOT NULL,
    date DATETIME NOT NULL,
    totalWords INTEGER NOT NULL,
    knownCount INTEGER NOT NULL DEFAULT 0,
    unsureCount INTEGER NOT NULL DEFAULT 0,
    unknownCount INTEGER NOT NULL DEFAULT 0,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ReviewSession_userId_fkey FOREIGN KEY (userId) REFERENCES User (id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS ReviewItem (
    id TEXT NOT NULL PRIMARY KEY,
    reviewSessionId TEXT NOT NULL,
    vocabularyId TEXT NOT NULL,
    result TEXT NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ReviewItem_reviewSessionId_fkey FOREIGN KEY (reviewSessionId) REFERENCES ReviewSession (id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT ReviewItem_vocabularyId_fkey FOREIGN KEY (vocabularyId) REFERENCES Vocabulary (id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS SpeakingTopic (
    id TEXT NOT NULL PRIMARY KEY,
    userId TEXT NOT NULL,
    date DATETIME NOT NULL,
    topic TEXT NOT NULL,
    chineseExplanation TEXT,
    keywords TEXT,
    usefulExpressions TEXT,
    referenceIdeas TEXT,
    prompt TEXT NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT SpeakingTopic_userId_fkey FOREIGN KEY (userId) REFERENCES User (id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS Expression (
    id TEXT NOT NULL PRIMARY KEY,
    userId TEXT NOT NULL,
    phrase TEXT NOT NULL,
    meaning TEXT NOT NULL,
    exampleSentence TEXT,
    scenario TEXT,
    source TEXT,
    useCount INTEGER NOT NULL DEFAULT 0,
    reviewCount INTEGER NOT NULL DEFAULT 0,
    masteryLevel TEXT NOT NULL DEFAULT 'new',
    lastReviewedAt DATETIME,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL,
    CONSTRAINT Expression_userId_fkey FOREIGN KEY (userId) REFERENCES User (id) ON DELETE CASCADE ON UPDATE CASCADE
  )`
];

async function main() {
  for (const statement of statements) {
    await prisma.$executeRawUnsafe(statement);
  }
  await addColumnIfMissing("Article", "imageUrl", "TEXT");
  await addColumnIfMissing("Article", "imagePrompt", "TEXT");
}

async function addColumnIfMissing(table: string, column: string, definition: string) {
  const columns = (await prisma.$queryRawUnsafe(`PRAGMA table_info(${table})`)) as Array<{ name: string }>;
  if (!columns.some((item) => item.name === column)) {
    await prisma.$executeRawUnsafe(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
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
