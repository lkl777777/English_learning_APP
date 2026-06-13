# Database Schema

数据库建议使用 SQLite + Prisma，后续可迁移到 PostgreSQL + Prisma。

## User

```prisma
model User {
  id               String   @id @default(cuid())
  name             String?
  email            String?  @unique
  level            String   @default("B1")
  preferredTopics  String?
  dailyReviewCount Int      @default(25)
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
}
```

说明：

- MVP 阶段可使用单用户模式。
- `level` 使用 CEFR 等级，例如 A2、B1、B1+、B2、B2+、C1。
- `dailyReviewCount` 默认 25，可设置为 20、25、30。

## Article

```prisma
model Article {
  id                   String   @id @default(cuid())
  title                String
  source               String?
  url                  String?
  content              String
  summary              String?
  difficulty           String?
  topic                String?
  estimatedReadingTime Int?
  dateAssigned         DateTime?
  createdAt            DateTime @default(now())
  updatedAt            DateTime @updatedAt
}
```

说明：

- `content` 保存用户手动粘贴正文或开放授权内容。
- 对付费或受版权保护来源，不应无授权保存抓取全文。
- `dateAssigned` 用于标记今日文章。

## ReadingTask

```prisma
model ReadingTask {
  id          String    @id @default(cuid())
  userId      String
  articleId   String
  date        DateTime
  status      String    @default("pending")
  completedAt DateTime?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
}
```

状态建议：

- `pending`
- `in_progress`
- `completed`

## Highlight

```prisma
model Highlight {
  id                String   @id @default(cuid())
  userId            String
  articleId         String
  text              String
  lemma             String?
  sentence          String?
  translation       String?
  englishDefinition String?
  partOfSpeech      String?
  rootFamily        String?
  isPhrase          Boolean  @default(false)
  addedToVocabulary Boolean  @default(false)
  createdAt         DateTime @default(now())
}
```

说明：

- `text` 可能是单词、短语或句子。
- `sentence` 保存高亮内容所在原句。
- `addedToVocabulary` 标记是否已加入生词本。

## Vocabulary

```prisma
model Vocabulary {
  id                String    @id @default(cuid())
  userId            String
  word              String
  lemma             String?
  rootFamily        String?
  translation       String?
  englishDefinition String?
  partOfSpeech      String?
  exampleSentence   String?
  isPhrase          Boolean   @default(false)
  frequency         Int       @default(1)
  highlightCount    Int       @default(1)
  wrongCount        Int       @default(0)
  reviewCount       Int       @default(0)
  masteryLevel      String    @default("new")
  firstSeenAt       DateTime  @default(now())
  lastSeenAt        DateTime  @default(now())
  lastReviewedAt    DateTime?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt
}
```

掌握状态：

- `new`: 新词
- `learning`: 学习中
- `reviewing`: 复习中
- `mastered`: 已掌握

## ReviewSession

```prisma
model ReviewSession {
  id           String   @id @default(cuid())
  userId       String
  date         DateTime
  totalWords   Int
  knownCount   Int      @default(0)
  unsureCount  Int      @default(0)
  unknownCount Int      @default(0)
  createdAt    DateTime @default(now())
}
```

## ReviewItem

```prisma
model ReviewItem {
  id               String   @id @default(cuid())
  reviewSessionId  String
  vocabularyId     String
  result           String
  createdAt        DateTime @default(now())
}
```

`result` 建议值：

- `known`
- `unsure`
- `unknown`

## SpeakingTopic

```prisma
model SpeakingTopic {
  id                 String   @id @default(cuid())
  userId             String
  date               DateTime
  topic              String
  chineseExplanation String?
  keywords           String?
  usefulExpressions  String?
  referenceIdeas     String?
  prompt             String
  createdAt          DateTime @default(now())
}
```

说明：

- `keywords`、`usefulExpressions`、`referenceIdeas` 可先用 JSON 字符串保存，后续可拆表。

## SpeakingSession

```prisma
model SpeakingSession {
  id                String   @id @default(cuid())
  userId            String
  topicId           String?
  date              DateTime @default(now())
  transcript        String
  summary           String?
  overallLevel      String?
  grammarScore      Int?
  vocabularyScore   Int?
  fluencyScore      Int?
  logicScore        Int?
  interactionScore  Int?
  expansionScore    Int?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
}
```

## SpeakingCorrection

```prisma
model SpeakingCorrection {
  id                String   @id @default(cuid())
  sessionId         String
  originalSentence  String
  correctedSentence String
  explanation       String
  errorType         String?
  createdAt         DateTime @default(now())
}
```

错误类型：

- tense
- subject-verb agreement
- article
- preposition
- noun number
- part of speech
- sentence structure

## SpeakingExpression

```prisma
model SpeakingExpression {
  id                     String   @id @default(cuid())
  sessionId              String
  originalExpression     String
  improvedExpression     String
  explanation            String?
  alternativeExpressions String?
  createdAt              DateTime @default(now())
}
```

## ChineseIdeaTranslation

```prisma
model ChineseIdeaTranslation {
  id             String   @id @default(cuid())
  sessionId      String
  chineseIdea    String
  basicEnglish   String
  naturalEnglish String
  spokenVersion  String?
  createdAt      DateTime @default(now())
}
```

## SpeakingUsefulPhrase

```prisma
model SpeakingUsefulPhrase {
  id              String   @id @default(cuid())
  sessionId       String
  phrase          String
  meaning         String
  exampleSentence String?
  scenario        String?
  createdAt       DateTime @default(now())
}
```

## Expression

```prisma
model Expression {
  id              String    @id @default(cuid())
  userId          String
  phrase          String
  meaning         String
  exampleSentence String?
  scenario        String?
  source          String?
  useCount        Int       @default(0)
  reviewCount     Int       @default(0)
  masteryLevel    String    @default("new")
  lastReviewedAt  DateTime?
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
}
```

来源建议：

- `reading_article`
- `highlight_phrase`
- `speaking_review`
- `ai_recommendation`
- `manual`

## 建议补充关系

需求文档给出了模型字段，但未显式写 Prisma relation。实际开发时建议补充：

- User 与 ReadingTask、Highlight、Vocabulary、ReviewSession、SpeakingTopic、SpeakingSession、Expression 的一对多关系。
- Article 与 ReadingTask、Highlight 的一对多关系。
- ReviewSession 与 ReviewItem 的一对多关系。
- Vocabulary 与 ReviewItem 的一对多关系。
- SpeakingSession 与 SpeakingCorrection、SpeakingExpression、ChineseIdeaTranslation、SpeakingUsefulPhrase 的一对多关系。

## 复习抽词权重

MVP 可使用简单权重：

```text
weight = frequency * 2 + wrongCount * 3 + daysSinceLastReview + recentBonus - masteredPenalty
```

规则：

- `recentBonus`: 最近 7 天新增则 +10
- `masteredPenalty`: 已掌握则 -20
- 如果同一个词在多个分组中出现，只保留一次。
- 如果不足目标数量，则从所有未掌握词中补足。
- 如果超过目标数量，则按权重排序后取前 N 个。
