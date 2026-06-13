# Daily English Learning Assistant

每日英语学习助手是一个面向个人英语学习的网页应用，目标是帮助用户形成“每日阅读 + 生词整理 + 词汇复习 + 口语练习 + 学习复盘”的学习闭环。

## 项目目标

- 每天推荐或指定一篇适合用户水平的英文文章。
- 用户阅读时可以高亮不认识的单词、短语或句子。
- 阅读完成后，系统整理高亮内容，生成翻译、词性、英文释义、例句、lemma 和词族归类。
- 保存历史高亮词，形成个人生词本。
- 统计词频、复习次数、错误次数和掌握程度。
- 每天从历史词库中抽取 20 到 30 个词进行复习。
- 每天生成一个英语口语练习主题，供用户复制到 GPT 语音对话模式练习。
- 用户粘贴口语对话转写后，系统生成复盘报告。

## 核心学习流程

1. 用户打开首页，查看今日文章、复习数量、口语主题和完成状态。
2. 用户进入今日阅读页面，阅读文章并高亮生词、短语或句子。
3. 用户完成阅读后，系统生成今日高亮词整理列表。
4. 用户将需要学习的高亮项加入生词本。
5. 用户进入每日复习页面，复习系统抽取的词汇。
6. 用户查看今日口语主题，复制提示词到 GPT 语音对话模式练习。
7. 用户粘贴对话转写文本，系统生成口语复盘报告。

## 技术栈

- Framework: Next.js + React + TypeScript
- Styling: Tailwind CSS
- Database: SQLite
- ORM: Prisma
- AI: OpenAI API
- Scheduler: Vercel Cron 或 node-cron
- Auth: MVP 阶段使用单用户模式，后续可接入 NextAuth

## MVP 范围

第一阶段优先完成基础学习闭环：

- 首页 Dashboard
- 手动导入文章
- 今日阅读页面
- 选中文本高亮
- 保存高亮内容
- 阅读完成后的高亮词整理页面
- 生词本页面
- 每日复习页面
- 简单口语主题页面
- 预留 OpenAI API 调用接口，第一版可使用 mock 数据

## 后续阶段

第二阶段：AI 增强版本。

- AI 自动分析文章难度
- AI 自动生成文章摘要
- AI 自动翻译高亮词
- AI 自动生成词性、英文释义和词族
- AI 生成每日口语主题
- AI 生成口语复盘报告
- 从口语复盘导入表达库

第三阶段：完整学习系统。

- 自动文章推荐
- 开放 API 或 RSS 接入
- 每日定时任务
- 学习提醒
- 统计图表
- 多用户登录
- 云端部署
- 真实语音转写能力
- 移动端适配

## 页面结构

- `/` 首页 Dashboard
- `/read/today` 今日阅读页面
- `/articles/new` 文章导入页面
- `/articles` 文章库页面
- `/articles/[id]` 文章详情页面
- `/highlights/today` 今日高亮词整理页面
- `/vocabulary` 生词本页面
- `/review/today` 每日复习页面
- `/review/history` 复习历史页面
- `/speaking/today` 今日口语主题页面
- `/speaking/sessions/new` 新增口语复盘页面
- `/speaking/sessions/[id]` 口语复盘详情页面
- `/expressions` 表达库页面
- `/stats` 学习统计页面
- `/settings` 设置页面

## 本地运行目标

项目完成后应支持以下运行方式：

```bash
npm install
npx prisma migrate dev
npm run dev
```

## 重要约束

- 不要无授权抓取付费或受版权保护文章全文。
- The Economist、Nature、Science、Financial Times、New York Times 等内容只保存标题、链接、来源、摘要和用户手动粘贴正文。
- AI 输出尽量使用 JSON，方便前端展示和数据库保存。
- AI 返回格式错误时需要 try/catch 并给出错误提示。
- 高亮内容可能是单词、短语或句子，不能默认全部是单词。
- MVP 阶段 lemma 可先由 AI 识别，后续可接入 NLP 库。
- 学习记录、生词本、复习记录和口语报告必须持久化保存。
