
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { FIELDS } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    if (user.role !== "CLIENT") {
      return NextResponse.json(
        { error: "Only clients can use the task assistant." },
        { status: 403 }
      );
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "The AI assistant is not configured yet." },
        { status: 503 }
      );
    }

    const body = await req.json();

    const title = String(body.title ?? "").trim().slice(0, 200);
    const description = String(body.description ?? "").trim().slice(0, 4000);
    const acceptance = String(body.acceptance ?? "").trim().slice(0, 2000);
    const category = String(body.category ?? "");

    if (!description) {
      return NextResponse.json(
        { error: "Please describe the task first." },
        { status: 400 }
      );
    }

    const catalogue = FIELDS.map((field) => ({
      key: field.key,
      name: field.name,
      skills: field.skills,
      tasks: field.tasks.map((task) => ({
        key: task.key,
        name: task.name,
      })),
    }));

    const prompt = `
You are Deskhand's task-writing assistant.
Improve the client's task brief using the information supplied.

Only select category keys, task keys and skills that appear in the catalogue.
Do not invent catalogue options. Keep the client's original meaning.
Do not invent prices, deadlines, qualifications or facts.
If information is missing, make a reasonable draft without pretending it was supplied.

Return ONLY valid JSON with these fields:
{
  "title": "Improved task title",
  "category": "catalogue category key",
  "taskType": "catalogue task key",
  "skills": ["catalogue skill"],
  "description": "Improved task description",
  "acceptance": "Clear completion criteria",
  "explanation": "Brief explanation of the improvements"
}

CATALOGUE:
${JSON.stringify(catalogue)}

CURRENT TASK:
${JSON.stringify({ title, category, description, acceptance })}
`;

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-5-5",
        max_tokens: 1200,
        messages: [{ role: "user", content: prompt }],
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      console.error("Anthropic API error:", response.status);
      return NextResponse.json(
        { error: "The AI assistant could not process this request. Please try again." },
        { status: 502 }
      );
    }

    const result = await response.json();
    const text = result.content?.find(
      (item: { type: string }) => item.type === "text"
    )?.text;

    if (!text) {
      return NextResponse.json(
        { error: "The AI returned an empty response. Please try again." },
        { status: 502 }
      );
    }

    const cleaned = text.replace(/^```json\s*/i, "").replace(/\s*```$/, "");
    const suggestion = JSON.parse(cleaned);

    const validField = FIELDS.find(
      (field) => field.key === suggestion.category
    );

    const validTask = validField?.tasks.find(
      (task) => task.key === suggestion.taskType
    );

    if (!validField || !validTask) {
      return NextResponse.json(
        { error: "The AI returned an invalid category or task type." },
        { status: 502 }
      );
    }

    const validSkills = suggestion.skills.filter(
      (skill: unknown) =>
        typeof skill === "string" && validField.skills.includes(skill)
    );

    return NextResponse.json({
      suggestion: {
        title: String(suggestion.title ?? title).slice(0, 200),
        category: validField.key,
        taskType: validTask.key,
        skills: [...new Set(validSkills)],
        description: String(suggestion.description ?? description).slice(0, 4000),
        acceptance: String(suggestion.acceptance ?? acceptance).slice(0, 2000),
        explanation: String(suggestion.explanation ?? "").slice(0, 500),
      },
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Please check the task details and try again." },
        { status: 400 }
      );
    }

    console.error("Task assistant error:", error);

    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
