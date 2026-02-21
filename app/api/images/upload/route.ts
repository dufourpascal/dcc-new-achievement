import { randomUUID } from "node:crypto";
import path from "node:path";
import { promises as fs } from "node:fs";

import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const allowedMimeToExt: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const maybeFile = formData.get("file");

    if (!(maybeFile instanceof File)) {
      return NextResponse.json({ error: "Image file is required." }, { status: 400 });
    }

    const extension = allowedMimeToExt[maybeFile.type];
    if (!extension) {
      return NextResponse.json({ error: "Unsupported image type." }, { status: 400 });
    }

    if (maybeFile.size > 8 * 1024 * 1024) {
      return NextResponse.json({ error: "Image exceeds 8MB limit." }, { status: 400 });
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadDir, { recursive: true });

    const filename = `${Date.now()}-${randomUUID()}.${extension}`;
    const filepath = path.join(uploadDir, filename);
    const bytes = Buffer.from(await maybeFile.arrayBuffer());

    await fs.writeFile(filepath, bytes);

    return NextResponse.json({ imagePath: `/uploads/${filename}` }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not upload image.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
