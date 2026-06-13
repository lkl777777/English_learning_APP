# API Design

API 使用 Next.js Route Handlers 实现。MVP 阶段使用单用户模式，后续接入登录后从 session 中获取 `userId`。

## 通用约定

### 响应格式

成功：

```json
{
  "data": {}
}
```

失败：

```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Invalid request"
  }
}
```

### AI 输出约定

- AI 接口尽量要求模型返回 JSON。
- 服务端必须进行 JSON parse。
- parse 失败时返回可读错误，不直接让页面崩溃。
- AI 接口应保留 mock fallback，方便 MVP 阶段开发。

## 1. Article API

### GET `/api/articles/today`

获取今日文章。

返回：

```json
{
  "data": {
    "id": "article_id",
    "title": "Article title",
    "source": "Source name",
    "url": "https://example.com",
    "content": "Article content",
    "summary": "Article summary",
    "difficulty": "B2",
    "topic": "technology and education",
    "estimatedReadingTime": 18,
    "dateAssigned": "2026-06-13T00:00:00.000Z"
  }
}
```

### POST `/api/articles`

手动创建文章。

请求：

```json
{
  "title": "Article title",
  "source": "Source name",
  "url": "https://example.com",
  "content": "Article content",
  "topic": "technology",
  "difficulty": "B1",
  "setAsToday": true
}
```

### GET `/api/articles/:id`

获取指定文章。

### POST `/api/articles/:id/analyze`

调用 AI 分析文章难度、摘要、主题和预计阅读时间。

请求：

```json
{
  "userLevel": "B1",
  "knownVocabulary": ["learn", "improve"]
}
```

返回：

```json
{
  "data": {
    "difficulty": "B2",
    "estimatedReadingTime": 18,
    "summary": "This article discusses the influence of artificial intelligence on education.",
    "topic": "technology and education",
    "reason": "The article contains medium-length sentences, academic vocabulary, and abstract concepts."
  }
}
```

### POST `/api/articles/assign-daily`

为用户分配今日文章。

请求：

```json
{
  "articleId": "article_id",
  "date": "2026-06-13"
}
```

## 2. Highlight API

### POST `/api/highlights`

保存用户高亮内容。

请求：

```json
{
  "articleId": "article_id",
  "text": "significant",
  "sentence": "The discovery had a significant impact on medical research.",
  "isPhrase": false
}
```

### GET `/api/highlights/article/:articleId`

获取某篇文章的高亮内容。

### DELETE `/api/highlights/:id`

删除某个高亮内容。

### POST `/api/highlights/process`

阅读完成后，批量处理高亮词，生成翻译、lemma、词性、英文释义和词族。

请求：

```json
{
  "highlightIds": ["highlight_id_1", "highlight_id_2"]
}
```

返回：

```json
{
  "data": [
    {
      "highlightId": "highlight_id_1",
      "word": "significant",
      "lemma": "significant",
      "translation": "重要的；显著的",
      "englishDefinition": "important or large enough to be noticed",
      "partOfSpeech": "adjective",
      "rootFamily": "signify",
      "exampleSentence": "The discovery had a significant impact on medical research.",
      "isPhrase": false
    }
  ]
}
```

## 3. Vocabulary API

### GET `/api/vocabulary`

获取生词本。

查询参数：

- `q`: 搜索词
- `masteryLevel`: 掌握状态
- `rootFamily`: 词族
- `sort`: 排序字段，如 `frequency`、`wrongCount`、`createdAt`、`lastReviewedAt`

### POST `/api/vocabulary`

添加单词到生词本。

请求：

```json
{
  "word": "significant",
  "lemma": "significant",
  "rootFamily": "signify",
  "translation": "重要的；显著的",
  "englishDefinition": "important or large enough to be noticed",
  "partOfSpeech": "adjective",
  "exampleSentence": "The discovery had a significant impact on medical research.",
  "isPhrase": false
}
```

### PATCH `/api/vocabulary/:id`

更新单词状态或释义。

请求：

```json
{
  "translation": "重要的；显著的",
  "masteryLevel": "mastered",
  "rootFamily": "signify"
}
```

### DELETE `/api/vocabulary/:id`

删除单词。

### GET `/api/vocabulary/stats`

获取词频统计和学习数据。

返回：

```json
{
  "data": {
    "totalVocabulary": 120,
    "masteredCount": 35,
    "pendingReviewCount": 85,
    "topWords": [],
    "topPhrases": [],
    "topRootFamilies": [],
    "newWordsLast7Days": 18,
    "newWordsLast30Days": 72
  }
}
```

### POST `/api/vocabulary/import-from-highlights`

从高亮词批量加入生词本。

请求：

```json
{
  "highlightIds": ["highlight_id_1", "highlight_id_2"]
}
```

## 4. Review API

### GET `/api/review/today`

生成今日复习单词列表。

查询参数：

- `count`: 可选，20、25、30

抽取规则：

- 40% 最近 7 天新增词
- 30% 历史高频词
- 20% 用户答错过的词
- 10% 随机旧词

### POST `/api/review/submit`

提交复习结果。

请求：

```json
{
  "items": [
    {
      "vocabularyId": "vocabulary_id",
      "result": "known"
    },
    {
      "vocabularyId": "vocabulary_id_2",
      "result": "unknown"
    }
  ]
}
```

结果值：

- `known`: 认识
- `unsure`: 模糊
- `unknown`: 不认识

返回：

```json
{
  "data": {
    "sessionId": "review_session_id",
    "totalWords": 25,
    "knownCount": 15,
    "unsureCount": 6,
    "unknownCount": 4,
    "accuracy": 0.6,
    "focusWords": []
  }
}
```

### GET `/api/review/history`

获取历史复习记录。

## 5. Speaking Topic API

### GET `/api/speaking/today`

获取今日口语主题。

返回：

```json
{
  "data": {
    "topic": "Do you think artificial intelligence will make students more independent or more dependent?",
    "chineseExplanation": "讨论人工智能对学生独立学习能力的影响。",
    "keywords": [
      "artificial intelligence",
      "independent learning",
      "overreliance",
      "learning efficiency"
    ],
    "usefulExpressions": [
      "from my perspective",
      "it depends on how we use it",
      "become overly reliant on",
      "improve learning efficiency"
    ],
    "referenceIdeas": [
      "AI can help students understand difficult concepts more quickly.",
      "Students may become less willing to think independently.",
      "Schools should teach students how to use AI responsibly."
    ],
    "prompt": "I want to practice spoken English. Please have a voice conversation with me about this topic..."
  }
}
```

### POST `/api/speaking/generate`

使用 AI 生成新的口语主题。

请求：

```json
{
  "userLevel": "B1",
  "preferredTopics": "technology, education",
  "recentArticleTopics": ["AI and education"]
}
```

## 6. Speaking Session API

### POST `/api/speaking-sessions`

创建一次口语练习记录，保存用户粘贴的对话转写文本。

请求：

```json
{
  "topicId": "topic_id",
  "transcript": "User and assistant conversation transcript..."
}
```

### GET `/api/speaking-sessions`

获取用户历史口语练习记录。

### GET `/api/speaking-sessions/:id`

查看某一次口语复盘详情。

### POST `/api/speaking-sessions/:id/analyze`

调用 AI 分析本次对话，生成口语复盘报告。

返回：

```json
{
  "data": {
    "summary": {
      "topic": "AI and education",
      "mainIdeas": [
        "The user believes AI can improve learning efficiency."
      ],
      "strengths": [
        "The user was able to express both advantages and disadvantages."
      ],
      "weaknesses": [
        "Some sentences had subject-verb agreement problems."
      ]
    },
    "grammarCorrections": [
      {
        "originalSentence": "AI make students lazy.",
        "correctedSentence": "AI makes students lazy.",
        "explanation": "AI 是第三人称单数，动词 make 需要变成 makes。",
        "errorType": "subject-verb agreement"
      }
    ],
    "expressionImprovements": [
      {
        "originalExpression": "I very agree with this idea.",
        "improvedExpression": "I strongly agree with this idea.",
        "explanation": "英语中一般不说 very agree，可以说 strongly agree。",
        "alternativeExpressions": [
          "I completely agree with this idea.",
          "I totally agree with this point."
        ]
      }
    ],
    "chineseIdeaTranslations": [
      {
        "chineseIdea": "我觉得 AI 不一定会让学生变懒，关键在于学生怎么使用它。",
        "basicEnglish": "I don't think AI necessarily makes students lazy. The key point is how students use it.",
        "naturalEnglish": "I wouldn't say AI necessarily makes students lazy. What really matters is how students choose to use it.",
        "spokenVersion": "I think it really depends on how students use AI. It doesn't necessarily make them lazy."
      }
    ],
    "usefulPhrases": [
      {
        "phrase": "become overly dependent on",
        "meaning": "过度依赖",
        "exampleSentence": "Some students may become overly dependent on AI tools.",
        "scenario": "讨论科技、教育、学习习惯时使用"
      }
    ],
    "levelAssessment": {
      "overallLevel": "B1+",
      "grammarScore": 7,
      "vocabularyScore": 6,
      "fluencyScore": 6,
      "logicScore": 8,
      "interactionScore": 7,
      "expansionScore": 6,
      "comment": "The user can express opinions on familiar topics, but still needs support when discussing abstract ideas."
    },
    "nextSteps": [
      "Practice opinion structures.",
      "Review subject-verb agreement.",
      "Use opinion + reason + example."
    ]
  }
}
```

## 7. Expression API

### GET `/api/expressions`

获取表达库。

查询参数：

- `q`: 搜索表达
- `masteryLevel`: 掌握状态
- `source`: 来源

### POST `/api/expressions`

新增表达。

请求：

```json
{
  "phrase": "become overly dependent on",
  "meaning": "过度依赖",
  "exampleSentence": "Some students may become overly dependent on AI tools.",
  "scenario": "讨论科技、教育、学习习惯时使用",
  "source": "speaking_review"
}
```

### PATCH `/api/expressions/:id`

更新表达。

### DELETE `/api/expressions/:id`

删除表达。

### POST `/api/expressions/import-from-speaking-session`

从口语复盘中导入表达。

请求：

```json
{
  "sessionId": "speaking_session_id",
  "phraseIds": ["phrase_id_1", "phrase_id_2"]
}
```

## 8. AI Prompt Contracts

### 高亮词处理

输入：

- 高亮内容
- 所在句子
- 文章标题
- 文章主题

输出：

```json
{
  "word": "significant",
  "lemma": "significant",
  "translation": "重要的；显著的",
  "englishDefinition": "important or large enough to be noticed",
  "partOfSpeech": "adjective",
  "rootFamily": "signify",
  "exampleSentence": "The discovery had a significant impact on medical research.",
  "isPhrase": false
}
```

### 文章难度分析

输入：

- 文章标题
- 文章正文
- 用户当前英语水平
- 用户历史生词列表，可选

输出：

```json
{
  "difficulty": "B2",
  "estimatedReadingTime": 18,
  "summary": "This article discusses the influence of artificial intelligence on education.",
  "topic": "technology and education",
  "reason": "The article contains medium-length sentences, some academic vocabulary, and abstract concepts."
}
```

### 口语主题生成

输入：

- 用户英语水平
- 用户偏好主题
- 最近阅读文章主题

输出：

```json
{
  "topic": "Do you think artificial intelligence will make students more independent or more dependent?",
  "chineseExplanation": "讨论人工智能对学生独立学习能力的影响。",
  "keywords": [
    "artificial intelligence",
    "independent learning",
    "overreliance",
    "learning efficiency"
  ],
  "usefulExpressions": [
    "from my perspective",
    "it depends on how we use it",
    "become overly reliant on",
    "improve learning efficiency"
  ],
  "referenceIdeas": [
    "AI can help students understand difficult concepts more quickly.",
    "Students may become less willing to think independently.",
    "Schools should teach students how to use AI responsibly."
  ],
  "prompt": "I want to practice spoken English. Please have a voice conversation with me about this topic..."
}
```
