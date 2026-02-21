import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

import {
  achievementSchema,
  createAchievementSchema,
  type Achievement,
  type CreateAchievementInput,
  type UpdateAchievementInput,
} from "@/lib/types";

const DATA_ROOT = path.join(process.cwd(), "data", "achievements");

type ListOptions = {
  query?: string;
  category?: string;
  status?: string;
};

function normalizeCategory(raw: string): string {
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  if (!normalized) {
    throw new Error("Category must include at least one letter or number.");
  }

  return normalized;
}

function categoryPath(category: string): string {
  return path.join(DATA_ROOT, normalizeCategory(category));
}

function achievementPath(category: string, id: string): string {
  return path.join(categoryPath(category), `${id}.json`);
}

async function ensureRoot(): Promise<void> {
  await fs.mkdir(DATA_ROOT, { recursive: true });
}

async function readAchievementFile(filePath: string): Promise<Achievement | null> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const json = JSON.parse(raw);
    const parsed = achievementSchema.safeParse(json);

    if (!parsed.success) {
      return null;
    }

    return parsed.data;
  } catch {
    return null;
  }
}

function matchesQuery(item: Achievement, query?: string): boolean {
  if (!query) {
    return true;
  }

  const needle = query.toLowerCase();
  const haystack = [
    item.title,
    item.cardText,
    item.rewardText,
    item.imagePrompt ?? "",
    item.targetApp ?? "",
    item.tone,
    item.category,
    ...item.tags,
  ]
    .join(" ")
    .toLowerCase();

  return haystack.includes(needle);
}

export async function listCategories(): Promise<string[]> {
  await ensureRoot();

  const entries = await fs.readdir(DATA_ROOT, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

export async function listAchievements(options: ListOptions = {}): Promise<Achievement[]> {
  await ensureRoot();
  const targetCategory = options.category ? normalizeCategory(options.category) : undefined;

  const categories = targetCategory ? [targetCategory] : await listCategories();
  const all: Achievement[] = [];

  for (const category of categories) {
    const dir = categoryPath(category);

    let files: string[] = [];
    try {
      files = await fs.readdir(dir);
    } catch {
      continue;
    }

    for (const file of files) {
      if (!file.endsWith(".json")) {
        continue;
      }

      const item = await readAchievementFile(path.join(dir, file));
      if (!item) {
        continue;
      }

      if (options.status && item.status !== options.status) {
        continue;
      }

      if (!matchesQuery(item, options.query)) {
        continue;
      }

      all.push(item);
    }
  }

  return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getAchievement(category: string, id: string): Promise<Achievement | null> {
  await ensureRoot();
  const item = await readAchievementFile(achievementPath(category, id));
  return item;
}

export async function createAchievement(input: CreateAchievementInput): Promise<Achievement> {
  await ensureRoot();
  const parsed = createAchievementSchema.parse(input);
  const category = normalizeCategory(parsed.category);

  const record: Achievement = {
    id: randomUUID(),
    category,
    title: parsed.title,
    cardText: parsed.cardText,
    rewardText: parsed.rewardText,
    targetApp: parsed.targetApp,
    tone: parsed.tone,
    tags: parsed.tags,
    imagePrompt: parsed.imagePrompt,
    imagePath: parsed.imagePath,
    status: parsed.status,
    generationInput: parsed.generationInput,
    generationRaw: parsed.generationRaw,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const dir = categoryPath(category);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(achievementPath(category, record.id), JSON.stringify(record, null, 2) + "\n", "utf8");

  return record;
}

export async function updateAchievement(
  currentCategory: string,
  id: string,
  updates: UpdateAchievementInput,
): Promise<Achievement | null> {
  await ensureRoot();
  const existing = await getAchievement(currentCategory, id);

  if (!existing) {
    return null;
  }

  const nextCategory = updates.category ? normalizeCategory(updates.category) : existing.category;
  const merged: Achievement = {
    ...existing,
    ...updates,
    category: nextCategory,
    tags: updates.tags ?? existing.tags,
    updatedAt: new Date().toISOString(),
  };

  const parsed = achievementSchema.parse(merged);

  const nextDir = categoryPath(nextCategory);
  await fs.mkdir(nextDir, { recursive: true });

  const oldPath = achievementPath(existing.category, existing.id);
  const newPath = achievementPath(nextCategory, existing.id);

  if (oldPath !== newPath) {
    await fs.rename(oldPath, newPath);
  }

  await fs.writeFile(newPath, JSON.stringify(parsed, null, 2) + "\n", "utf8");

  return parsed;
}

export async function deleteAchievement(category: string, id: string): Promise<boolean> {
  await ensureRoot();

  try {
    await fs.unlink(achievementPath(category, id));
    return true;
  } catch {
    return false;
  }
}
