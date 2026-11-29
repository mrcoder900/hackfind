"use client";

import { useEffect, useState, type FormEvent } from "react";

interface UserProfile {
  skills: string;
  experience: "Beginner" | "Intermediate" | "Advanced";
  goal:
    | "Portfolio & Learning"
    | "Win Cash Prizes"
    | "Hiring & Internships"
    | "Rapid 24-48h Build";
  mode: "Online Only" | "In-Person / Hybrid" | "Any";
  city: string;
  teamSize: "Solo (1)" | "Small Team (2-4)" | "Large Team (5-6)";
  freeOnly: boolean;
  maxResults: number;
}

interface MatchedHackathon {
  id: string;
  title: string;
  platform: "Unstop" | "Devpost" | "Web";
  organizer: string;
  mode: "Online" | "In-Person" | "Hybrid";
  location: string;
  deadline: string;
  prize: string;
  tags: string[];
  url: string;
  isFree: boolean;
  matchScore: number;
  whyItFits: string;
  watchOut: string;
}

interface IdeaPlan {
  projectName: string;
  pitch: string;
  techStack: string[];
  mvpSteps: string[];
  whyItWins: string;
}

const SKILL_PRESETS = [
  "AI / LLMs",
  "Next.js / React",
  "Python",
  "Web3 / Blockchain",
  "Mobile / Flutter",
  "Cybersecurity",
  "FinTech",
  "HealthTech",
];

const SAVED_KEY = "hackfinder_best_saved_v1";

export default function BestFitHackFinderPage() {
  const [profile, setProfile] = useState<UserProfile>({
    skills: "AI, Next.js, React",
    experience: "Beginner",
    goal: "Portfolio & Learning",
    mode: "Online Only",
    city: "Bengaluru",
    teamSize: "Small Team (2-4)",
    freeOnly: true,
    maxResults: 5,
  });

  const [matches, setMatches] = useState<MatchedHackathon[]>([]);
  const [scannedCount, setScannedCount] = useState(0);
  const [rankedBy, setRankedBy] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [savedIds, setSavedIds] = useState<Record<string, MatchedHackathon>>(
    {}
  );
  const [showSavedOnly, setShowSavedOnly] = useState(false);

  // AI Build Plan modal state
  const [selectedHackathon, setSelectedHackathon] =
    useState<MatchedHackathon | null>(null);
  const [ideaLoading, setIdeaLoading] = useState(false);
  const [ideaError, setIdeaError] = useState("");
  const [ideaPlan, setIdeaPlan] = useState<IdeaPlan | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      if (raw) {
        setSavedIds(JSON.parse(raw) as Record<string, MatchedHackathon>);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleSkillPreset = (preset: string) => {
    const current = profile.skills
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = current.some(
      (s) => s.toLowerCase() === preset.toLowerCase()
    );
    const next = exists
      ? current.filter((s) => s.toLowerCase() !== preset.toLowerCase())
      : [...current, preset];
    setProfile((prev) => ({ ...prev, skills: next.join(", ") }));
  };

  const findBestMatches = async (e?: FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError("");
    setShowSavedOnly(false);
    setHasSearched(true);

    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });

      const data = (await res.json()) as {
        matches?: MatchedHackathon[];
        scannedCount?: number;
        rankedBy?: string;
        error?: string;
      };

      if (!res.ok || data.error) {
        throw new Error(data.error || "Could not match hackathons.");
      }

      setMatches(data.matches ?? []);
      setScannedCount(data.scannedCount ?? 0);
      setRankedBy(data.rankedBy ?? "");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to find best matches."
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleSave = (item: MatchedHackathon) => {
    setSavedIds((prev) => {
      const next = { ...prev };
      if (next[item.id]) delete next[item.id];
      else next[item.id] = item;
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const generateIdea = async (item: MatchedHackathon) => {
    setSelectedHackathon(item);
    setIdeaPlan(null);
    setIdeaError("");
    setIdeaLoading(true);

    try {
      const res = await fetch("/api/idea", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          organizer: item.organizer,
          tags: item.tags,
          skills: profile.skills,
        }),
      });

      const data = (await res.json()) as { idea?: IdeaPlan; error?: string };
      if (!res.ok || data.error || !data.idea) {
        throw new Error(data.error || "Could not generate an idea right now.");
      }
      setIdeaPlan(data.idea);
    } catch (err) {
      setIdeaError(
        err instanceof Error ? err.message : "Failed to generate idea."
      );
    } finally {
      setIdeaLoading(false);
    }
  };

  const displayedList = showSavedOnly ? Object.values(savedIds) : matches;
  const savedCount = Object.keys(savedIds).length;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
              AI Best-Fit Matcher
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              HackFinder
            </h1>
            <p className="max-w-xl text-sm text-slate-300 sm:text-base">
              Skip endless scrolling. Set your skills and goal, and we scan live
              hackathon sites to return{" "}
              <strong className="text-white">
                only the top matches that actually suit you.
              </strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowSavedOnly((prev) => !prev)}
            className={`self-start rounded-xl border px-4 py-2 text-xs font-bold transition sm:self-auto ${
              showSavedOnly
                ? "border-amber-400 bg-amber-400/20 text-amber-200"
                : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
            }`}
          >
            ★ Saved ({savedCount})
          </button>
        </header>

        {/* User Profile Matcher Form */}
        <form
          onSubmit={findBestMatches}
          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-5"
        >
          {/* Skills Input + Quick Presets */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-300">
              1. Your Skills & Interests
            </label>
            <input
              type="text"
              value={profile.skills}
              onChange={(e) =>
                setProfile((prev) => ({ ...prev, skills: e.target.value }))
              }
              placeholder="e.g., AI, Next.js, Python, FinTech..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {SKILL_PRESETS.map((preset) => {
                const active = profile.skills
                  .toLowerCase()
                  .includes(preset.toLowerCase());
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => toggleSkillPreset(preset)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? "border-emerald-500 bg-emerald-500/20 text-emerald-200"
                        : "border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {active ? "✓ " : "+ "}
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4 Dropdown Preferences */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-400">
                Primary Goal
              </label>
              <select
                value={profile.goal}
                onChange={(e) =>
                  setProfile((prev) => ({
                    ...prev,
                    goal: e.target.value as UserProfile["goal"],
                  }))
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="Portfolio & Learning">
                  Portfolio & Learning
                </option>
                <option value="Win Cash Prizes">Win Cash Prizes</option>
                <option value="Hiring & Internships">
                  Hiring & Internships (PPO)
                </option>
                <option value="Rapid 24-48h Build">Rapid 24-48h Build</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-400">
                Experience Level
              </label>
              <select
                value={profile.experience}
                onChange={(e) =>
                  setProfile((prev) => ({
                    ...prev,
                    experience: e.target.value as UserProfile["experience"],
                  }))
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="Beginner">Beginner / Student</option>
                <option value="Intermediate">Intermediate Builder</option>
                <option value="Advanced">Advanced / Startup Ready</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-400">
                Format
              </label>
              <select
                value={profile.mode}
                onChange={(e) =>
                  setProfile((prev) => ({
                    ...prev,
                    mode: e.target.value as UserProfile["mode"],
                  }))
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="Online Only">Online Only</option>
                <option value="In-Person / Hybrid">In-Person / Hybrid</option>
                <option value="Any">Online or Offline</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-400">
                Team Size
              </label>
              <select
                value={profile.teamSize}
                onChange={(e) =>
                  setProfile((prev) => ({
                    ...prev,
                    teamSize: e.target.value as UserProfile["teamSize"],
                  }))
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="Solo (1)">Solo (1 person)</option>
                <option value="Small Team (2-4)">Small Team (2-4)</option>
                <option value="Large Team (5-6)">Large Team (5-6)</option>
              </select>
            </div>
          </div>

          {/* Bottom Row: City + Free Toggle + Max Results + Submit */}
          <div className="flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-4">
              {profile.mode !== "Online Only" && (
                <input
                  type="text"
                  value={profile.city}
                  onChange={(e) =>
                    setProfile((prev) => ({ ...prev, city: e.target.value }))
                  }
                  placeholder="Preferred city (e.g., Bengaluru)"
                  className="w-44 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              )}

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.freeOnly}
                  onChange={(e) =>
                    setProfile((prev) => ({
                      ...prev,
                      freeOnly: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-emerald-500"
                />
                Free entry only
              </label>

              <label className="inline-flex items-center gap-2 text-xs text-slate-400">
                Show top
                <select
                  value={profile.maxResults}
                  onChange={(e) =>
                    setProfile((prev) => ({
                      ...prev,
                      maxResults: Number(e.target.value),
                    }))
                  }
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-bold text-white"
                >
                  <option value={3}>3</option>
                  <option value={5}>5</option>
                  <option value={8}>8</option>
                </select>
                matches
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {loading
                ? "Scanning & Ranking Best Fits..."
                : "Find My Best Hackathons"}
            </button>
          </div>
        </form>

        {/* Error */}
        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-950/50 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {/* Match Summary Bar */}
        {hasSearched && !loading && !showSavedOnly && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <p>
              Scanned <strong className="text-white">{scannedCount}</strong>{" "}
              live listings and filtered down to your{" "}
              <strong className="text-emerald-300">
                Top {matches.length} best matches
              </strong>
              .
            </p>
            {rankedBy && <span>Ranked by: {rankedBy}</span>}
          </div>
        )}

        {/* Results */}
        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/70"
              />
            ))}
          </div>
        ) : displayedList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 px-6 py-14 text-center text-sm text-slate-400">
            {showSavedOnly
              ? "No saved hackathons yet. Star a top match to keep it here."
              : hasSearched
                ? 'No hackathons matched those exact rules. Try switching Format to "Online or Offline" or unchecking "Free entry only".'
                : 'Pick your skills and goal above, then click "Find My Best Hackathons" to see only the events worth your time.'}
          </div>
        ) : (
          <section className="space-y-4">
            {displayedList.map((item, idx) => {
              const isSaved = Boolean(savedIds[item.id]);
              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 transition hover:border-emerald-500/50"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs font-bold text-slate-300">
                          #{idx + 1} Best Fit
                        </span>
                        <span
                          className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${
                            item.platform === "Unstop"
                              ? "bg-sky-500/20 text-sky-300"
                              : item.platform === "Devpost"
                                ? "bg-purple-500/20 text-purple-300"
                                : "bg-emerald-500/20 text-emerald-300"
                          }`}
                        >
                          {item.platform}
                        </span>
                        <span className="rounded-md bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                          {item.mode} · {item.location}
                        </span>
                        {item.isFree && (
                          <span className="rounded-md bg-teal-500/15 px-2 py-0.5 text-xs font-semibold text-teal-300">
                            Free Entry
                          </span>
                        )}
                      </div>

                      <div>
                        <h2 className="text-xl font-bold text-white">
                          {item.title}
                        </h2>
                        <p className="text-xs text-slate-400">
                          Hosted by {item.organizer} · Prize:{" "}
                          <span className="text-slate-200">{item.prize}</span> ·
                          Deadline:{" "}
                          <span className="text-emerald-300 font-semibold">
                            {item.deadline}
                          </span>
                        </p>
                      </div>

                      {/* Personalized AI Fit Explanation */}
                      <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-sm text-emerald-100">
                        <strong className="text-emerald-300">
                          Why it suits you:
                        </strong>{" "}
                        {item.whyItFits}
                      </div>

                      <p className="text-xs text-amber-200/90">
                        <strong>Heads up:</strong> {item.watchOut}
                      </p>
                    </div>

                    {/* Match Score Badge + Actions */}
                    <div className="flex flex-row items-center justify-between gap-3 sm:w-44 sm:flex-col sm:items-stretch">
                      <div className="rounded-xl border border-emerald-500/40 bg-slate-950 px-4 py-2 text-center">
                        <div className="text-2xl font-extrabold text-emerald-400">
                          {item.matchScore}%
                        </div>
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          Match Score
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col gap-2">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-xl bg-emerald-600 px-3 py-2 text-center text-xs font-bold text-white transition hover:bg-emerald-500"
                        >
                          Open & Register ↗
                        </a>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => generateIdea(item)}
                            className="flex-1 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-2 text-xs font-semibold text-indigo-300 transition hover:bg-indigo-500/20"
                          >
                            AI Build Plan
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSave(item)}
                            aria-label="Bookmark hackathon"
                            className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                              isSaved
                                ? "border-amber-400 bg-amber-400/20 text-amber-300"
                                : "border-slate-700 bg-slate-800 text-slate-400 hover:text-white"
                            }`}
                          >
                            {isSaved ? "★" : "☆"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>

      {/* AI Build Plan Modal */}
      {selectedHackathon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-400">
                  24-Hour Winning Build Plan
                </p>
                <h3 className="text-lg font-bold text-white">
                  {selectedHackathon.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHackathon(null)}
                className="rounded-lg bg-slate-800 px-2.5 py-1 text-sm text-slate-300 hover:bg-slate-700"
              >
                ✕
              </button>
            </div>

            {ideaLoading && (
              <p className="py-6 text-center text-sm text-slate-300">
                Designing a custom project idea for your skillset (
                {profile.skills})...
              </p>
            )}

            {ideaError && (
              <p className="rounded-xl border border-red-500/40 bg-red-950/50 p-3 text-xs text-red-200">
                {ideaError}
              </p>
            )}

            {ideaPlan && (
              <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm">
                <h4 className="text-base font-bold text-indigo-300">
                  {ideaPlan.projectName}
                </h4>
                <p className="text-slate-200">{ideaPlan.pitch}</p>

                <div>
                  <p className="text-xs font-bold uppercase text-slate-400">
                    Recommended Stack
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {ideaPlan.techStack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-emerald-300"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase text-slate-400">
                    Step-by-Step Build Plan
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-300">
                    {ideaPlan.mvpSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>

                <p className="rounded-lg bg-indigo-500/10 p-2.5 text-xs text-indigo-200">
                  <strong>Judge hook:</strong> {ideaPlan.whyItWins}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}