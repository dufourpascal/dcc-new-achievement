import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { findBlockedReferences } from "@/lib/style-guard";
import {
  type GenerateAchievementInput,
  generatedAchievementSchema,
  type GeneratedAchievement,
} from "@/lib/types";

const execFileAsync = promisify(execFile);

const OUTPUT_SCHEMA = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string", minLength: 1, maxLength: 120 },
    cardText: { type: "string", minLength: 1, maxLength: 2200 },
    rewardText: { type: "string", minLength: 1, maxLength: 220 },
    imagePrompt: { type: "string", minLength: 1, maxLength: 1000 },
    tone: { type: "string", minLength: 1, maxLength: 80 },
    tags: {
      type: "array",
      items: { type: "string", minLength: 1 },
      maxItems: 8,
    },
  },
  required: ["title", "cardText", "rewardText", "imagePrompt", "tone", "tags"],
};

const titlePrefixPatterns: RegExp[] = [
  /^\s*achievement\s+unlocked\s*[:\-!]*\s*/i,
  /^\s*new\s+achievement\s*[:\-!]*\s*/i,
  /^\s*unlocked\s*[:\-!]*\s*/i,
];
const rewardPrefixPatterns: RegExp[] = [
  /^\s*reward(\s+unlocked)?\s*[:\-!]*\s*/i,
  /^\s*reward\s+granted\s*[:\-!]*\s*/i,
];
const imagePromptPrefixPatterns: RegExp[] = [
  /^\s*image\s+prompt\s*[:\-!]*\s*/i,
  /^\s*prompt\s*[:\-!]*\s*/i,
];

function sanitizeGeneratedTitle(title: string): string {
  const original = title.trim();
  let next = original;

  for (const pattern of titlePrefixPatterns) {
    next = next.replace(pattern, "").trim();
  }

  return next.length > 0 ? next : original;
}

function sanitizeGeneratedRewardText(text: string): string {
  const original = text.trim();
  let next = original;

  for (let i = 0; i < 4; i += 1) {
    const before = next;
    for (const pattern of rewardPrefixPatterns) {
      next = next.replace(pattern, "").trim();
    }

    if (next === before) {
      break;
    }
  }

  return next.length > 0 ? next : original;
}

function sanitizeGeneratedImagePrompt(text: string): string {
  const original = text.trim();
  let next = original;

  for (let i = 0; i < 3; i += 1) {
    const before = next;
    for (const pattern of imagePromptPrefixPatterns) {
      next = next.replace(pattern, "").trim();
    }
    if (next === before) {
      break;
    }
  }

  return next.length > 0 ? next : original;
}

function buildPrompt(input: GenerateAchievementInput): string {
  const hasFollowUp = Boolean(input.followUpPrompt?.trim() && input.currentAchievement);
  const lengthInstructions =
    input.lengthStyle === "short"
      ? "Write cardText as exactly one sentence."
      : input.lengthStyle === "long"
        ? "Write cardText as 2-3 short paragraphs."
        : "Write cardText as one compact paragraph.";

  const followUpSection = hasFollowUp
    ? [
        "Revision mode:",
        "- You are revising an existing achievement draft.",
        "- Apply the follow-up instruction while preserving coherence and style quality.",
        "- Return fully updated replacement values for all fields in the schema.",
        "Current draft:",
        `- Title: ${input.currentAchievement?.title}`,
        `- Card text: ${input.currentAchievement?.cardText}`,
        `- Reward text: ${input.currentAchievement?.rewardText}`,
        `- Image prompt: ${input.currentAchievement?.imagePrompt}`,
        `- Tone: ${input.currentAchievement?.tone}`,
        `- Tags: ${(input.currentAchievement?.tags ?? []).join(", ") || "none"}`,
        `- Target app in draft: ${input.currentAchievement?.targetApp ?? "none"}`,
        `- Follow-up instruction: ${input.followUpPrompt}`,
      ]
    : [];

  return [
    hasFollowUp
      ? "Revise this achievement notification card using the follow-up instruction."
      : "Write a dramatic, witty achievement notification card.",
    "Style target: over-the-top game achievement text with punchy humor and clear reward language.",
    "Hard constraints:",
    "- Never reference Dungeon Crawler Carl, its characters, locations, events, or direct lore.",
    "- Never mention Carl, Donut, Mordecai, Borant, dungeon floors, or crawlers.",
    "- Keep wording original and usable in any app.",
    "- Use second person voice (you/your).",
    "- Keep it readable on a notification card.",
    "- Title must be the achievement name only; do not include prefixes like 'ACHIEVEMENT UNLOCKED' or 'NEW ACHIEVEMENT'.",
    "- rewardText must contain only the reward content; do not include prefixes like 'Reward:' or 'Reward unlocked:'.",
    "- imagePrompt must be a vivid, specific prompt for image generation that matches the achievement tone and event.",
    "- imagePrompt should describe composition, subject, mood, lighting, and style. Do not include text overlays.",
    `- ${lengthInstructions}`,
    ...followUpSection,
    "Input context:",
    `- Purpose: ${input.purpose ?? "not provided; choose a strong generic achievement premise"}`,
    `- Target app: ${input.targetApp ?? "not provided; infer a reasonable context or keep app-agnostic"}`,
    `- Requested tone: ${input.tone ?? "not provided; choose what fits best"}`,
    `- Extra notes: ${input.extraNotes ?? "none"}`,
    `- Length style: ${input.lengthStyle}`,
    `- Existing tags to reuse when relevant: ${(input.existingTags ?? []).join(", ") || "none"}`,
    "Return only schema-compliant JSON.",
  ].join("\n");
}

export async function generateAchievementWithCodex(input: GenerateAchievementInput): Promise<{
  generated: GeneratedAchievement;
  raw: string;
}> {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "achievement-codex-"));
  const schemaPath = path.join(tempDir, "schema.json");
  const outputPath = path.join(tempDir, "result.json");

  await fs.writeFile(schemaPath, JSON.stringify(OUTPUT_SCHEMA, null, 2), "utf8");

  try {
    await execFileAsync(
      "codex",
      [
        "exec",
        "--skip-git-repo-check",
        "--output-schema",
        schemaPath,
        "-o",
        outputPath,
        buildPrompt(input),
      ],
      {
        cwd: process.cwd(),
        timeout: 180000,
        maxBuffer: 1024 * 1024,
      },
    );

    const raw = await fs.readFile(outputPath, "utf8");
    const parsedJson = JSON.parse(raw);
    const generated = generatedAchievementSchema.parse({
      ...parsedJson,
      title: sanitizeGeneratedTitle(parsedJson.title),
      rewardText: sanitizeGeneratedRewardText(parsedJson.rewardText),
      imagePrompt: sanitizeGeneratedImagePrompt(parsedJson.imagePrompt),
      tags: parsedJson.tags.map((tag: string) => tag.trim()).filter(Boolean),
    });

    const hits = findBlockedReferences(generated);
    if (hits.length > 0) {
      throw new Error(`Generated content contains blocked references: ${hits.join(", ")}`);
    }

    return {
      generated,
      raw,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown codex generation error";
    throw new Error(`Generation failed: ${message}`);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}
