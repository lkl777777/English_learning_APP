import { estimateReadingTime } from "./utils.js";

type ImageResponse = {
  data?: Array<{ b64_json?: string; url?: string }>;
};

export function buildArticleImagePrompt(article: { title: string; summary?: string | null; topic?: string | null; content: string }) {
  const excerpt = article.summary || article.content.slice(0, 900);
  return [
    "Create an editorial illustration for an English reading article.",
    "Style: modern magazine illustration, realistic enough for news reading, no text, no logos, no identifiable public figures.",
    `Topic: ${article.topic || "news and learning"}.`,
    `Title: ${article.title}.`,
    `Article context: ${excerpt}`,
    "The image should support comprehension without sensationalism."
  ].join("\n");
}

export async function generateArticleImage(article: { title: string; summary?: string | null; topic?: string | null; content: string }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return { imageUrl: "", imagePrompt: buildArticleImagePrompt(article), skippedReason: "OPENAI_API_KEY is not configured" };

  const prompt = buildArticleImagePrompt(article);
  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-1",
      prompt,
      size: "1024x1024",
      quality: "low",
      output_format: "webp"
    })
  });

  const payload = (await response.json().catch(() => ({}))) as ImageResponse & { error?: { message?: string } };
  if (!response.ok) {
    throw new Error(payload.error?.message || "OpenAI image generation failed");
  }

  const image = payload.data?.[0];
  if (image?.b64_json) return { imageUrl: `data:image/webp;base64,${image.b64_json}`, imagePrompt: prompt };
  if (image?.url) return { imageUrl: image.url, imagePrompt: prompt };
  throw new Error("OpenAI image response did not include image data");
}

export function inferArticleDifficulty(content: string) {
  const words = content.trim().split(/\s+/).filter(Boolean);
  const averageWordLength = words.reduce((total, word) => total + word.replace(/[^a-z]/gi, "").length, 0) / Math.max(words.length, 1);
  const minutes = estimateReadingTime(content);
  if (minutes >= 9 || averageWordLength >= 6.3) return "B2+";
  if (minutes >= 6 || averageWordLength >= 5.8) return "B2";
  return "B1+";
}
