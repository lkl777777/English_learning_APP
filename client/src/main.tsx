import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Check,
  Clipboard,
  ExternalLink,
  Highlighter,
  Home,
  Image,
  Library,
  ListPlus,
  Mic,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2
} from "lucide-react";
import "./styles.css";

const API = "/api";

type Article = {
  id: string;
  title: string;
  source?: string;
  url?: string;
  content: string;
  summary?: string;
  imageUrl?: string;
  imagePrompt?: string;
  difficulty?: string;
  topic?: string;
  estimatedReadingTime?: number;
  readingStatus?: string;
};

type CuratedCandidate = {
  title: string;
  url: string;
  source: string;
  topic: string;
  publishedAt?: string;
};

type HighlightItem = {
  id: string;
  articleId: string;
  text: string;
  sentence?: string;
  lemma?: string;
  translation?: string;
  englishDefinition?: string;
  partOfSpeech?: string;
  rootFamily?: string;
  isPhrase: boolean;
  addedToVocabulary: boolean;
};

type Vocabulary = {
  id: string;
  word: string;
  lemma?: string;
  translation?: string;
  englishDefinition?: string;
  partOfSpeech?: string;
  rootFamily?: string;
  exampleSentence?: string;
  isPhrase: boolean;
  frequency: number;
  highlightCount: number;
  wrongCount: number;
  reviewCount: number;
  masteryLevel: string;
};

type Dashboard = {
  todayArticle: Article | null;
  readingStatus: string;
  reviewCompleted: boolean;
  todayReviewCount: number;
  speakingTopic: { topic: string } | null;
  streakDays: number;
  totalArticles: number;
  totalHighlights: number;
  masteredCount: number;
  pendingReviewCount: number;
};

type VocabularyStats = {
  totalVocabulary: number;
  pendingReviewCount: number;
  newWordsLast7Days: number;
  topRootFamilies: { rootFamily: string; count: number }[];
};

function getArticleUrl(url?: string) {
  if (!url?.trim()) return "";
  return /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
}

function ArticleSource({ article, compact = false }: { article: Article; compact?: boolean }) {
  const source = article.source?.trim() || "未填写出处";
  const href = getArticleUrl(article.url);

  return (
    <div className={compact ? "article-source compact" : "article-source"}>
      <span>出处：{source}</span>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer">
          <ExternalLink size={15} />
          <span>打开原文网页</span>
        </a>
      ) : (
        <span className="muted">未填写网页链接</span>
      )}
    </div>
  );
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error?.message || "Request failed");
  return payload.data;
}

function navigate(path: string) {
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

function usePath() {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return path;
}

function useAsync<T>(loader: () => Promise<T>, deps: React.DependencyList) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    loader()
      .then((result) => alive && setData(result))
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, deps);

  return { data, loading, error, setData };
}

function App() {
  const path = usePath();
  const page = path === "/" ? <DashboardPage /> : path.startsWith("/articles/new") ? <ArticleFormPage /> : path.startsWith("/read/today") ? <ReadingPage /> : path.startsWith("/highlights/today") ? <HighlightsPage /> : path.startsWith("/vocabulary") ? <VocabularyPage /> : path.startsWith("/review/today") ? <ReviewPage /> : path.startsWith("/speaking/today") ? <SpeakingPage /> : <DashboardPage />;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">E</div>
          <div>
            <strong>Daily English</strong>
            <span>Learning Assistant</span>
          </div>
        </div>
        <nav>
          <NavItem path="/" icon={<Home size={18} />} label="首页" />
          <NavItem path="/articles/new" icon={<Plus size={18} />} label="导入文章" />
          <NavItem path="/read/today" icon={<BookOpen size={18} />} label="今日阅读" />
          <NavItem path="/highlights/today" icon={<Highlighter size={18} />} label="高亮整理" />
          <NavItem path="/vocabulary" icon={<Library size={18} />} label="生词本" />
          <NavItem path="/review/today" icon={<RotateCcw size={18} />} label="每日复习" />
          <NavItem path="/speaking/today" icon={<Mic size={18} />} label="口语主题" />
        </nav>
      </aside>
      <main className="content">{page}</main>
    </div>
  );
}

function NavItem({ path, icon, label }: { path: string; icon: React.ReactNode; label: string }) {
  const active = window.location.pathname === path;
  return (
    <button className={`nav-item ${active ? "active" : ""}`} onClick={() => navigate(path)}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

function DashboardPage() {
  const { data, loading, error, setData } = useAsync<Dashboard>(() => request("/dashboard"), []);
  const [recommending, setRecommending] = useState(false);

  async function recommendTodayArticle() {
    if (!data) return;
    setRecommending(true);
    try {
      const article = await request<Article>("/articles/recommend-today", { method: "POST" });
      setData({
        ...data,
        todayArticle: article,
        readingStatus: "pending",
        totalArticles: data.todayArticle ? data.totalArticles : data.totalArticles + 1
      });
    } finally {
      setRecommending(false);
    }
  }

  if (loading) return <PageState text="正在整理今日学习任务..." />;
  if (error || !data) return <PageState text={error || "无法加载首页"} />;

  return (
    <section>
      <PageHeader title="今日学习" subtitle="阅读、整理、复习形成一个轻量闭环。" />
      <div className="dashboard-grid">
        <div className="panel today-panel">
          <div className="section-title">
            <BookOpen size={18} />
            <span>今日文章</span>
          </div>
          {data.todayArticle ? (
            <>
              <h2>{data.todayArticle.title}</h2>
              <ArticleSource article={data.todayArticle} compact />
              <p className="muted">{data.todayArticle.topic || "未分类"} · {data.todayArticle.difficulty || "未评级"} · {data.todayArticle.estimatedReadingTime || 1} 分钟</p>
              <p>{data.todayArticle.summary || "开始阅读后，你可以选中生词、短语或句子并保存高亮。"}</p>
              <div className="button-row">
                <Button icon={<BookOpen size={16} />} onClick={() => navigate("/read/today")}>开始阅读</Button>
                <Button variant="secondary" icon={<Highlighter size={16} />} onClick={() => navigate("/highlights/today")}>整理高亮</Button>
                <Button variant="secondary" icon={<Sparkles size={16} />} onClick={recommendTodayArticle} disabled={recommending}>{recommending ? "正在选择..." : "换成今日推荐"}</Button>
              </div>
            </>
          ) : (
            <div className="empty-state inline">
              <h2>还没有今日文章</h2>
              <div className="button-row centered">
                <Button icon={<Sparkles size={16} />} onClick={recommendTodayArticle} disabled={recommending}>{recommending ? "正在选择..." : "帮我选今日文章"}</Button>
                <Button variant="secondary" icon={<Plus size={16} />} onClick={() => navigate("/articles/new")}>手动导入</Button>
              </div>
            </div>
          )}
        </div>
        <Metric label="今日复习" value={`${data.todayReviewCount}`} hint={data.reviewCompleted ? "已完成" : "待完成"} />
        <Metric label="阅读状态" value={data.readingStatus === "completed" ? "完成" : "待读"} hint="今日任务" />
        <Metric label="连续学习" value={`${data.streakDays}`} hint="天" />
        <Metric label="总文章" value={`${data.totalArticles}`} hint="已导入" />
        <Metric label="总高亮" value={`${data.totalHighlights}`} hint="阅读中记录" />
        <Metric label="已掌握" value={`${data.masteredCount}`} hint="词条" />
        <Metric label="待复习" value={`${data.pendingReviewCount}`} hint="词条" />
      </div>
      <div className="panel">
        <div className="section-title">
          <Mic size={18} />
          <span>今日口语主题</span>
        </div>
        <p className="large-text">{data.speakingTopic?.topic || "稍后生成今日口语主题"}</p>
        <Button variant="secondary" icon={<Mic size={16} />} onClick={() => navigate("/speaking/today")}>查看主题</Button>
      </div>
    </section>
  );
}

function ArticleFormPage() {
  const [form, setForm] = useState({
    title: "",
    source: "",
    url: "",
    topic: "economy",
    difficulty: "B1",
    summary: "",
    content: "",
    imageUrl: "",
    imagePrompt: "",
    generateImage: true,
    setAsToday: true
  });
  const [message, setMessage] = useState("");
  const [importing, setImporting] = useState(false);
  const [candidateTopic, setCandidateTopic] = useState("economy");
  const [candidateLoading, setCandidateLoading] = useState(false);
  const [candidates, setCandidates] = useState<CuratedCandidate[]>([]);

  useEffect(() => {
    loadCandidates(candidateTopic);
  }, []);

  async function loadCandidates(topic = candidateTopic) {
    setCandidateLoading(true);
    setMessage("");
    try {
      const items = await request<CuratedCandidate[]>(`/articles/curated-candidates?topic=${encodeURIComponent(topic)}`);
      setCandidates(items);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "推荐来源加载失败，请稍后再试。");
    } finally {
      setCandidateLoading(false);
    }
  }

  async function fetchFromUrl(url = form.url, topic = form.topic, source = form.source) {
    if (!url.trim()) return;
    setImporting(true);
    setMessage("");
    try {
      const article = await request<Article>("/articles/fetch-url", {
        method: "POST",
        body: JSON.stringify({ url, topic, generateImage: form.generateImage })
      });
      setForm({
        ...form,
        title: article.title || form.title,
        source: source || article.source || form.source,
        url: article.url || url,
        summary: article.summary || form.summary,
        content: article.content,
        topic: article.topic || topic || "news",
        difficulty: article.difficulty || form.difficulty,
        imageUrl: article.imageUrl || "",
        imagePrompt: article.imagePrompt || ""
      });
      setMessage(article.imageUrl ? "已提取正文并生成配图，请检查内容后保存。" : "已从网页提取正文，请检查内容后保存。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "网页提取失败，请手动粘贴正文。");
    } finally {
      setImporting(false);
    }
  }

  async function importCandidate(candidate: CuratedCandidate) {
    await fetchFromUrl(candidate.url, candidate.topic, candidate.source);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const article = await request<Article>("/articles", { method: "POST", body: JSON.stringify(form) });
    setMessage("文章已保存，并可开始今日阅读。");
    navigate(`/read/today`);
    return article;
  }

  return (
    <section>
      <PageHeader title="导入文章" subtitle="优先从 China Daily、CNN 等高质量来源挑选，也可以粘贴任意公开文章链接。" />
      <div className="panel curated-panel">
        <div className="curated-toolbar">
          <div>
            <div className="section-title">
              <Sparkles size={18} />
              <span>推荐来源</span>
            </div>
            <p className="muted">偏经济、新闻、科学、运动，适合作为阅读材料。</p>
          </div>
          <div className="curated-controls">
            <select value={candidateTopic} onChange={(event) => {
              setCandidateTopic(event.target.value);
              loadCandidates(event.target.value);
            }}>
              <option value="economy">经济</option>
              <option value="news">新闻</option>
              <option value="science">科学</option>
              <option value="sports">运动</option>
            </select>
            <Button variant="secondary" icon={<RefreshCw size={16} />} type="button" onClick={() => loadCandidates()} disabled={candidateLoading}>
              {candidateLoading ? "加载中..." : "刷新"}
            </Button>
          </div>
        </div>
        <div className="candidate-grid">
          {candidates.map((candidate) => (
            <button className="candidate-card" type="button" key={candidate.url} onClick={() => importCandidate(candidate)} disabled={importing}>
              <span className="pill">{candidate.source}</span>
              <strong>{candidate.title}</strong>
              <small>{candidate.topic} {candidate.publishedAt ? `· ${candidate.publishedAt}` : ""}</small>
            </button>
          ))}
        </div>
        {!candidateLoading && !candidates.length && <p className="muted">暂时没有加载到候选文章，可以直接粘贴文章链接。</p>}
      </div>
      <form className="panel form-grid" onSubmit={submit}>
        <Field label="标题" value={form.title} onChange={(title) => setForm({ ...form, title })} required />
        <div className="two-cols">
          <Field label="文章出处" value={form.source} onChange={(source) => setForm({ ...form, source })} placeholder="例如：BBC Learning English" />
          <Field label="文章网页链接" value={form.url} onChange={(url) => setForm({ ...form, url })} placeholder="https://..." />
        </div>
        <div className="url-import-row">
          <Button variant="secondary" icon={<Search size={16} />} type="button" onClick={() => fetchFromUrl()} disabled={importing || !form.url.trim()}>
            {importing ? "正在提取..." : "从网页提取正文与配图"}
          </Button>
          <span className="muted">仅提取可公开访问的文章网页，保存前可以继续编辑正文。</span>
        </div>
        <div className="two-cols">
          <Field label="主题" value={form.topic} onChange={(topic) => setForm({ ...form, topic })} />
          <label className="field">
            <span>难度</span>
            <select value={form.difficulty} onChange={(event) => setForm({ ...form, difficulty: event.target.value })}>
              {["A2", "B1", "B1+", "B2", "B2+", "C1"].map((level) => <option key={level}>{level}</option>)}
            </select>
          </label>
        </div>
        <label className="field">
          <span>摘要</span>
          <textarea rows={3} value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} />
        </label>
        {form.imageUrl && (
          <div className="image-preview">
            <img src={form.imageUrl} alt="文章配图预览" />
            <span className="muted">已生成文章配图，保存后会显示在阅读页。</span>
          </div>
        )}
        <label className="field">
          <span>正文</span>
          <textarea required rows={14} value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} />
        </label>
        <label className="check-line">
          <input type="checkbox" checked={form.generateImage} onChange={(event) => setForm({ ...form, generateImage: event.target.checked })} />
          导入时用 GPT Images 生成文章配图
        </label>
        <label className="check-line">
          <input type="checkbox" checked={form.setAsToday} onChange={(event) => setForm({ ...form, setAsToday: event.target.checked })} />
          设为今日阅读任务
        </label>
        <div className="button-row">
          <Button icon={<ListPlus size={16} />} type="submit">保存文章</Button>
          <Button variant="secondary" icon={<Image size={16} />} type="button" disabled={!form.imagePrompt}>配图已准备</Button>
        </div>
        {message && <p className="success">{message}</p>}
      </form>
    </section>
  );
}

function ReadingPage() {
  const { data: article, loading, error, setData: setArticle } = useAsync<Article | null>(() => request("/articles/today"), []);
  const [highlights, setHighlights] = useState<HighlightItem[]>([]);
  const [selectedText, setSelectedText] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (article?.id) request<HighlightItem[]>(`/highlights/article/${article.id}`).then(setHighlights);
  }, [article?.id]);

  if (loading) return <PageState text="正在打开今日文章..." />;
  if (error) return <PageState text={error} />;
  if (!article) return <EmptyState title="还没有今日文章" action="导入文章" onAction={() => navigate("/articles/new")} />;

  async function saveHighlight() {
    const text = selectedText.trim();
    if (!text || !article) return;
    const saved = await request<HighlightItem>("/highlights", {
      method: "POST",
      body: JSON.stringify({ articleId: article.id, text, isPhrase: text.split(/\s+/).length > 1 })
    });
    setHighlights([...highlights, saved]);
    setSelectedText("");
    window.getSelection()?.removeAllRanges();
  }

  async function removeHighlight(id: string) {
    await request(`/highlights/${id}`, { method: "DELETE" });
    setHighlights(highlights.filter((item) => item.id !== id));
  }

  async function completeReading() {
    const updated = await request<{ status: string }>(`/articles/${article.id}/complete`, { method: "POST" });
    setArticle({ ...article, readingStatus: updated.status });
    setMessage("阅读已完成，可以进入高亮整理。");
  }

  return (
    <section>
      <PageHeader title={article.title} subtitle={`${article.topic || "未分类"} · ${article.difficulty || "未评级"} · ${article.estimatedReadingTime || 1} 分钟`} />
      <ArticleSource article={article} />
      <div className="reading-layout">
        <article className="panel reader" onMouseUp={() => setSelectedText(window.getSelection()?.toString() || "")}>
          {article.imageUrl && <img className="reader-image" src={article.imageUrl} alt={`${article.title} 配图`} />}
          {renderHighlightedArticle(article.content, highlights)}
        </article>
        <aside className="panel side-panel">
          <div className="section-title">
            <Highlighter size={18} />
            <span>阅读高亮</span>
          </div>
          <Button icon={<Highlighter size={16} />} onClick={saveHighlight} disabled={!selectedText.trim()}>保存选中内容</Button>
          <p className="muted">{selectedText ? `已选中：${selectedText}` : "在正文里选中单词、短语或句子后保存。"}</p>
          <div className="highlight-list">
            {highlights.map((item) => (
              <div className="mini-card" key={item.id}>
                <strong>{item.text}</strong>
                <p>{item.sentence}</p>
                <button className="icon-button" onClick={() => removeHighlight(item.id)} aria-label="删除高亮"><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
          <div className="button-stack">
            <Button icon={<Check size={16} />} onClick={completeReading}>完成阅读</Button>
            <Button variant="secondary" icon={<ListPlus size={16} />} onClick={() => navigate("/highlights/today")}>整理今日高亮</Button>
          </div>
          {message && <p className="success">{message}</p>}
        </aside>
      </div>
    </section>
  );
}

function HighlightsPage() {
  const { data, loading, error, setData } = useAsync<HighlightItem[]>(() => request("/highlights/today"), []);
  const highlights = data || [];

  async function processAll() {
    const ids = highlights.map((item) => item.id);
    const processed = await request<HighlightItem[]>("/highlights/process", { method: "POST", body: JSON.stringify({ highlightIds: ids }) });
    setData(processed);
  }

  async function update(item: HighlightItem, patch: Partial<HighlightItem>) {
    const saved = await request<HighlightItem>(`/highlights/${item.id}`, { method: "PATCH", body: JSON.stringify(patch) });
    setData(highlights.map((entry) => (entry.id === saved.id ? saved : entry)));
  }

  async function importOne(id: string) {
    await request("/vocabulary/import-from-highlights", { method: "POST", body: JSON.stringify({ highlightIds: [id] }) });
    setData(highlights.map((entry) => (entry.id === id ? { ...entry, addedToVocabulary: true } : entry)));
  }

  async function importAll() {
    await request("/vocabulary/import-from-highlights", { method: "POST", body: JSON.stringify({ highlightIds: highlights.map((item) => item.id) }) });
    setData(highlights.map((entry) => ({ ...entry, addedToVocabulary: true })));
  }

  if (loading) return <PageState text="正在读取今日高亮..." />;
  if (error) return <PageState text={error} />;

  return (
    <section>
      <PageHeader title="高亮词整理" subtitle="先用 mock 结果补齐字段，也可以手动修改后加入生词本。" />
      <div className="button-row page-actions">
        <Button icon={<Sparkles size={16} />} onClick={processAll} disabled={!highlights.length}>批量处理</Button>
        <Button variant="secondary" icon={<Library size={16} />} onClick={importAll} disabled={!highlights.length}>全部加入生词本</Button>
      </div>
      <div className="card-list">
        {highlights.map((item) => (
          <div className="panel highlight-editor" key={item.id}>
            <div>
              <h3>{item.text}</h3>
              <p className="muted">{item.sentence}</p>
              <span className={`pill ${item.addedToVocabulary ? "ok" : ""}`}>{item.addedToVocabulary ? "已加入生词本" : "待加入"}</span>
            </div>
            <div className="editor-grid">
              <Field label="lemma" value={item.lemma || ""} onChange={(lemma) => update(item, { lemma })} />
              <Field label="中文释义" value={item.translation || ""} onChange={(translation) => update(item, { translation })} />
              <Field label="英文释义" value={item.englishDefinition || ""} onChange={(englishDefinition) => update(item, { englishDefinition })} />
              <Field label="词性" value={item.partOfSpeech || ""} onChange={(partOfSpeech) => update(item, { partOfSpeech })} />
              <Field label="词族" value={item.rootFamily || ""} onChange={(rootFamily) => update(item, { rootFamily })} />
            </div>
            <Button icon={<Library size={16} />} onClick={() => importOne(item.id)} disabled={item.addedToVocabulary}>加入生词本</Button>
          </div>
        ))}
      </div>
      {!highlights.length && <EmptyState title="今日还没有高亮" action="去阅读" onAction={() => navigate("/read/today")} />}
    </section>
  );
}

function VocabularyPage() {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("createdAt");
  const [mastery, setMastery] = useState("");
  const [rootFamily, setRootFamily] = useState("");
  const { data, loading, error, setData } = useAsync<Vocabulary[]>(
    () => request(`/vocabulary?q=${encodeURIComponent(query)}&sort=${sort}&masteryLevel=${mastery}&rootFamily=${encodeURIComponent(rootFamily)}`),
    [query, sort, mastery, rootFamily]
  );
  const stats = useAsync<VocabularyStats>(() => request("/vocabulary/stats"), [data?.length]);
  const rootFamilyOptions = stats.data?.topRootFamilies || [];

  async function markMastered(item: Vocabulary) {
    const saved = await request<Vocabulary>(`/vocabulary/${item.id}`, { method: "PATCH", body: JSON.stringify({ masteryLevel: "mastered" }) });
    setData((data || []).map((entry) => (entry.id === saved.id ? saved : entry)));
  }

  async function remove(item: Vocabulary) {
    await request(`/vocabulary/${item.id}`, { method: "DELETE" });
    setData((data || []).filter((entry) => entry.id !== item.id));
  }

  return (
    <section>
      <PageHeader title="生词本" subtitle="按真实阅读历史积累、搜索和复习词汇。" />
      <div className="stats-row">
        <Metric label="总生词" value={`${stats.data?.totalVocabulary || 0}`} hint="词条" />
        <Metric label="待复习" value={`${stats.data?.pendingReviewCount || 0}`} hint="未掌握" />
        <Metric label="7 天新增" value={`${stats.data?.newWordsLast7Days || 0}`} hint="词条" />
      </div>
      <div className="toolbar panel">
        <div className="search-box">
          <Search size={16} />
          <input placeholder="搜索单词、lemma 或释义" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <select value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="createdAt">最近添加</option>
          <option value="frequency">出现次数</option>
          <option value="wrongCount">错误次数</option>
          <option value="lastReviewedAt">最近复习</option>
        </select>
        <select value={mastery} onChange={(event) => setMastery(event.target.value)}>
          <option value="">全部状态</option>
          <option value="new">新词</option>
          <option value="learning">学习中</option>
          <option value="reviewing">复习中</option>
          <option value="mastered">已掌握</option>
        </select>
        <select value={rootFamily} onChange={(event) => setRootFamily(event.target.value)}>
          <option value="">全部词族</option>
          {rootFamilyOptions.map((item) => (
            <option value={item.rootFamily} key={item.rootFamily}>
              {item.rootFamily} ({item.count})
            </option>
          ))}
        </select>
      </div>
      {loading && <PageState text="正在读取生词本..." />}
      {error && <PageState text={error} />}
      <div className="table panel">
        {(data || []).map((item) => (
          <div className="table-row" key={item.id}>
            <div>
              <strong>{item.word}</strong>
              <p>{item.translation || "待补充释义"}</p>
              <small>{item.englishDefinition || item.exampleSentence}</small>
            </div>
            <span>{item.rootFamily || item.lemma || "-"}</span>
            <span>{item.frequency} 次</span>
            <span>{item.reviewCount} / {item.wrongCount}</span>
            <span className="pill">{item.masteryLevel}</span>
            <div className="row-actions">
              <button className="icon-button" onClick={() => markMastered(item)} aria-label="标记掌握"><Check size={16} /></button>
              <button className="icon-button" onClick={() => remove(item)} aria-label="删除"><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ReviewPage() {
  const { data, loading, error } = useAsync<Vocabulary[]>(() => request("/review/today"), []);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [answers, setAnswers] = useState<{ vocabularyId: string; result: string }[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const current = data?.[index];

  async function answer(result: string) {
    if (!current || !data) return;
    const nextAnswers = [...answers, { vocabularyId: current.id, result }];
    setAnswers(nextAnswers);
    setRevealed(false);
    if (index + 1 >= data.length) {
      const resultSummary = await request("/review/submit", { method: "POST", body: JSON.stringify({ items: nextAnswers }) });
      setSummary(resultSummary);
    } else {
      setIndex(index + 1);
    }
  }

  if (loading) return <PageState text="正在生成今日复习卡片..." />;
  if (error) return <PageState text={error} />;
  if (!data?.length) return <EmptyState title="生词本还没有可复习内容" action="去整理高亮" onAction={() => navigate("/highlights/today")} />;
  if (summary) {
    return (
      <section>
        <PageHeader title="复习完成" subtitle="今天的卡片已经记录。" />
        <div className="stats-row">
          <Metric label="总数" value={summary.totalWords} hint="词" />
          <Metric label="认识" value={summary.knownCount} hint="个" />
          <Metric label="模糊" value={summary.unsureCount} hint="个" />
          <Metric label="不认识" value={summary.unknownCount} hint="个" />
        </div>
        <div className="panel">
          <h3>今日重点学习词</h3>
          <div className="tag-list">{summary.focusWords.map((word: Vocabulary) => <span className="tag" key={word.id}>{word.word}</span>)}</div>
        </div>
      </section>
    );
  }

  return (
    <section className="review-page">
      <PageHeader title="每日复习" subtitle={`${index + 1} / ${data.length}`} />
      <div className="review-card panel" onClick={() => setRevealed(true)}>
        <span className="muted">点击卡片查看释义</span>
        <h1>{current?.word}</h1>
        {revealed && (
          <div className="answer-side">
            <p><strong>中文：</strong>{current?.translation || "待补充"}</p>
            <p><strong>英文：</strong>{current?.englishDefinition || "No definition yet."}</p>
            <p><strong>例句：</strong>{current?.exampleSentence || "No example yet."}</p>
          </div>
        )}
      </div>
      <div className="button-row centered">
        <Button variant="secondary" onClick={() => answer("known")}>认识</Button>
        <Button variant="secondary" onClick={() => answer("unsure")}>模糊</Button>
        <Button onClick={() => answer("unknown")}>不认识</Button>
      </div>
    </section>
  );
}

function SpeakingPage() {
  const { data, loading, error } = useAsync<any>(() => request("/speaking/today"), []);
  if (loading) return <PageState text="正在准备今日口语主题..." />;
  if (error) return <PageState text={error} />;

  return (
    <section>
      <PageHeader title="今日口语主题" subtitle="复制提示词到 GPT 语音对话模式即可练习。" />
      <div className="panel speaking-panel">
        <h2>{data.topic}</h2>
        <p>{data.chineseExplanation}</p>
        <h3>关键词</h3>
        <div className="tag-list">{data.keywords.map((item: string) => <span className="tag" key={item}>{item}</span>)}</div>
        <h3>可用表达</h3>
        <div className="tag-list">{data.usefulExpressions.map((item: string) => <span className="tag" key={item}>{item}</span>)}</div>
        <h3>参考观点</h3>
        <ul>{data.referenceIdeas.map((item: string) => <li key={item}>{item}</li>)}</ul>
        <div className="prompt-box">{data.prompt}</div>
        <Button icon={<Clipboard size={16} />} onClick={() => navigator.clipboard.writeText(data.prompt)}>复制提示词</Button>
      </div>
    </section>
  );
}

function renderHighlightedArticle(content: string, highlights: HighlightItem[]) {
  const paragraphs = content.split(/\n+/);
  return paragraphs.map((paragraph, paragraphIndex) => {
    let parts: React.ReactNode[] = [paragraph];
    for (const highlight of highlights) {
      parts = parts.flatMap((part) => {
        if (typeof part !== "string") return [part];
        const split = part.split(highlight.text);
        return split.flatMap((piece, index) => index === split.length - 1 ? [piece] : [piece, <mark key={`${highlight.id}-${paragraphIndex}-${index}`}>{highlight.text}</mark>]);
      });
    }
    return <p key={paragraphIndex}>{parts}</p>;
  });
}

function PageHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </header>
  );
}

function PageState({ text }: { text: string }) {
  return <div className="panel page-state">{text}</div>;
}

function EmptyState({ title, action, onAction }: { title: string; action: string; onAction: () => void }) {
  return (
    <div className="panel empty-state">
      <h2>{title}</h2>
      <Button onClick={onAction}>{action}</Button>
    </div>
  );
}

function Metric({ label, value, hint }: { label: string; value: string | number; hint: string }) {
  return (
    <div className="metric panel">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{hint}</small>
    </div>
  );
}

function Button({ children, icon, variant = "primary", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode; variant?: "primary" | "secondary" }) {
  return (
    <button className={`button ${variant}`} {...props}>
      {icon}
      <span>{children}</span>
    </button>
  );
}

function Field({ label, value, onChange, required, placeholder }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; placeholder?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input required={required} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
