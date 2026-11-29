import { NextResponse } from "next/server";

interface IdeaPlan {
  projectName: string;
  pitch: string;
  techStack: string[];
  mvpSteps: string[];
  whyItWins: string;
}

interface OpenRouterResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: { message?: string };
}

const FREE_TEXT_MODELS = [
  "nvidia/nemotron-3.5-lightning:free",
  "baidu/ernie-5.5-flash-preview:free",
  "openrouter/free",
];

function parseJsonObject(raw: string): IdeaPlan {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error("AI response did not contain JSON.");
  }

  const parsed = JSON.parse(cleaned.slice(start, end + 1)) as Partial<IdeaPlan>;
  return {
    projectName: parsed.projectName?.trim() || "Hackathon MVP Concept",
    pitch:
      parsed.pitch?.trim() ||
      "A focused prototype built directly for this hackathon theme.",
    techStack:
      Array.isArray(parsed.techStack) && parsed.techStack.length > 0
        ? parsed.techStack.map(String)
        : ["Next.js", "Tailwind CSS", "TypeScript"],
    mvpSteps:
      Array.isArray(parsed.mvpSteps) && parsed.mvpSteps.length > 0
        ? parsed.mvpSteps.map(String)
        : [
            "Hours 0-6: Build core UI and data flow",
            "Hours 6-16: Connect main API logic and edge cases",
            "Hours 16-24: Polish demo flow and prepare 2-minute pitch",
          ],
    whyItWins:
      parsed.whyItWins?.trim() ||
      "Solves a concrete problem with a live, testable demo built within 24 hours.",
  };
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "Missing OPENROUTER_API_KEY in .env.local." },
        { status: 500 }
      );
    }

    const body = (await request.json()) as {
      title?: string;
      organizer?: string;
      tags?: string[];
      skills?: string;
    };

    const title = (body.title ?? "").trim();
    if (!title) {
      return NextResponse.json(
        { error: "Hackathon title is required." },
        { status: 400 }
      );
    }

    const tags =
      Array.isArray(body.tags) && body.tags.length > 0
        ? body.tags.join(", ")
        : "General Software / Innovation";
    const skills =
      (body.skills ?? "").trim() || "Next.js, React, Tailwind CSS, AI APIs";

    const prompt = `You are a hackathon mentor. Generate ONE practical, realistic 24-hour winning project idea for this hackathon:
- Hackathon: ${title}
- Organizer: ${body.organizer || "Unknown"}
- Themes/Tags: ${tags}
- Participant Skills: ${skills}

Return ONLY valid JSON with no markdown or extra text:
{
  "projectName": "Short catchy app name",
  "pitch": "2-sentence elevator pitch explaining the problem and live demo",
  "techStack": ["Tool 1", "Tool 2", "Tool 3", "Tool 4"],
  "mvpSteps": ["Hours 0-6: ...", "Hours 6-16: ...", "Hours 16-24: ..."],
  "whyItWins": "1-sentence reason judges will remember this demo"
}`;

    let lastError =
      "Free AI models are busy right now. Try again in 15 seconds.";

    for (const model of FREE_TEXT_MODELS) {
      try {
        const res = await fetch(
          "https://openrouter.ai/api/v1/chat/completions",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
              "HTTP-Referer": "http://localhost:3000",
              "X-Title": "HackFinder",
            },
            body: JSON.stringify({
              model,
              messages: [{ role: "user", content: prompt }],
            }),
            signal: AbortSignal.timeout(15000),
          }
        );

        const data = (await res.json().catch(() => ({}))) as OpenRouterResponse;
        if (!res.ok || data.error) {
          lastError = data.error?.message || `HTTP ${res.status}`;
          continue;
        }

        const content = data.choices?.[0]?.message?.content ?? "";
        if (!content.trim()) continue;

        const idea = parseJsonObject(content);
        return NextResponse.json({ idea });
      } catch (err) {
        lastError =
          err instanceof Error ? err.message : "Model request failed";
      }
    }

    return NextResponse.json({ error: lastError }, { status: 502 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate idea.",
      },
      { status: 500 }
    );
  }
}