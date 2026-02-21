import { z } from "zod";

export const statusSchema = z.enum(["draft", "approved"]);
export const lengthStyleSchema = z.enum(["short", "medium", "long"]);
const optionalText = z.preprocess((value) => {
  if (typeof value !== "string") {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}, z.string().min(1).optional());

export const generationInputSchema = z.object({
  purpose: optionalText,
  targetApp: optionalText,
  tone: optionalText,
  extraNotes: optionalText,
  followUpPrompt: optionalText,
  lengthStyle: lengthStyleSchema.default("medium"),
});

export const generatedAchievementContextSchema = z.object({
  title: z.string().min(1).max(120),
  cardText: z.string().min(1).max(2200),
  rewardText: z.string().min(1).max(220),
  imagePrompt: z.string().min(1).max(1000),
  tone: z.string().min(1).max(80),
  tags: z.array(z.string().min(1)).max(8),
  targetApp: z.string().min(1).optional(),
});

export const achievementSchema = z.object({
  id: z.string().min(1),
  category: z.string().min(1),
  title: z.string().min(1),
  cardText: z.string().min(1),
  rewardText: z.string().min(1),
  targetApp: z.string().min(1).optional(),
  tone: z.string().min(1),
  tags: z.array(z.string()).default([]),
  imagePrompt: z.string().min(1).optional(),
  imagePath: z.string().optional(),
  status: statusSchema.default("draft"),
  generationInput: generationInputSchema.optional(),
  generationRaw: z.string().optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const createAchievementSchema = z.object({
  category: z.string().min(1),
  title: z.string().min(1),
  cardText: z.string().min(1),
  rewardText: z.string().min(1),
  targetApp: z.string().min(1).optional(),
  tone: z.string().min(1),
  tags: z.array(z.string()).default([]),
  imagePrompt: z.string().min(1).optional(),
  imagePath: z.string().optional(),
  status: statusSchema.default("draft"),
  generationInput: generationInputSchema.optional(),
  generationRaw: z.string().min(1),
});

export const updateAchievementSchema = z.object({
  category: z.string().min(1).optional(),
  title: z.string().min(1).optional(),
  cardText: z.string().min(1).optional(),
  rewardText: z.string().min(1).optional(),
  targetApp: z.string().min(1).optional(),
  tone: z.string().min(1).optional(),
  tags: z.array(z.string()).optional(),
  imagePrompt: z.string().min(1).optional(),
  imagePath: z.string().optional(),
  status: statusSchema.optional(),
  generationInput: generationInputSchema.optional(),
  generationRaw: z.string().optional(),
});

export const generateAchievementSchema = generationInputSchema.extend({
  existingTags: z.array(z.string()).optional(),
  currentAchievement: generatedAchievementContextSchema.optional(),
});

export const generatedAchievementSchema = z.object({
  title: z.string().min(1).max(120),
  cardText: z.string().min(1).max(2200),
  rewardText: z.string().min(1).max(220),
  imagePrompt: z.string().min(1).max(1000),
  tone: z.string().min(1).max(80),
  tags: z.array(z.string().min(1)).max(8),
});

export const achievementImagePayloadSchema = z.object({
  title: z.string().min(1).max(240),
  cardText: z.string().min(1).max(4000),
  rewardText: z.string().min(1).max(500),
  targetApp: z.string().min(1).optional(),
  tone: z.string().min(1).max(100),
  tags: z.array(z.string().min(1)).max(20).default([]),
  imagePath: z.string().min(1).optional(),
  category: z.string().min(1),
  status: statusSchema,
  lengthStyle: lengthStyleSchema.default("medium"),
});

export type Achievement = z.infer<typeof achievementSchema>;
export type CreateAchievementInput = z.infer<typeof createAchievementSchema>;
export type UpdateAchievementInput = z.infer<typeof updateAchievementSchema>;
export type GenerationInput = z.infer<typeof generationInputSchema>;
export type GenerateAchievementInput = z.infer<typeof generateAchievementSchema>;
export type GeneratedAchievement = z.infer<typeof generatedAchievementSchema>;
export type LengthStyle = z.infer<typeof lengthStyleSchema>;
export type AchievementImagePayload = z.infer<typeof achievementImagePayloadSchema>;
