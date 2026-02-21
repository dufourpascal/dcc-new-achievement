import path from "node:path";
import { promises as fs } from "node:fs";

import type { AchievementImagePayload, LengthStyle } from "@/lib/types";

type StyleProfile = {
  kickerSize: number;
  titleSize: number;
  bodySize: number;
  rewardSize: number;
  minHeight: number;
};

type WrappedParagraphs = {
  linesByParagraph: string[][];
  lineCount: number;
};

type ImageFont = {
  name: string;
  data: ArrayBuffer;
  weight: 600 | 700;
  style: "normal";
};

export type RenderedImageTemplate = {
  width: number;
  height: number;
  element: React.ReactElement;
  fonts: ImageFont[];
};

const IMAGE_WIDTH = 1080;
const OUTER_MARGIN = 24;
const CARD_PADDING_X = 56;
const CARD_PADDING_Y = 54;
const PNG_IMAGE_MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

const colors = {
  bg: "#070b14",
  card: "#0d1a2b",
  border: "#2f5f7f",
  text: "#d5f0ff",
  textMuted: "#91afc2",
  accent: "#ff8a2a",
  rule: "#355a73",
};

const styleProfiles: Record<LengthStyle, StyleProfile> = {
  short: {
    kickerSize: 34,
    titleSize: 64,
    bodySize: 42,
    rewardSize: 34,
    minHeight: 860,
  },
  medium: {
    kickerSize: 30,
    titleSize: 54,
    bodySize: 34,
    rewardSize: 30,
    minHeight: 1080,
  },
  long: {
    kickerSize: 28,
    titleSize: 48,
    bodySize: 30,
    rewardSize: 28,
    minHeight: 1320,
  },
};

let cachedFonts: Promise<{ display: ArrayBuffer; body: ArrayBuffer }> | null = null;

function bufferToArrayBuffer(buffer: Buffer): ArrayBuffer {
  const copy = new Uint8Array(buffer.byteLength);
  copy.set(buffer);
  return copy.buffer;
}

async function loadFonts() {
  if (!cachedFonts) {
    cachedFonts = Promise.all([
      fs.readFile(path.join(process.cwd(), "node_modules", "@fontsource", "orbitron", "files", "orbitron-latin-700-normal.woff")),
      fs.readFile(path.join(process.cwd(), "node_modules", "@fontsource", "rajdhani", "files", "rajdhani-latin-600-normal.woff")),
    ]).then(([display, body]) => ({
      display: bufferToArrayBuffer(display),
      body: bufferToArrayBuffer(body),
    }));
  }

  return cachedFonts;
}

function lineHeight(fontSize: number, multiplier: number): number {
  return Math.round(fontSize * multiplier);
}

function charWidthFactor(char: string): number {
  if (char === " ") {
    return 0.32;
  }

  if (/[ilI1]/.test(char)) {
    return 0.28;
  }

  if (/[mwMW]/.test(char)) {
    return 0.82;
  }

  if (/[A-Z]/.test(char)) {
    return 0.64;
  }

  if (/[a-z]/.test(char)) {
    return 0.54;
  }

  if (/[0-9]/.test(char)) {
    return 0.56;
  }

  if (/[.,:;!?'"`]/.test(char)) {
    return 0.24;
  }

  if (/[()\[\]{}\-_/]/.test(char)) {
    return 0.36;
  }

  return 0.58;
}

function estimateTextWidth(text: string, fontSize: number, letterSpacing = 0): number {
  if (!text) {
    return 0;
  }

  const glyphWidth = [...text].reduce((sum, char) => sum + charWidthFactor(char) * fontSize, 0);
  return glyphWidth + Math.max(0, text.length - 1) * letterSpacing;
}

function breakLongWord(word: string, maxWidth: number, fontSize: number, letterSpacing = 0): string[] {
  const chunks: string[] = [];
  let current = "";

  for (const char of word) {
    const next = `${current}${char}`;
    if (current && estimateTextWidth(next, fontSize, letterSpacing) > maxWidth) {
      chunks.push(current);
      current = char;
    } else {
      current = next;
    }
  }

  if (current) {
    chunks.push(current);
  }

  return chunks;
}

function wrapWords(text: string, maxWidth: number, fontSize: number, letterSpacing = 0): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return [];
  }

  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const normalizedWord = word.trim();
    const wordWidth = estimateTextWidth(normalizedWord, fontSize, letterSpacing);

    if (wordWidth > maxWidth) {
      if (current) {
        lines.push(current);
        current = "";
      }

      const pieces = breakLongWord(normalizedWord, maxWidth, fontSize, letterSpacing);
      lines.push(...pieces.slice(0, -1));
      current = pieces[pieces.length - 1] ?? "";
      continue;
    }

    const candidate = current ? `${current} ${normalizedWord}` : normalizedWord;
    if (!current || estimateTextWidth(candidate, fontSize, letterSpacing) <= maxWidth) {
      current = candidate;
      continue;
    }

    lines.push(current);
    current = normalizedWord;
  }

  if (current) {
    lines.push(current);
  }

  return lines;
}

function wrapParagraphs(text: string, maxWidth: number, fontSize: number, letterSpacing = 0): WrappedParagraphs {
  const rawParagraphs = text
    .split(/\n{2,}/)
    .map((entry) => entry.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const paragraphs = rawParagraphs.length > 0 ? rawParagraphs : [text.replace(/\s+/g, " ").trim()];
  const linesByParagraph = paragraphs
    .map((paragraph) => wrapWords(paragraph, maxWidth, fontSize, letterSpacing))
    .filter((lines) => lines.length > 0);

  const lineCount = linesByParagraph.reduce((sum, lines) => sum + lines.length, 0);

  return {
    linesByParagraph,
    lineCount,
  };
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

function sanitizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function ensureRelativePublicPath(imagePath: string): string | null {
  if (!imagePath.startsWith("/")) {
    return null;
  }

  const normalized = path.posix.normalize(imagePath);
  if (!normalized.startsWith("/") || normalized.includes("..")) {
    return null;
  }

  return normalized;
}

async function resolveImageDataUri(imagePath?: string): Promise<string | null> {
  if (!imagePath) {
    return null;
  }

  if (/^data:image\//i.test(imagePath)) {
    return imagePath;
  }

  if (/^https?:\/\//i.test(imagePath)) {
    try {
      const response = await fetch(imagePath);
      if (!response.ok) {
        return null;
      }

      const mime = response.headers.get("content-type") || "image/png";
      const buffer = Buffer.from(await response.arrayBuffer());
      return `data:${mime};base64,${buffer.toString("base64")}`;
    } catch {
      return null;
    }
  }

  const relative = ensureRelativePublicPath(imagePath);
  if (!relative) {
    return null;
  }

  const absolute = path.join(process.cwd(), "public", relative);
  try {
    const bytes = await fs.readFile(absolute);
    const extension = path.extname(relative).toLowerCase();
    const mime = PNG_IMAGE_MIME_BY_EXT[extension] ?? "image/png";
    return `data:${mime};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function buildAchievementImageTemplate(payload: AchievementImagePayload): Promise<RenderedImageTemplate> {
  const profile = styleProfiles[payload.lengthStyle];
  const fonts = await loadFonts();

  const innerWidth = IMAGE_WIDTH - OUTER_MARGIN * 2 - CARD_PADDING_X * 2;

  const kickerLineHeight = lineHeight(profile.kickerSize, 1.2);
  const titleLineHeight = lineHeight(profile.titleSize, 1.1);
  const bodyLineHeight = lineHeight(profile.bodySize, 1.28);
  const rewardLineHeight = lineHeight(profile.rewardSize, 1.26);

  const titleLines = wrapWords(sanitizeText(payload.title).toUpperCase(), innerWidth, profile.titleSize, 0.5);
  const bodyParagraphs = wrapParagraphs(payload.cardText, innerWidth, profile.bodySize, 0.15);
  const rewardLabelSize = Math.max(22, Math.round(profile.rewardSize * 0.74));
  const rewardLabelLineHeight = lineHeight(rewardLabelSize, 1.2);
  const rewardLines = wrapWords(sanitizeText(payload.rewardText), innerWidth, profile.rewardSize, 0.1);
  const imageDataUri = await resolveImageDataUri(payload.imagePath);
  const imageBlockHeight = imageDataUri ? Math.round(innerWidth * (9 / 16)) : 0;

  const bodyParagraphGap = Math.round(profile.bodySize * 0.7);
  const bodyHeight = bodyParagraphs.linesByParagraph.reduce((sum, lines, index) => {
    const paragraphHeight = lines.length * bodyLineHeight;
    const gap = index > 0 ? bodyParagraphGap : 0;
    return sum + gap + paragraphHeight;
  }, 0);

  const contentHeight =
    kickerLineHeight +
    24 +
    titleLines.length * titleLineHeight +
    24 +
    (imageDataUri ? imageBlockHeight + 26 : 0) +
    bodyHeight +
    26 +
    2 +
    20 +
    rewardLabelLineHeight +
    10 +
    rewardLines.length * rewardLineHeight +
    8;

  const requiredHeight = OUTER_MARGIN * 2 + CARD_PADDING_Y * 2 + contentHeight;
  const imageHeight = clamp(Math.max(requiredHeight, profile.minHeight), 700, 2400);

  const availableContentHeight = imageHeight - OUTER_MARGIN * 2 - CARD_PADDING_Y * 2;
  const verticalSlack = Math.max(0, availableContentHeight - contentHeight);
  const topFiller = Math.round(verticalSlack * 0.35);
  const bottomFiller = Math.max(0, verticalSlack - topFiller);

  return {
    width: IMAGE_WIDTH,
    height: imageHeight,
    fonts: [
      {
        name: "Orbitron",
        data: fonts.display,
        weight: 700,
        style: "normal",
      },
      {
        name: "Rajdhani",
        data: fonts.body,
        weight: 600,
        style: "normal",
      },
    ],
    element: (
      <div
        style={{
          width: IMAGE_WIDTH,
          height: imageHeight,
          display: "flex",
          backgroundColor: colors.bg,
          padding: OUTER_MARGIN,
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            backgroundColor: colors.card,
            border: `3px solid ${colors.border}`,
            borderRadius: 22,
            padding: `${CARD_PADDING_Y}px ${CARD_PADDING_X}px`,
            color: colors.text,
          }}
        >
          {topFiller > 0 ? <div style={{ height: topFiller }} /> : null}

          <div
            style={{
              display: "flex",
              fontFamily: "Orbitron",
              fontWeight: 700,
              fontSize: profile.kickerSize,
              lineHeight: `${kickerLineHeight}px`,
              letterSpacing: "0.12em",
              color: colors.accent,
              textTransform: "uppercase",
              justifyContent: "center",
              textAlign: "center",
            }}
          >
            NEW ACHIEVEMENT!
          </div>

          <div style={{ height: 52 }} />

          <div style={{ display: "flex", flexDirection: "column" }}>
            {titleLines.map((line, index) => (
              <div
                key={`title-${index}`}
                style={{
                  display: "flex",
                  fontFamily: "Orbitron",
                  fontWeight: 700,
                  fontSize: profile.titleSize,
                  lineHeight: `${titleLineHeight}px`,
                  letterSpacing: "0.02em",
                  textTransform: "uppercase",
                  justifyContent: "center",
                  textAlign: "center",
                }}
              >
                {line}
              </div>
            ))}
          </div>

          <div style={{ height: 24 }} />

          {imageDataUri ? (
            <>
              <div
                style={{
                  width: "100%",
                  height: imageBlockHeight,
                  display: "flex",
                  border: `2px solid ${colors.border}`,
                  borderRadius: 12,
                  overflow: "hidden",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageDataUri}
                  alt={sanitizeText(payload.title)}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "flex",
                  }}
                />
              </div>
              <div style={{ height: 26 }} />
            </>
          ) : null}

          <div style={{ display: "flex", flexDirection: "column" }}>
            {bodyParagraphs.linesByParagraph.map((lines, paragraphIndex) => (
              <div
                key={`body-p-${paragraphIndex}`}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  marginTop: paragraphIndex > 0 ? bodyParagraphGap : 0,
                }}
              >
                {lines.map((line, lineIndex) => (
                  <div
                    key={`body-${paragraphIndex}-${lineIndex}`}
                    style={{
                      display: "flex",
                      fontFamily: "Rajdhani",
                      fontWeight: 600,
                      fontSize: profile.bodySize,
                      lineHeight: `${bodyLineHeight}px`,
                      color: colors.textMuted,
                      justifyContent: "center",
                      textAlign: "center",
                    }}
                  >
                    {line}
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div style={{ height: 26 }} />

          <div style={{ width: "100%", height: 2, backgroundColor: colors.rule }} />

          <div style={{ height: 20 }} />

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              textAlign: "center",
              fontFamily: "Orbitron",
              fontWeight: 700,
              fontSize: rewardLabelSize,
              lineHeight: `${rewardLabelLineHeight}px`,
              letterSpacing: "0.12em",
              color: colors.accent,
              textTransform: "uppercase",
            }}
          >
            REWARD
          </div>

          <div style={{ height: 10 }} />

          <div style={{ display: "flex", flexDirection: "column" }}>
            {rewardLines.map((line, index) => (
              <div
                key={`reward-${index}`}
                style={{
                  display: "flex",
                  fontFamily: "Rajdhani",
                  fontWeight: 700,
                  fontSize: profile.rewardSize,
                  lineHeight: `${rewardLineHeight}px`,
                  color: colors.text,
                  justifyContent: "center",
                  textAlign: "center",
                }}
              >
                {line}
              </div>
            ))}
          </div>

          {bottomFiller > 0 ? <div style={{ height: bottomFiller }} /> : null}
        </div>
      </div>
    ),
  };
}
