import "dotenv/config";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { trackerServer } from "./tracker.js";

// Посилання або шлях до файлу з вакансією
const input = process.argv[2];
if (!input) {
  console.log("Usage: npx tsx src/agent.ts <vacancy URL or file path>");
  process.exit(1);
}

// Інструкції агенту: роль і кроки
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

for await (const message of query({
  prompt: `Vacancy: ${input}`,
  options: {
    model: "claude-haiku-5-5",
    systemPrompt,
    tools: ["Read", "Write", "WebFetch"], // вбудовані інструменти, доступні агенту
    allowedTools: [
      "Read",
      "Write",
      "WebFetch",
      "mcp__tracker__save_to_tracker" // наш інструмент: mcp__<сервер>__<інструмент>
    ],
    mcpServers: { tracker: trackerServer },
    maxTurns: 20 // захист від нескінченного циклу
  }
})) {
  // Показуємо, які інструменти викликає агент
  if (message.type === "assistant") {
    for (const block of message.message.content) {
      if (block.type === "tool_use") console.log(`Tool: ${block.name}`);
    }
  }
  // Фінальна відповідь
  if (message.type === "result") {
    if (message.subtype === "success") console.log(`\n${message.result}`);
    else console.log(`Error: ${message.subtype}`);
  }
}