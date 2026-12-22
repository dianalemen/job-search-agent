import "dotenv/config";
import { mkdirSync, appendFileSync } from "node:fs";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { trackerServer } from "./tracker.js";
import { onlyWriteToOutput } from "./hooks.js";

// Vacancy URL or path to a vacancy file
const input = process.argv[2];
if (!input) {
  console.log("Usage: npx tsx src/agent.ts <vacancy URL or file path>");
  process.exit(1);
}

// Agent instructions: role and steps
const systemPrompt = `You are a job search assistant for a software developer.
Follow these steps:
1. Get the vacancy text. If the input is a URL, use WebFetch. If it is a file path, use Read.
2. Read resume.md.
3. Compare each requirement with the resume. Mark it as: match, partial, or missing.
4. Give a fit score from 0 to 100.
5. Write a cover letter of 5-7 sentences in simple English (B1 level).
   Use only facts from resume.md. Never invent experience.
6. Save the analysis and the letter with Write to output/<company>-<YYYY-MM-DD>.md
7. Call save_to_tracker with company, position, score and link.
At the end, give a short summary in Ukrainian: score, main gaps, file name.`;

// Stop the run if it takes longer than 10 minutes
const abortController = new AbortController();
const timer = setTimeout(() => abortController.abort(), 10 * 60 * 1000);

// Every message from the run is saved as one JSON line
mkdirSync("logs", { recursive: true });
const logFile = `logs/run-${Date.now()}.jsonl`;

try {
  for await (const message of query({
    prompt: `Vacancy: ${input}`,
    options: {
      model: "claude-haiku-5-5",
      systemPrompt,
      tools: ["Read", "Write", "WebFetch"], // built-in tools available to the agent
      allowedTools: [
        "Read",
        "Write",
        "WebFetch",
        "mcp__tracker__save_to_tracker" // our custom tool: mcp__<server>__<tool>
      ],
      mcpServers: { tracker: trackerServer },
      hooks: {
        // Write may only create files in output/; if the hook itself fails, the write is blocked
        PreToolUse: [{ matcher: "Write", hooks: [onlyWriteToOutput], onFailure: "block" }]
      },
      maxTurns: 20, // guard against an endless loop
      abortController
    }
  })) {
    appendFileSync(logFile, JSON.stringify(message) + "\n");

    // Show which tools the agent calls
    if (message.type === "assistant") {
      for (const block of message.message.content) {
        if (block.type === "tool_use") console.log(`Tool: ${block.name}`);
      }
    }
    // Final answer
    if (message.type === "result") {
      if (message.subtype === "success") console.log(`\n${message.result}`);
      else console.log(`Error: ${message.subtype}`);
      console.log(`Cost: $${message.total_cost_usd.toFixed(4)}, turns: ${message.num_turns}`);
    }
  }
} finally {
  clearTimeout(timer);
}
