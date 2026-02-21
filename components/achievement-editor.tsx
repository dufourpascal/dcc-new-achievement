"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { AchievementCard } from "@/components/achievement-card";
import { ExportPngButton } from "@/components/export-png-button";
import type { Achievement, AchievementImagePayload, GenerationInput, LengthStyle } from "@/lib/types";

type EditorMode = "create" | "edit";

type Props = {
  mode: EditorMode;
  initial?: Achievement;
};

type SavePayload = {
  category: string;
  title: string;
  cardText: string;
  rewardText: string;
  targetApp?: string;
  tone: string;
  tags: string[];
  imagePrompt?: string;
  imagePath?: string;
  status: "draft" | "approved";
  generationInput?: GenerationInput;
  generationRaw?: string;
};

type GeneratedState = {
  title: string;
  cardText: string;
  rewardText: string;
  imagePrompt: string;
  tone: string;
  tags: string[];
  targetApp?: string;
};

function nonEmpty(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function slugForFilename(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function fromInitial(initial?: Achievement): GeneratedState | null {
  if (!initial) {
    return null;
  }

  return {
    title: initial.title,
    cardText: initial.cardText,
    rewardText: initial.rewardText,
    imagePrompt: initial.imagePrompt ?? "",
    tone: initial.tone,
    tags: initial.tags,
    targetApp: initial.targetApp,
  };
}

export function AchievementEditor({ mode, initial }: Props) {
  const router = useRouter();
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [category, setCategory] = useState(initial?.category ?? "general");
  const [imagePath, setImagePath] = useState(initial?.imagePath ?? "");
  const [status, setStatus] = useState<"draft" | "approved">(initial?.status ?? "draft");

  const [purpose, setPurpose] = useState(initial?.generationInput?.purpose ?? "");
  const [generateTargetApp, setGenerateTargetApp] = useState(
    initial?.generationInput?.targetApp ?? initial?.targetApp ?? "",
  );
  const [generateTone, setGenerateTone] = useState(initial?.generationInput?.tone ?? initial?.tone ?? "");
  const [extraNotes, setExtraNotes] = useState(initial?.generationInput?.extraNotes ?? "");
  const [followUpPrompt, setFollowUpPrompt] = useState(initial?.generationInput?.followUpPrompt ?? "");
  const [lengthStyle, setLengthStyle] = useState<LengthStyle>(initial?.generationInput?.lengthStyle ?? "medium");

  const [generationInput, setGenerationInput] = useState<GenerationInput | undefined>(initial?.generationInput);
  const [generationRaw, setGenerationRaw] = useState(initial?.generationRaw);
  const [generated, setGenerated] = useState<GeneratedState | null>(fromInitial(initial));

  const [categories, setCategories] = useState<string[]>([]);

  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/achievements")
      .then((res) => res.json())
      .then((data: { categories?: string[] }) => {
        setCategories(data.categories ?? []);
      })
      .catch(() => {
        setCategories([]);
      });
  }, []);

  const previewId = useMemo(() => `achievement-preview-${initial?.id ?? "new"}`, [initial?.id]);
  const canSave = Boolean(generated && generationRaw);
  const canApplyFollowUp = Boolean(generated && nonEmpty(followUpPrompt));
  const exportPayload: AchievementImagePayload | undefined = generated
    ? {
        title: generated.title,
        cardText: generated.cardText,
        rewardText: generated.rewardText,
        targetApp: generated.targetApp,
        tone: generated.tone,
        tags: generated.tags,
        imagePath: nonEmpty(imagePath),
        category: category || "general",
        status,
        lengthStyle: generationInput?.lengthStyle ?? lengthStyle,
      }
    : undefined;

  async function onGenerate() {
    setIsGenerating(true);
    setError(null);
    setMessage(null);

      const payload = {
        purpose: nonEmpty(purpose),
        targetApp: nonEmpty(generateTargetApp),
        tone: nonEmpty(generateTone),
        extraNotes: nonEmpty(extraNotes),
        lengthStyle,
        existingTags: generated?.tags ?? [],
      };

    try {
      const res = await fetch("/api/achievements/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Generation failed.");
      }

      const nextGenerated: GeneratedState = {
        title: data.generated.title,
        cardText: data.generated.cardText,
        rewardText: data.generated.rewardText,
        imagePrompt: data.generated.imagePrompt,
        tone: data.generated.tone,
        tags: data.generated.tags ?? [],
        targetApp: nonEmpty(generateTargetApp) ?? generated?.targetApp,
      };

      setGenerated(nextGenerated);

      const nextInput: GenerationInput = {
        purpose: nonEmpty(purpose),
        targetApp: nonEmpty(generateTargetApp),
        tone: nonEmpty(generateTone),
        extraNotes: nonEmpty(extraNotes),
        followUpPrompt: undefined,
        lengthStyle,
      };

      setGenerationInput(nextInput);
      setGenerationRaw(data.raw);
      setMessage("Generated version is ready. Review the image prompt, upload an image, then save.");
    } catch (genError) {
      const text = genError instanceof Error ? genError.message : "Could not generate achievement.";
      setError(text);
    } finally {
      setIsGenerating(false);
    }
  }

  async function onApplyFollowUp() {
    if (!generated) {
      setError("Generate an achievement first.");
      return;
    }

    const followUp = nonEmpty(followUpPrompt);
    if (!followUp) {
      setError("Enter a follow-up prompt first.");
      return;
    }

    setIsGenerating(true);
    setError(null);
    setMessage(null);

    const payload = {
      purpose: nonEmpty(purpose),
      targetApp: nonEmpty(generateTargetApp) ?? generated.targetApp,
      tone: nonEmpty(generateTone) ?? generated.tone,
      extraNotes: nonEmpty(extraNotes),
      followUpPrompt: followUp,
      lengthStyle,
      existingTags: generated.tags,
      currentAchievement: {
        title: generated.title,
        cardText: generated.cardText,
        rewardText: generated.rewardText,
        imagePrompt: generated.imagePrompt,
        tone: generated.tone,
        tags: generated.tags,
        targetApp: generated.targetApp,
      },
    };

    try {
      const res = await fetch("/api/achievements/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Follow-up generation failed.");
      }

      const nextGenerated: GeneratedState = {
        title: data.generated.title,
        cardText: data.generated.cardText,
        rewardText: data.generated.rewardText,
        imagePrompt: data.generated.imagePrompt,
        tone: data.generated.tone,
        tags: data.generated.tags ?? [],
        targetApp: nonEmpty(generateTargetApp) ?? generated.targetApp,
      };

      setGenerated(nextGenerated);

      const nextInput: GenerationInput = {
        purpose: nonEmpty(purpose),
        targetApp: nonEmpty(generateTargetApp) ?? generated.targetApp,
        tone: nonEmpty(generateTone) ?? generated.tone,
        extraNotes: nonEmpty(extraNotes),
        followUpPrompt: followUp,
        lengthStyle,
      };

      setGenerationInput(nextInput);
      setGenerationRaw(data.raw);
      setMessage("Follow-up prompt applied. Updated version is ready.");
    } catch (genError) {
      const text = genError instanceof Error ? genError.message : "Could not apply follow-up prompt.";
      setError(text);
    } finally {
      setIsGenerating(false);
    }
  }

  async function onUploadImage(file: File) {
    setIsUploadingImage(true);
    setError(null);
    setMessage(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/images/upload", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Image upload failed.");
      }

      setImagePath(data.imagePath);
      setMessage("Image uploaded and linked to this card.");
    } catch (uploadError) {
      const text = uploadError instanceof Error ? uploadError.message : "Could not upload image.";
      setError(text);
    } finally {
      setIsUploadingImage(false);
    }
  }

  async function onSave() {
    if (!generated || !generationRaw) {
      setError("Generate an achievement before saving.");
      return;
    }

    setIsSaving(true);
    setError(null);
    setMessage(null);

    const payload: SavePayload = {
      category,
      title: generated.title,
      cardText: generated.cardText,
      rewardText: generated.rewardText,
      targetApp: generated.targetApp,
      tone: generated.tone,
      tags: generated.tags,
      imagePrompt: generated.imagePrompt,
      imagePath: nonEmpty(imagePath),
      status,
      generationInput,
      generationRaw,
    };

    try {
      const url =
        mode === "create"
          ? "/api/achievements"
          : `/api/achievements/${initial?.category ?? ""}/${initial?.id ?? ""}`;
      const method = mode === "create" ? "POST" : "PUT";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Save failed.");
      }

      const item: Achievement = data.item;
      router.push(`/achievements/${item.category}/${item.id}`);
      router.refresh();
    } catch (saveError) {
      const text = saveError instanceof Error ? saveError.message : "Could not save achievement.";
      setError(text);
    } finally {
      setIsSaving(false);
    }
  }

  async function onDelete() {
    if (!initial) {
      return;
    }

    const confirmed = window.confirm("Delete this achievement?");
    if (!confirmed) {
      return;
    }

    setError(null);
    setMessage(null);

    try {
      const res = await fetch(`/api/achievements/${initial.category}/${initial.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Delete failed.");
      }

      router.push("/achievements");
      router.refresh();
    } catch (deleteError) {
      const text = deleteError instanceof Error ? deleteError.message : "Could not delete achievement.";
      setError(text);
    }
  }

  return (
    <div className="stack-lg">
      <section className="panel stack">
        <h2>Generate with Codex</h2>
        <p className="muted">Generation-only workflow. Output text is not manually editable.</p>

        <div className="grid two-col">
          <label>
            What is this achievement for? (optional)
            <input
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Example: reward users for consistent check-ins"
            />
          </label>
          <label>
            Target app (optional)
            <input
              value={generateTargetApp}
              onChange={(e) => setGenerateTargetApp(e.target.value)}
              placeholder="Example: habit-tracker"
            />
          </label>
          <label>
            Tone (optional)
            <input
              value={generateTone}
              onChange={(e) => setGenerateTone(e.target.value)}
              placeholder="Example: triumphant, snarky"
            />
          </label>
          <label>
            Style length
            <div className="segmented" role="group" aria-label="Style length">
              {(["short", "medium", "long"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`segmented-btn ${lengthStyle === value ? "active" : ""}`}
                  onClick={() => setLengthStyle(value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </label>
        </div>

        <label>
          Extra notes (optional)
          <textarea
            rows={2}
            value={extraNotes}
            onChange={(e) => setExtraNotes(e.target.value)}
            placeholder="Constraints or hints to include"
          />
        </label>

        <div className="grid two-col">
          <label>
            Category / Collection
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. productivity"
              list="category-options"
              required
            />
            <datalist id="category-options">
              {categories.map((entry) => (
                <option key={entry} value={entry} />
              ))}
            </datalist>
          </label>

          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value as "draft" | "approved")}>
              <option value="draft">draft</option>
              <option value="approved">approved</option>
            </select>
          </label>
        </div>

        {generated ? (
          <div className="stack">
            <label>
              Generated image prompt
              <textarea value={generated.imagePrompt} readOnly rows={4} className="readonly" />
            </label>

            <label>
              Follow-up prompt
              <textarea
                value={followUpPrompt}
                onChange={(e) => setFollowUpPrompt(e.target.value)}
                rows={3}
                placeholder="Refine the generated achievement. Example: Make it funnier and reduce card text length."
              />
            </label>

            <div className="row wrap">
              <button
                type="button"
                className="button"
                onClick={onApplyFollowUp}
                disabled={isGenerating || !canApplyFollowUp}
              >
                {isGenerating ? "Generating..." : "Apply follow-up prompt"}
              </button>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden-file"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    void onUploadImage(file);
                  }
                }}
              />
              <button
                type="button"
                className="button secondary"
                onClick={() => imageInputRef.current?.click()}
                disabled={isUploadingImage}
              >
                {isUploadingImage ? "Uploading image..." : "Upload image"}
              </button>
              {imagePath ? <span className="muted">Linked image: <code>{imagePath}</code></span> : null}
            </div>
          </div>
        ) : null}

        <div className="row wrap">
          <button type="button" className="button" onClick={onGenerate} disabled={isGenerating}>
            {isGenerating ? "Generating..." : "Generate Achievement"}
          </button>
          <button type="button" className="button secondary" onClick={onSave} disabled={isSaving || !canSave}>
            {isSaving ? "Saving..." : mode === "create" ? "Save generated achievement" : "Save generated update"}
          </button>
          <ExportPngButton
            filename={slugForFilename(generated?.title ?? "achievement") || `achievement-${initial?.id ?? "new"}`}
            payload={exportPayload}
            disabled={!exportPayload}
          />
          {mode === "edit" ? (
            <button type="button" className="button danger" onClick={onDelete}>
              Delete
            </button>
          ) : null}
        </div>

        {generated ? (
          <p className="muted">
            Generated: <code>{generated.title}</code> | tone: <code>{generated.tone}</code>
          </p>
        ) : (
          <p className="muted">No generated output yet. Run generation to preview and save.</p>
        )}

        {error ? <p className="error">{error}</p> : null}
        {message ? <p className="success">{message}</p> : null}
      </section>

      <section className="panel">
        <h2>Card Preview</h2>
        <AchievementCard
          id={previewId}
          achievement={{
            title: generated?.title || "No generated title yet",
            cardText: generated?.cardText || "Generate an achievement to preview it here.",
            rewardText: generated?.rewardText || "Generated reward text will appear here.",
            imagePath: nonEmpty(imagePath),
          }}
        />
      </section>
    </div>
  );
}
