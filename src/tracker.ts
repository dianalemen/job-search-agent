import { tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { appendFile, access } from "node:fs/promises";

const FILE = "tracker.csv";

// Лапки навколо тексту, щоб коми в назвах не ламали CSV
const csv = (value: string) => `"${value.replace(/"/g, '""')}"`;

export const saveToTracker = tool(
  "save_to_tracker",
  "Add one vacancy to the job tracker table (tracker.csv)",
  {
    company: z.string().describe("Company name"),
    position: z.string().describe("Job title"),
    score: z.number().min(0).max(100).describe("Fit score from 0 to 100"),
    link: z.string().describe("Vacancy URL or file path")
  },
  async (args) => {
    try {
      // Якщо файлу ще немає, створюємо його із заголовками
      try {
        await access(FILE);
      } catch {
        await appendFile(FILE, "date,company,position,score,link,status\n");
      }

      const date = new Date().toISOString().slice(0, 10);
      const row = [date, csv(args.company), csv(args.position), args.score, csv(args.link), "new"];
      await appendFile(FILE, row.join(",") + "\n");

      return { content: [{ type: "text", text: `Saved ${args.company} to ${FILE}` }] };
    } catch (error) {
      // Агент побачить цю помилку і зможе на неї зреагувати
      return {
        content: [{ type: "text", text: `Could not save to tracker: ${String(error)}` }],
        isError: true
      };
    }
  }
);

// Сервер з нашими інструментами. Назва "tracker" дає ім'я mcp__tracker__save_to_tracker
export const trackerServer = createSdkMcpServer({
  name: "tracker",
  version: "1.0.0",
  tools: [saveToTracker]
});