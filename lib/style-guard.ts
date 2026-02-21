const blockedPatterns: RegExp[] = [
  /dungeon crawler carl/i,
  /princess donut/i,
  /mordecai/i,
  /borant/i,
  /faction wars/i,
  /desperado club/i,
  /\bcarl\b/i,
  /\bkarl\b/i,
  /crawler(s)?/i,
];

const scanFields = ["title", "cardText", "rewardText", "imagePrompt", "tone", "tags"] as const;

type GeneratedPayload = {
  title: string;
  cardText: string;
  rewardText: string;
  imagePrompt: string;
  tone: string;
  tags: string[];
};

export function findBlockedReferences(payload: GeneratedPayload): string[] {
  const hits: string[] = [];

  for (const field of scanFields) {
    const value = Array.isArray(payload[field])
      ? (payload[field] as string[]).join(" ")
      : String(payload[field]);

    for (const pattern of blockedPatterns) {
      if (pattern.test(value)) {
        hits.push(`${field}: ${pattern.source}`);
      }
    }
  }

  return [...new Set(hits)];
}
