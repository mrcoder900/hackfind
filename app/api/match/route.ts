import { NextResponse } from "next/server";

export interface UserProfile {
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

export interface MatchedHackathon {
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

interface RawHackathon {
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
  summary: string;
}

interface UnstopOpportunity {
  id?: number | string;
  title?: string;
  seo_url?: string;
  region?: string;
  regn_close_date?: string;
  end_date?: string;
  regnRequirements?: {
    end_regn_dt?: string;
    remain_days?: string;
  };
  organisation?: { name?: string };
  filters?: Array<{ name?: string }>;
  prizes?: Array<{ cash?: number | string; others?: string }>;
  payment?: string;
  city?: string;
  country?: string;
}

interface DevpostHackathon {
  id?: number | string;
  title?: string;
  url?: string;
  organization_name?: string;
  displayed_location?: { location?: string };
  submission_period_dates?: string;
  time_left_to_submission?: string;
  prize_amount?: string;
  themes?: Array<{ name?: string }>;
}

interface TavilyResult {
  title?: string;
  url?: string;
  content?: string;
}

interface AiScoreEntry {
  id?: string;
  matchScore?: number;
  whyItFits?: string;
  watchOut?: string;
}

const REQUEST_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "application/json, text/plain, */*",
};

const FREE_TEXT_MODELS = [
  "nvidia/nemotron-3.5-lightning:free",
  "baidu/ernie-5.5-flash-preview:free",
  "openrouter/free",
];

function stripHtml(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return "Check website";
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getDomainLabel(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host.includes("devfolio")) return "Devfolio";
    if (host.includes("hack2skill")) return "Hack2skill";
    if (host.includes("hackerearth")) return "HackerEarth";
    if (host.includes("mlh.io")) return "MLH";
    if (host.includes("lu.ma")) return "Luma";
    return host;
  } catch {
    return "Web";
  }
}

function toMatched(
  item: RawHackathon,
  matchScore: number,
  whyItFits: string,
  watchOut: string
): MatchedHackathon {
  return {
    id: item.id,
    title: item.title,
    platform: item.platform,
    organizer: item.organizer,
    mode: item.mode,
    location: item.location,
    deadline: item.deadline,
    prize: item.prize,
    tags: item.tags,
    url: item.url,
    isFree: item.isFree,
    matchScore,
    whyItFits,
    watchOut,
  };
}

async function fetchUnstop(searchTerm: string): Promise<RawHackathon[]> {
  const params = new URLSearchParams({
    opportunity: "hackathons",
    oppstatus: "open",
    per_page: "25",
    page: "1",
  });
  if (searchTerm) params.set("searchTerm", searchTerm);

  const res = await fetch(
    `https://unstop.com/api/public/opportunity/search-result?${params.toString()}`,
    { headers: REQUEST_HEADERS, signal: AbortSignal.timeout(9000) }
  );
  if (!res.ok) throw new Error(`Unstop HTTP ${res.status}`);

  const json = (await res.json()) as { data?: { data?: UnstopOpportunity[] } };
  const items = json.data?.data ?? [];

  return items
    .filter((item) => Boolean(item.title))
    .map((item) => {
      const rawUrl = item.seo_url ?? "";
      const fullUrl = rawUrl.startsWith("http")
        ? rawUrl
        : rawUrl.startsWith("/")
          ? `https://unstop.com${rawUrl}`
          : `https://unstop.com/${rawUrl}`;

      const region = (item.region ?? "").toLowerCase();
      const mode: RawHackathon["mode"] = region.includes("offline")
        ? "In-Person"
        : region.includes("hybrid")
          ? "Hybrid"
          : "Online";

      const cashTotal = (item.prizes ?? []).reduce((sum, p) => {
        const val = Number(p.cash);
        return Number.isFinite(val) ? sum + val : sum;
      }, 0);

      const prizeOthers = (item.prizes ?? [])
        .map((p) => p.others?.trim())
        .filter(Boolean)
        .join(", ");

      const prize =
        cashTotal > 0
          ? `₹${cashTotal.toLocaleString("en-IN")}${prizeOthers ? ` + ${prizeOthers}` : ""}`
          : prizeOthers || "Prizes / Certificates";

      const tags = (item.filters ?? [])
        .map((f) => f.name?.trim() ?? "")
        .filter((name) => name.length > 0 && name.length < 30)
        .slice(0, 5);

      const location =
        mode === "Online"
          ? "Online"
          : [item.city, item.country].filter(Boolean).join(", ") || "India";

      return {
        id: `unstop-${item.id ?? item.title}`,
        title: item.title!.trim(),
        platform: "Unstop" as const,
        organizer: item.organisation?.name?.trim() || "Unstop Organizer",
        mode,
        location,
        deadline:
          item.regnRequirements?.remain_days ||
          formatDate(
            item.regnRequirements?.end_regn_dt ||
              item.regn_close_date ||
              item.end_date
          ),
        prize,
        tags,
        url: fullUrl,
        isFree: (item.payment ?? "unpaid").toLowerCase() !== "paid",
        summary: `${item.title} by ${item.organisation?.name ?? "Unstop"}. Tags: ${tags.join(", ")}. Prize: ${prize}. Location: ${location}.`,
      };
    });
}

async function fetchDevpost(searchTerm: string): Promise<RawHackathon[]> {
  const params = new URLSearchParams();
  params.append("status[]", "open");
  params.append("status[]", "upcoming");
  params.append("order_by", "deadline");
  params.append("page", "1");
  if (searchTerm) params.append("search", searchTerm);

  const res = await fetch(
    `https://devpost.com/api/hackathons?${params.toString()}`,
    { headers: REQUEST_HEADERS, signal: AbortSignal.timeout(9000) }
  );
  if (!res.ok) throw new Error(`Devpost HTTP ${res.status}`);

  const json = (await res.json()) as { hackathons?: DevpostHackathon[] };
  const items = json.hackathons ?? [];

  return items
    .filter((item) => Boolean(item.title && item.url))
    .map((item) => {
      const loc = item.displayed_location?.location?.trim() || "Online";
      const isOnline = loc.toLowerCase().includes("online");
      const tags = (item.themes ?? [])
        .map((t) => t.name?.trim() ?? "")
        .filter(Boolean)
        .slice(0, 5);
      const prize = item.prize_amount
        ? stripHtml(item.prize_amount)
        : "Check prizes";

      return {
        id: `devpost-${item.id ?? item.title}`,
        title: item.title!.trim(),
        platform: "Devpost" as const,
        organizer: item.organization_name?.trim() || "Devpost Host",
        mode: isOnline ? ("Online" as const) : ("In-Person" as const),
        location: loc,
        deadline:
          item.time_left_to_submission?.trim() ||
          item.submission_period_dates?.trim() ||
          "Open now",
        prize,
        tags,
        url: item.url!,
        isFree: true,
        summary: `${item.title} hosted by ${item.organization_name ?? "Devpost"}. Themes: ${tags.join(", ")}. Prize: ${prize}. Location: ${loc}.`,
      };
    });
}

async function fetchTavily(profile: UserProfile): Promise<RawHackathon[]> {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) return [];

  const modeWord =
    profile.mode === "Online Only"
      ? "online"
      : profile.city
        ? profile.city
        : "India";
  const topSkill = profile.skills.split(",")[0]?.trim() || "AI software";
  const searchQuery = `${topSkill} hackathon ${modeWord} registration open 2026 2027`;

  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query: searchQuery,
      search_depth: "basic",
      max_results: 10,
      include_domains: [
        "devfolio.co",
        "hack2skill.com",
        "hackerearth.com",
        "mlh.io",
        "lu.ma",
      ],
    }),
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error(`Tavily HTTP ${res.status}`);

  const json = (await res.json()) as { results?: TavilyResult[] };
  return (json.results ?? [])
    .filter((r) => Boolean(r.title && r.url))
    .map((r, index) => {
      const text = `${r.title ?? ""} ${r.content ?? ""}`.toLowerCase();
      const isOffline =
        text.includes("in-person") ||
        text.includes("offline") ||
        text.includes("campus");
      const domain = getDomainLabel(r.url!);

      return {
        id: `web-${index}-${r.url}`,
        title: r.title!.trim(),
        platform: "Web" as const,
        organizer: domain,
        mode: isOffline ? ("In-Person" as const) : ("Online" as const),
        location: isOffline ? "Check event page" : "Online",
        deadline: "Check event page",
        prize: "See event page",
        tags: [domain],
        url: r.url!,
        isFree: !text.includes("registration fee"),
        summary: `${r.title}. ${(r.content ?? "").slice(0, 180)}`,
      };
    });
}

function hardFilterCandidates(
  all: RawHackathon[],
  profile: UserProfile
): RawHackathon[] {
  const seenUrls = new Set<string>();

  return all.filter((item) => {
    if (seenUrls.has(item.url)) return false;
    seenUrls.add(item.url);

    if (profile.freeOnly && !item.isFree) return false;
    if (profile.mode === "Online Only" && item.mode !== "Online") return false;
    if (profile.mode === "In-Person / Hybrid" && item.mode === "Online") {
      return false;
    }

    const lowerTitle = item.title.toLowerCase();
    if (
      lowerTitle.includes("stock exchange") ||
      lowerTitle.includes("business quiz") ||
      lowerTitle.includes("case study")
    ) {
      return false;
    }

    return true;
  });
}

function deterministicScore(
  candidates: RawHackathon[],
  profile: UserProfile
): MatchedHackathon[] {
  const skillTokens = profile.skills
    .toLowerCase()
    .split(/[,/]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
  const cityToken = profile.city.trim().toLowerCase();

  const scored = candidates.map((item) => {
    const text =
      `${item.title} ${item.organizer} ${item.tags.join(" ")} ${item.prize} ${item.location} ${item.summary}`.toLowerCase();

    let score = 58;
    const matchedSkills: string[] = [];

    for (const token of skillTokens) {
      if (text.includes(token)) {
        score += 10;
        matchedSkills.push(token);
      }
    }

    if (
      profile.goal === "Win Cash Prizes" &&
      /₹|\$|prize|cash|lakh|\bk\b/.test(text)
    ) {
      score += 12;
    }
    if (
      profile.goal === "Hiring & Internships" &&
      /(ppo|placement|interview|hiring|intern|job)/.test(text)
    ) {
      score += 18;
    }
    if (
      profile.goal === "Portfolio & Learning" &&
      /(student|beginner|open innovation|ai|build|web)/.test(text)
    ) {
      score += 10;
    }
    if (cityToken && text.includes(cityToken)) {
      score += 15;
    }
    if (item.isFree) score += 5;

    const clamped = Math.min(97, Math.max(45, score));

    const whyParts: string[] = [];
    if (matchedSkills.length > 0) {
      whyParts.push(
        `Matches your skills (${matchedSkills.slice(0, 3).join(", ")})`
      );
    }
    if (profile.mode === "Online Only" && item.mode === "Online") {
      whyParts.push("100% online friendly");
    }
    if (item.isFree) {
      whyParts.push("free entry");
    }

    const whyItFits =
      whyParts.length > 0
        ? `${whyParts.join(", ")} and aligns with your "${profile.goal}" goal.`
        : `Strong ${item.platform} match for your ${profile.experience.toLowerCase()} level and "${profile.goal}" goal.`;

    const watchOut =
      item.deadline === "Check event page"
        ? "Verify exact submission deadline and team-size rules on the event page."
        : `Deadline: ${item.deadline} — confirm team size (${profile.teamSize}) before registering.`;

    return toMatched(item, clamped, whyItFits, watchOut);
  });

  return scored
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, profile.maxResults);
}

async function aiRerankCandidates(
  candidates: RawHackathon[],
  profile: UserProfile
): Promise<{ matches: MatchedHackathon[]; modelUsed: string } | null> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey || candidates.length === 0) return null;

  const shortlist = deterministicScore(candidates, {
    ...profile,
    maxResults: 20,
  });

  const compactList = shortlist.map((h) => ({
    id: h.id,
    title: h.title,
    platform: h.platform,
    mode: h.mode,
    location: h.location,
    deadline: h.deadline,
    prize: h.prize,
    tags: h.tags,
    isFree: h.isFree,
  }));

  const prompt = `You are a strict, honest hackathon advisor. Pick ONLY the top ${profile.maxResults} BEST-SUITED hackathons for this person from the candidate list below.

USER PROFILE:
- Skills / Interests: ${profile.skills || "General software & AI"}
- Experience Level: ${profile.experience}
- Primary Goal: ${profile.goal}
- Preferred Mode: ${profile.mode}${profile.city ? ` (Preferred City/Region: ${profile.city})` : ""}
- Team Size: ${profile.teamSize}
- Free Entry Only: ${profile.freeOnly ? "Yes" : "No"}

CANDIDATE HACKATHONS:
${JSON.stringify(compactList)}

RULES:
1. Return ONLY the top ${Math.min(profile.maxResults, compactList.length)} best matches, sorted highest matchScore first.
2. Only use "id" values that exist in CANDIDATE HACKATHONS.
3. Give realistic scores (e.g., 72–96). Do NOT give every hackathon 95+.
4. Keep "whyItFits" to 1 sharp, personalized sentence tying their exact skills/goal to that hackathon.
5. Keep "watchOut" to 1 brief practical note (team size, deadline, or eligibility).

Return ONLY valid JSON with no markdown fences:
{
  "matches": [
    {
      "id": "exact-id-from-list",
      "matchScore": 91,
      "whyItFits": "Directly rewards your Next.js + AI skills with an online format and strong prize pool.",
      "watchOut": "Check if solo entries are allowed or grab 1 teammate before the deadline."
    }
  ]
}`;

  const byId = new Map(candidates.map((c) => [c.id, c]));

  for (const model of FREE_TEXT_MODELS) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "http://localhost:3000",
          "X-Title": "HackFinder Matcher",
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: prompt }],
        }),
        signal: AbortSignal.timeout(15000),
      });

      const data = (await res.json().catch(() => ({}))) as {
        model?: string;
        choices?: Array<{ message?: { content?: string } }>;
        error?: { message?: string };
      };

      if (!res.ok || data.error) continue;
      const content = data.choices?.[0]?.message?.content ?? "";
      const cleaned = content
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .replace(/```json\s*/gi, "")
        .replace(/```\s*/g, "")
        .trim();

      const start = cleaned.indexOf("{");
      const end = cleaned.lastIndexOf("}");
      if (start === -1 || end <= start) continue;

      const parsed = JSON.parse(cleaned.slice(start, end + 1)) as {
        matches?: AiScoreEntry[];
      };
      if (!Array.isArray(parsed.matches) || parsed.matches.length === 0) {
        continue;
      }

      const hydrated: MatchedHackathon[] = [];
      for (const entry of parsed.matches) {
        if (!entry.id) continue;
        const original = byId.get(entry.id);
        if (!original) continue;
        hydrated.push(
          toMatched(
            original,
            Math.min(
              99,
              Math.max(40, Math.round(Number(entry.matchScore) || 80))
            ),
            entry.whyItFits?.trim() ||
              `Strong fit for your ${profile.skills} skillset.`,
            entry.watchOut?.trim() ||
              "Verify eligibility and team rules on the official registration page."
          )
        );
      }

      if (hydrated.length > 0) {
        return {
          matches: hydrated
            .sort((a, b) => b.matchScore - a.matchScore)
            .slice(0, profile.maxResults),
          modelUsed: data.model || model,
        };
      }
    } catch {
      // Try next fallback model
    }
  }

  return null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<UserProfile>;

    const profile: UserProfile = {
      skills: (body.skills ?? "").trim() || "AI, Next.js, Web Development",
      experience: body.experience ?? "Beginner",
      goal: body.goal ?? "Portfolio & Learning",
      mode: body.mode ?? "Online Only",
      city: (body.city ?? "").trim(),
      teamSize: body.teamSize ?? "Small Team (2-4)",
      freeOnly: body.freeOnly !== false,
      maxResults: Math.min(10, Math.max(3, Number(body.maxResults) || 5)),
    };

    const primarySkill = profile.skills.split(",")[0]?.trim() || "";

    const [
      unstopGeneral,
      unstopSkill,
      devpostGeneral,
      devpostSkill,
      tavilyRes,
    ] = await Promise.allSettled([
      fetchUnstop(""),
      primarySkill ? fetchUnstop(primarySkill) : Promise.resolve([]),
      fetchDevpost(""),
      primarySkill ? fetchDevpost(primarySkill) : Promise.resolve([]),
      fetchTavily(profile),
    ]);

    const pool: RawHackathon[] = [
      ...(unstopSkill.status === "fulfilled" ? unstopSkill.value : []),
      ...(devpostSkill.status === "fulfilled" ? devpostSkill.value : []),
      ...(tavilyRes.status === "fulfilled" ? tavilyRes.value : []),
      ...(unstopGeneral.status === "fulfilled" ? unstopGeneral.value : []),
      ...(devpostGeneral.status === "fulfilled" ? devpostGeneral.value : []),
    ];

    const filtered = hardFilterCandidates(pool, profile);

    if (filtered.length === 0) {
      return NextResponse.json({
        matches: [],
        scannedCount: pool.length,
        rankedBy: "none",
      });
    }

    const aiResult = await aiRerankCandidates(filtered, profile);
    if (aiResult) {
      return NextResponse.json({
        matches: aiResult.matches,
        scannedCount: pool.length,
        filteredCount: filtered.length,
        rankedBy: `AI (${aiResult.modelUsed})`,
      });
    }

    const fallbackMatches = deterministicScore(filtered, profile);
    return NextResponse.json({
      matches: fallbackMatches,
      scannedCount: pool.length,
      filteredCount: filtered.length,
      rankedBy: "Smart Rule Engine (AI busy fallback)",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to find best matches.",
      },
      { status: 500 }
    );
  }
}