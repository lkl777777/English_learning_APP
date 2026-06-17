import dns from "node:dns/promises";
import net from "node:net";

const MAX_HTML_BYTES = 1_500_000;
const MAX_CONTENT_CHARS = 25_000;

export type FetchedArticle = {
  title: string;
  source: string;
  url: string;
  content: string;
  summary?: string;
};

export async function fetchArticleFromUrl(input: string): Promise<FetchedArticle> {
  const { response, url } = await fetchWithSafeRedirects(normalizeArticleUrl(input));

  if (!response.ok) {
    throw new Error(`The page returned HTTP ${response.status}`);
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType && !contentType.toLowerCase().includes("text/html")) {
    throw new Error("The URL does not look like an HTML article page");
  }

  const html = await readLimitedHtml(response);
  const source = readableSource(url.hostname);
  const title = extractTitle(html) || source;
  const summary = extractMeta(html, "description") || extractMeta(html, "og:description");
  const content = extractArticleText(html);

  if (content.split(/\s+/).filter(Boolean).length < 80) {
    throw new Error("Could not find enough readable article text on this page");
  }

  return {
    title,
    source,
    url: url.toString(),
    content,
    summary
  };
}

async function fetchWithSafeRedirects(initialUrl: URL) {
  let url = initialUrl;
  for (let redirectCount = 0; redirectCount <= 5; redirectCount += 1) {
    await assertPublicHost(url.hostname);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(url.toString(), {
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "DailyEnglishLearningAssistant/0.1 (+article-import)",
          Accept: "text/html,application/xhtml+xml"
        }
      });

      if (![301, 302, 303, 307, 308].includes(response.status)) {
        return { response, url };
      }

      const location = response.headers.get("location");
      if (!location) return { response, url };
      url = normalizeArticleUrl(new URL(location, url).toString());
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error("The page redirected too many times");
}

function normalizeArticleUrl(input: string) {
  const raw = input.trim();
  const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only http and https URLs are supported");
  }
  if (url.username || url.password) {
    throw new Error("URLs with embedded credentials are not supported");
  }
  return url;
}

async function assertPublicHost(hostname: string) {
  if (hostname === "localhost" || hostname.endsWith(".localhost")) {
    throw new Error("Local URLs cannot be imported");
  }

  const directIp = net.isIP(hostname) ? [{ address: hostname }] : [];
  const records = directIp.length ? directIp : await dns.lookup(hostname, { all: true, verbatim: true });
  if (!records.length || records.some((record) => isPrivateAddress(record.address))) {
    throw new Error("Private or local network URLs cannot be imported");
  }
}

function isPrivateAddress(address: string) {
  if (net.isIPv4(address)) {
    const [a, b] = address.split(".").map(Number);
    return (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      a === 0
    );
  }

  const normalized = address.toLowerCase();
  return (
    normalized === "::1" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe80:") ||
    normalized === "::"
  );
}

async function readLimitedHtml(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) return response.text();

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > MAX_HTML_BYTES) {
      throw new Error("The page is too large to import");
    }
    chunks.push(value);
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(Buffer.concat(chunks));
}

function extractTitle(html: string) {
  return (
    extractMeta(html, "og:title") ||
    extractMeta(html, "twitter:title") ||
    firstMatch(html, /<title[^>]*>([\s\S]*?)<\/title>/i) ||
    firstMatch(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i)
  )?.trim();
}

function extractMeta(html: string, name: string) {
  const escaped = escapeRegExp(name);
  const patterns = [
    new RegExp(`<meta[^>]+(?:name|property)=["']${escaped}["'][^>]+content=["']([^"']+)["'][^>]*>`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${escaped}["'][^>]*>`, "i")
  ];
  for (const pattern of patterns) {
    const value = firstMatch(html, pattern);
    if (value) return decodeHtml(value).trim();
  }
  return "";
}

function extractArticleText(html: string) {
  const candidates = [
    ...matchBlocks(html, "article"),
    ...matchBlocks(html, "main"),
    firstMatch(html, /<body[^>]*>([\s\S]*?)<\/body>/i) || html
  ];

  const ranked = candidates
    .map((candidate) => htmlToText(candidate))
    .map((text) => ({ text, score: scoreText(text) }))
    .sort((a, b) => b.score - a.score);

  return (ranked[0]?.text || "").slice(0, MAX_CONTENT_CHARS).trim();
}

function htmlToText(html: string) {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<(header|footer|nav|aside|form|button|svg|iframe)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(h[1-6]|p|li|blockquote|br|div|section)[^>]*>/gi, "\n")
    .replace(/<\/(h[1-6]|p|li|blockquote|div|section)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  return decodeHtml(cleaned)
    .split(/\n+/)
    .map((line) => line.replace(/[ \t\r\f\v]+/g, " ").trim())
    .filter((line) => line.length >= 40 && !looksLikeBoilerplate(line))
    .join("\n\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function scoreText(text: string) {
  const words = text.split(/\s+/).filter(Boolean).length;
  const paragraphs = text.split(/\n{2,}/).filter(Boolean).length;
  return words + paragraphs * 12;
}

function looksLikeBoilerplate(line: string) {
  const lower = line.toLowerCase();
  return [
    "subscribe",
    "sign up",
    "cookie",
    "privacy policy",
    "terms of use",
    "all rights reserved",
    "advertisement"
  ].some((keyword) => lower.includes(keyword));
}

function matchBlocks(html: string, tag: string) {
  return [...html.matchAll(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi"))].map((match) => match[1]);
}

function firstMatch(html: string, pattern: RegExp) {
  const match = html.match(pattern);
  return match?.[1] ? decodeHtml(stripTags(match[1])) : "";
}

function stripTags(value: string) {
  return value.replace(/<[^>]+>/g, " ");
}

function decodeHtml(value: string) {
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

function readableSource(hostname: string) {
  return hostname.replace(/^www\./i, "");
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
