"use client";

import type { AchievementImagePayload } from "@/lib/types";

type Props = {
  filename: string;
  payload?: AchievementImagePayload;
  disabled?: boolean;
};

export function ExportPngButton({ filename, payload, disabled }: Props) {
  async function onExport() {
    if (!payload) {
      window.alert("Generate an achievement before exporting PNG.");
      return;
    }

    try {
      const response = await fetch("/api/achievements/image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not render PNG.");
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.download = `${filename}.png`;
      anchor.href = objectUrl;
      anchor.click();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.alert("Could not export PNG.");
    }
  }

  return (
    <button type="button" onClick={onExport} className="button secondary" disabled={disabled}>
      Export PNG
    </button>
  );
}
