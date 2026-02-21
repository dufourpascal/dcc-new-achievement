import { NextRequest, NextResponse } from "next/server";

import { createAchievement, listAchievements, listCategories } from "@/lib/storage";
import { createAchievementSchema } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q") ?? undefined;
  const category = request.nextUrl.searchParams.get("category") ?? undefined;
  const status = request.nextUrl.searchParams.get("status") ?? undefined;

  const [items, categories] = await Promise.all([
    listAchievements({ query, category, status }),
    listCategories(),
  ]);

  return NextResponse.json({ items, categories });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createAchievementSchema.parse(body);
    const created = await createAchievement(parsed);

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create achievement.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
