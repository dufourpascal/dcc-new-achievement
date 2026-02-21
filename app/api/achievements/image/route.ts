import { ImageResponse } from "next/og";
import { NextRequest, NextResponse } from "next/server";

import { buildAchievementImageTemplate } from "@/lib/image-render";
import { achievementImagePayloadSchema } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const payload = achievementImagePayloadSchema.parse(body);
    const template = await buildAchievementImageTemplate(payload);

    return new ImageResponse(template.element, {
      width: template.width,
      height: template.height,
      fonts: template.fonts,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "image/png",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not render PNG.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
