import { NextRequest, NextResponse } from "next/server";

import { deleteAchievement, getAchievement, updateAchievement } from "@/lib/storage";
import { updateAchievementSchema } from "@/lib/types";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ category: string; id: string }>;
};

export async function GET(_request: NextRequest, context: RouteContext) {
  const { category, id } = await context.params;
  const item = await getAchievement(category, id);

  if (!item) {
    return NextResponse.json({ error: "Achievement not found." }, { status: 404 });
  }

  return NextResponse.json({ item });
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const { category, id } = await context.params;

  try {
    const body = await request.json();
    const updates = updateAchievementSchema.parse(body);
    const updated = await updateAchievement(category, id, updates);

    if (!updated) {
      return NextResponse.json({ error: "Achievement not found." }, { status: 404 });
    }

    return NextResponse.json({ item: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update achievement.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { category, id } = await context.params;
  const deleted = await deleteAchievement(category, id);

  if (!deleted) {
    return NextResponse.json({ error: "Achievement not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
