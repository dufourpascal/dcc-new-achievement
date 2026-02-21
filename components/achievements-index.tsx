"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { AchievementCard } from "@/components/achievement-card";
import type { Achievement } from "@/lib/types";

type ApiResponse = {
  items: Achievement[];
  categories: string[];
};

export function AchievementsIndex() {
  const [items, setItems] = useState<Achievement[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");

  const searchParams = useMemo(() => {
    const params = new URLSearchParams();
    if (query.trim()) {
      params.set("q", query.trim());
    }
    if (category) {
      params.set("category", category);
    }
    if (status) {
      params.set("status", status);
    }
    return params.toString();
  }, [category, query, status]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setLoading(true);
      fetch(`/api/achievements${searchParams ? `?${searchParams}` : ""}`)
        .then(async (res) => {
          const data = (await res.json()) as ApiResponse;
          if (!res.ok) {
            throw new Error("Could not fetch achievements.");
          }
          return data;
        })
        .then((data) => {
          setItems(data.items);
          setCategories(data.categories);
          setError(null);
        })
        .catch((fetchError: unknown) => {
          setError(fetchError instanceof Error ? fetchError.message : "Unknown error");
        })
        .finally(() => setLoading(false));
    }, 180);

    return () => clearTimeout(timeout);
  }, [searchParams]);

  async function onDelete(item: Achievement) {
    const confirmed = window.confirm(`Delete \"${item.title}\"?`);
    if (!confirmed) {
      return;
    }

    const res = await fetch(`/api/achievements/${item.category}/${item.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      window.alert(data.error ?? "Could not delete achievement.");
      return;
    }

    setItems((current) => current.filter((entry) => entry.id !== item.id || entry.category !== item.category));
  }

  return (
    <div className="stack-lg">
      <section className="panel">
        <div className="row wrap between">
          <h1>Achievements</h1>
          <Link href="/achievements/new" className="button">
            New achievement
          </Link>
        </div>

        <div className="grid three-col">
          <label>
            Search
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="title, app, tone, tags, text"
            />
          </label>
          <label>
            Category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Any status</option>
              <option value="draft">draft</option>
              <option value="approved">approved</option>
            </select>
          </label>
        </div>
      </section>

      {loading ? <p className="muted">Loading achievements...</p> : null}
      {error ? <p className="error">{error}</p> : null}

      {!loading && !error && items.length === 0 ? <p className="muted">No achievements found.</p> : null}

      <div className="card-grid">
        {items.map((item) => (
          <section key={`${item.category}/${item.id}`} className="panel stack">
            <AchievementCard achievement={item} />
            <div className="row">
              <Link href={`/achievements/${item.category}/${item.id}`} className="button secondary">
                Open
              </Link>
              <button type="button" className="button danger" onClick={() => onDelete(item)}>
                Delete
              </button>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
