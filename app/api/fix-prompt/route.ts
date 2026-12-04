import { NextResponse } from "next/server";
import { callGeminiWithFallback, hasGeminiApiKey } from "@/lib/agents";
import { FixPromptEngine, type FixPromptFinding, type FixPromptMode, type FixPromptStyle } from "@/src/engine/fixPromptEngine";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      repoName = "Project",
      mode = "zero-slop",
      style = "concise",
      findings = [],
      geminiApiKey = "",
    }: {
      repoName?: string;
      mode?: FixPromptMode;
      style?: FixPromptStyle;
      findings?: FixPromptFinding[];
      geminiApiKey?: string;
    } = body;

    const userKey = typeof geminiApiKey === "string" ? geminiApiKey.trim() : "";

    // Fallback baseline deterministic prompt
    const basePrompt = FixPromptEngine.generate({
      repoName,
      mode,
      style,
      findings,
    });

    if (findings.length === 0 || (!userKey && !hasGeminiApiKey())) {
      return NextResponse.json({
        prompt: basePrompt.replace(/[\u2014\u2013]/g, "-"),
        generatedBy: "heuristic",
      });
    }

    try {
      const promptInstruction =
        mode === "zero-slop"
          ? `You are SecondLook's senior frontend architect and human craftsmanship auditor.
Write an intelligent, highly actionable refactoring prompt for an AI coding assistant (such as Cursor, Windsurf, or Claude Code) to remove repetitive AI boilerplate, generic buzzwords, hollow click handlers, and visual slop from the project "${repoName}".
Format requested: ${style === "checklist" ? "Step-by-step checklist with checkboxes" : "Concise prioritized coding prompt"}.
Strict instructions:
1. Reference each exact file path and line number from the findings.
2. Instruct the coding agent to eliminate hollow handlers, repetitive cards, and robotically generated marketing filler.
3. Crucial preservation rule: preserve product meaning, visual aesthetic, brand identity, and real functionality intact.
4. Do NOT use any em dashes (neither unicode \\u2014 nor \\u2013) anywhere in your text. Use standard hyphens, colons, or commas.
5. Provide crisp context so the AI coding agent can execute immediately without hallucinating.`
          : `You are SecondLook's principal application security engineer.
Write an authoritative, highly actionable vulnerability remediation prompt for an AI coding assistant (such as Cursor, Windsurf, or Claude Code) to patch verified security vulnerabilities in "${repoName}".
Format requested: ${style === "checklist" ? "Step-by-step checklist with checkboxes" : "Concise prioritized coding prompt"}.
Strict instructions:
1. Reference each exact file path and line number from the findings.
2. Instruct the coding agent to apply defensive validation, safe parameterization, and proper authentication/authorization checks.
3. Keep unrelated logic intact and explain why the fix prevents exploitability.
4. Do NOT use any em dashes (neither unicode \\u2014 nor \\u2013) anywhere in your text. Use standard hyphens, colons, or commas.
5. Provide crisp context so the AI coding agent can execute safely.`;

      const findingsData = findings
        .map(
          (f, idx) =>
            `${idx + 1}. [${f.category}] ${f.filePath}:${f.startLine}${f.endLine ? `-${f.endLine}` : ""}\n   Evidence: ${f.evidenceSnippet}\n   Reason: ${f.reason}`
        )
        .join("\n\n");

      const response = await callGeminiWithFallback(
        {
          model: "gemini-3.5-flash-lite",
          contents: `Repository: ${repoName}\nMode: ${mode}\nFindings count: ${findings.length}\n\nFindings:\n${findingsData}`,
          config: {
            systemInstruction: promptInstruction,
            temperature: 0.2,
          },
        },
        userKey ? [{ slot: 1, apiKey: userKey }] : undefined,
      );

      const aiText = response.text?.trim();
      if (aiText) {
        // Strip any accidental em dashes
        const sanitized = aiText.replace(/[\u2014\u2013]/g, "-");
        return NextResponse.json({
          prompt: sanitized,
          generatedBy: "ai",
        });
      }
    } catch {
      // Graceful fallback to static prompt
    }

    return NextResponse.json({
      prompt: basePrompt.replace(/[\u2014\u2013]/g, "-"),
      generatedBy: "heuristic",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate prompt" },
      { status: 500 }
    );
  }
}
