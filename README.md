# Job Search Agent

[![Tests](https://github.com/dianalemen/job-search-agent/actions/workflows/test.yml/badge.svg)](https://github.com/dianalemen/job-search-agent/actions/workflows/test.yml)

A command-line agent, built on the [Claude Agent SDK](https://docs.claude.com/en/docs/agent-sdk/overview), that checks how well a job vacancy matches your resume.

Give it a vacancy link or a text file, and it:

1. Reads the vacancy and your `resume.md`.
2. Marks each requirement as **match**, **partial** or **missing**.
3. Gives a fit score from 0 to 100.
4. Writes a short cover letter in simple English, using only facts from your resume.
5. Saves the analysis and letter to `output/<company>-<date>.md`.
6. Adds a row to `tracker.csv` so you can track your applications.
7. Prints a short summary (in Ukrainian): the score, the main gaps, and the file name.

## Requirements

- Node.js 22 or newer
- An [Anthropic API key](https://console.anthropic.com/)

## Setup

```bash
git clone https://github.com/dianalemen/job-search-agent.git
cd job-search-agent
npm install
```

Create a `.env` file with your API key:

```
ANTHROPIC_API_KEY=sk-ant-...
```

Put your resume in `resume.md` in the project root.

## Usage

Run the agent from the project root with a vacancy URL or a file path:

```bash
npx tsx src/agent.ts https://example.com/jobs/123
npx tsx src/agent.ts vacancies/acme-backend.txt
```

The agent prints each tool it uses while it works, then the final summary.

### The tracker

`tracker.csv` is created on the first run with these columns:

| date | company | position | score | link | status |
|------|---------|----------|-------|------|--------|

New rows get the status `new`. You can edit the file by hand (in Excel, Google Sheets, or a text editor) to update the status as your applications move forward.

## Project structure

| Path | What it is |
|------|------------|
| `src/agent.ts` | Entry point: the agent's instructions and the tools it may use |
| `src/tracker.ts` | The `save_to_tracker` tool, served as an in-process MCP server |
| `src/tracker.test.ts` | Tests for the tracker tool |

Your personal files (`.env`, `resume.md`, `tracker.csv`, `output/`, `vacancies/`) are gitignored and stay on your machine.

## Tests

```bash
npm test
```

Tests also run on GitHub Actions for every push and pull request.
