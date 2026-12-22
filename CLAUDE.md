# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A CLI job-search agent built on `@anthropic-ai/claude-agent-sdk`. Given a vacancy (URL or local file), the agent compares it against `resume.md`, scores the fit, writes a cover letter, saves the result to `output/`, and appends a row to `tracker.csv`.

## Commands

```bash
npm install
npx tsx src/agent.ts <vacancy URL or file path>   # e.g. npx tsx src/agent.ts vacancies/test.txt
npm test                                          # node:test via tsx, runs src/**/*.test.ts
node --import tsx --test --test-name-pattern="escapes" src/tracker.test.ts   # single test
npx tsc --noEmit --module nodenext --target es2022 --strict --skipLibCheck src/*.ts   # type-check (no tsconfig.json yet)
```

There is no build step or linter. `ANTHROPIC_API_KEY` is loaded from `.env` via `dotenv`.

Tests call a tool's `handler` directly (e.g. `saveToTracker.handler(args, {})`) and `process.chdir` into a temp dir, since the tracker writes `tracker.csv` relative to cwd.

Run from the repo root: `resume.md`, `tracker.csv`, `output/` and `vacancies/` are all resolved relative to the current working directory.

## Architecture

- [src/agent.ts](src/agent.ts) — entry point. Runs a single `query()` loop with a system prompt that defines the whole workflow as numbered steps (fetch vacancy → read resume → match requirements → score → cover letter → write file → save to tracker → summary in Ukrainian). Behavior changes to the pipeline are mostly prompt edits here. It logs each `tool_use` block and prints the final `result` message.
- [src/tracker.ts](src/tracker.ts) — an in-process SDK MCP server (`createSdkMcpServer`) named `tracker` exposing one tool, `save_to_tracker`, which appends a CSV row (creating the header if the file is missing). Errors are returned as `isError: true` tool results so the agent can react instead of crashing.

- [src/hooks.ts](src/hooks.ts) — `onlyWriteToOutput`, a `PreToolUse` hook (matcher `Write`, `onFailure: "block"`) that denies any `Write` whose path doesn't resolve inside `<cwd>/output/`. `tracker.csv` is written by the tracker tool's own code, not by `Write`, so the hook doesn't affect it. If you allow `Edit` or other file-writing tools, extend the matcher and the hook.

Wiring rules to keep in sync when adding tools:
- Built-in tools must appear in both `tools` (what's available) and `allowedTools` (what runs without permission prompts).
- Custom MCP tools are referenced as `mcp__<server name>__<tool name>` (e.g. `mcp__tracker__save_to_tracker`) and must be added to `allowedTools`; new tools go in the `tools` array of `trackerServer` or a new server registered under `mcpServers`.
- Run limits: `maxTurns: 20` and a 10-minute `AbortController` timeout. Each SDK message is appended to `logs/run-<timestamp>.jsonl` (gitignored). If you change a limit, update the "Agent limits" table in README.md too.

## Conventions

- ESM (`"type": "module"`): local imports use the `.js` extension even for `.ts` sources (`./tracker.js`).
- Code comments are written in English; the agent's final summary is in Ukrainian, while the cover letter is in simple (B1) English and must use only facts from `resume.md`.
- Personal/generated data is gitignored: `.env`, `resume.md`, `tracker.csv`, `output/`, `vacancies/`.
- Known quirk: output filenames depend on how the model capitalizes the company name, so the same company can produce differently cased files (e.g. `Ciklum-…md` and `ciklum-…md`), and re-running the same vacancy appends a duplicate tracker row.
