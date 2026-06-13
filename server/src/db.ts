import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

export function startOfDay(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export async function getDefaultUser() {
  const existing = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  if (existing) return existing;

  return prisma.user.create({
    data: {
      name: "English Learner",
      email: "learner@example.local",
      level: "B1",
      preferredTopics: "technology, education",
      dailyReviewCount: 25
    }
  });
}
