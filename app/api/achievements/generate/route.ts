import { NextRequest, NextResponse } from "next/server";

import { generateAchievementWithCodex } from "@/lib/codex";
import { generateAchievementSchema } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = generateAchievementSchema.parse(body);
    const result = await generateAchievementWithCodex(parsed);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not generate achievement.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
