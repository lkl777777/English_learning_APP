import type { Response } from "express";

export function ok<T>(res: Response, data: T) {
  return res.json({ data });
}

export function fail(res: Response, status: number, code: string, message: string) {
  return res.status(status).json({ error: { code, message } });
}

export function parseJsonArray(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function estimateReadingTime(content: string) {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

export function inferSentence(content: string, selected: string) {
  const index = content.indexOf(selected);
  if (index < 0) return selected;
  const before = content.lastIndexOf(".", index);
  const after = content.indexOf(".", index + selected.length);
  const start = before >= 0 ? before + 1 : 0;
  const end = after >= 0 ? after + 1 : content.length;
  return content.slice(start, end).replace(/\s+/g, " ").trim();
}

export function mockVocabularyAnalysis(text: string, sentence?: string | null) {
  const clean = text.trim();
  const isPhrase = clean.split(/\s+/).length > 1;
  const lemma = clean.toLowerCase().replace(/[^\w\s'-]/g, "");
  return {
    word: clean,
    lemma,
    translation: "待补充释义",
    englishDefinition: isPhrase ? "A highlighted phrase from today's reading." : "A highlighted word from today's reading.",
    partOfSpeech: isPhrase ? "phrase" : "unknown",
    rootFamily: lemma.split(/\s+/)[0] || lemma,
    exampleSentence: sentence || clean,
    isPhrase
  };
}
