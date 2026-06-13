import type { Vocabulary } from "@prisma/client";

function daysSince(date: Date | null) {
  if (!date) return 30;
  return Math.max(0, Math.floor((Date.now() - date.getTime()) / 86_400_000));
}

function weight(vocabulary: Vocabulary) {
  const recentBonus = daysSince(vocabulary.createdAt) <= 7 ? 10 : 0;
  const masteredPenalty = vocabulary.masteryLevel === "mastered" ? 20 : 0;
  return vocabulary.frequency * 2 + vocabulary.wrongCount * 3 + daysSince(vocabulary.lastReviewedAt) + recentBonus - masteredPenalty;
}

function takeWeighted(items: Vocabulary[], count: number, used: Set<string>) {
  const selected: Vocabulary[] = [];
  for (const item of items.sort((a, b) => weight(b) - weight(a))) {
    if (selected.length >= count) break;
    if (used.has(item.id)) continue;
    used.add(item.id);
    selected.push(item);
  }
  return selected;
}

export function pickReviewWords(vocabulary: Vocabulary[], count: number) {
  const used = new Set<string>();
  const recentCount = Math.round(count * 0.4);
  const frequentCount = Math.round(count * 0.3);
  const wrongCount = Math.round(count * 0.2);
  const randomCount = count - recentCount - frequentCount - wrongCount;

  const recent = vocabulary.filter((item) => daysSince(item.createdAt) <= 7);
  const frequent = [...vocabulary].sort((a, b) => b.frequency - a.frequency);
  const wrong = vocabulary.filter((item) => item.wrongCount > 0);
  const old = vocabulary.filter((item) => daysSince(item.createdAt) > 7);

  const selected = [
    ...takeWeighted(recent, recentCount, used),
    ...takeWeighted(frequent, frequentCount, used),
    ...takeWeighted(wrong, wrongCount, used),
    ...takeWeighted(old, randomCount, used)
  ];

  if (selected.length < count) {
    selected.push(...takeWeighted(vocabulary.filter((item) => item.masteryLevel !== "mastered"), count - selected.length, used));
  }
  if (selected.length < count) {
    selected.push(...takeWeighted(vocabulary, count - selected.length, used));
  }

  return selected.slice(0, count);
}
