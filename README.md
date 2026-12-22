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

The agent prints each tool it uses while it works, then the final summary, the cost of the run, and the number of turns.

Every message from a run is also saved to `logs/run-<timestamp>.jsonl`, which helps when you need to see what the agent did.

### Agent limits

Each run has limits, so the agent can't run for a long time, cost too much, or do things it shouldn't:

| Limit | Value | What happens when it's reached |
|-------|-------|--------------------------------|
| Turns | 20 | The run stops and prints `Error: error_max_turns` |
| Time | 10 minutes | The run is cancelled |
| Model | `claude-haiku-5-5` | Chosen because it's cheaper, and reading a vacancy, comparing it with a resume, and writing a short letter doesn't need a more powerful model |
| Tools | `Read`, `Write`, `WebFetch`, `save_to_tracker` | The agent can't use other tools, such as running shell commands |
| Writing files | Only inside `output/` | Any other write is blocked, and the agent is told why. Your `resume.md`, `tracker.csv` and the code can't be overwritten |

A normal run takes far fewer than 20 turns. If you hit a limit, check the log file in `logs/` to see where the agent got stuck.

`WebFetch` can only read public pages. For vacancies behind a login (for example, LinkedIn), copy the text into a file in `vacancies/` and pass the file path instead.

You can change these values in `src/agent.ts`.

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
| `src/hooks.ts` | SDK hook that only lets the agent write inside `output/` |
| `src/hooks.test.ts` | Tests for the hook |
| `.claude/skills/push/SKILL.md` | The `/push` skill for Claude Code (see below) |

Your personal files (`.env`, `resume.md`, `tracker.csv`, `output/`, `vacancies/`, `logs/`) are gitignored and stay on your machine.

## Tests

```bash
npm test
```

Tests also run on GitHub Actions for every push and pull request.

## Claude Code skill: `/push`

If you work on this project with [Claude Code](https://claude.com/claude-code), type `/push` to commit and push your changes. Claude will:

1. Run `git status`.
2. Stop without committing if any personal files appear in the list (`.env`, `resume.md`, `tracker.csv`, `logs/`, `vacancies/`, `output/`).
3. Read the changes and write a short commit message.
4. Commit and push to the current branch.
5. Show you the commit message and the branch.

The skill only runs when you type `/push`; Claude won't start it by itself. It can only use `git status`, `git diff`, `git add`, `git commit` and `git push`.
