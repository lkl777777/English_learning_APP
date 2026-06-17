export type CuratedTopic = "economy" | "news" | "science" | "sports";

export type CuratedArticleCandidate = {
  title: string;
  url: string;
  source: string;
  topic: CuratedTopic;
  publishedAt?: string;
};

type FeedSource = {
  source: string;
  topic: CuratedTopic;
  feedUrl: string;
};

export const curatedFeeds: FeedSource[] = [
  { source: "China Daily", topic: "news", feedUrl: "https://www.chinadaily.com.cn/rss/world_rss.xml" },
  { source: "China Daily", topic: "economy", feedUrl: "https://www.chinadaily.com.cn/rss/bizchina_rss.xml" },
  { source: "China Daily", topic: "sports", feedUrl: "https://www.chinadaily.com.cn/rss/sports_rss.xml" },
  { source: "CNN", topic: "news", feedUrl: "http://rss.cnn.com/rss/edition.rss" },
  { source: "CNN", topic: "economy", feedUrl: "http://rss.cnn.com/rss/money_news_international.rss" },
  { source: "CNN", topic: "science", feedUrl: "http://rss.cnn.com/rss/edition_space.rss" },
  { source: "CNN", topic: "sports", feedUrl: "http://rss.cnn.com/rss/edition_sport.rss" }
];

export async function fetchCuratedCandidates(topic?: string) {
  const wantedTopic = isCuratedTopic(topic) ? topic : "";
  const feeds = wantedTopic ? curatedFeeds.filter((feed) => feed.topic === wantedTopic) : curatedFeeds;
  const settled = await Promise.allSettled(feeds.map(fetchFeedCandidates));
  const candidates = settled.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
  const seen = new Set<string>();

  return candidates
    .filter((candidate) => {
      const key = candidate.url.replace(/[?#].*$/, "");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 24);
}

async function fetchFeedCandidates(feed: FeedSource): Promise<CuratedArticleCandidate[]> {
  const response = await fetch(feed.feedUrl, {
    headers: {
      "User-Agent": "DailyEnglishLearningAssistant/0.1 (+curated-feed)",
      Accept: "application/rss+xml, application/xml, text/xml"
    }
  });
  if (!response.ok) throw new Error(`${feed.source} feed returned HTTP ${response.status}`);

  const xml = await response.text();
  return matchItems(xml)
    .map((item) => ({
      title: cleanXmlText(firstTag(item, "title")),
      url: cleanXmlText(firstTag(item, "link")) || cleanXmlText(firstTag(item, "guid")),
      publishedAt: cleanXmlText(firstTag(item, "pubDate")) || cleanXmlText(firstTag(item, "published")),
      source: feed.source,
      topic: feed.topic
    }))
    .filter((item) => item.title && /^https?:\/\//i.test(item.url))
    .slice(0, 8);
}

function matchItems(xml: string) {
  const rssItems = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].map((match) => match[1]);
  if (rssItems.length) return rssItems;
  return [...xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)].map((match) => match[1]);
}

function firstTag(xml: string, tag: string) {
  return xml.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"))?.[1] || "";
}

function cleanXmlText(value: string) {
  return decodeXml(value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function decodeXml(value: string) {
  const named: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: "\"",
    apos: "'",
    nbsp: " "
  };

  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (_, entity: string) => {
    const key = entity.toLowerCase();
    if (key.startsWith("#x")) return String.fromCodePoint(Number.parseInt(key.slice(2), 16));
    if (key.startsWith("#")) return String.fromCodePoint(Number.parseInt(key.slice(1), 10));
    return named[key] || `&${entity};`;
  });
}

function isCuratedTopic(value: unknown): value is CuratedTopic {
  return value === "economy" || value === "news" || value === "science" || value === "sports";
}
