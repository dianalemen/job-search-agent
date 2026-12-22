import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { saveToTracker } from "./tracker.js";

// tracker.ts writes "tracker.csv" relative to cwd, so each test runs in its own temp folder
const originalCwd = process.cwd();
let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "tracker-test-"));
  process.chdir(dir);
});

afterEach(async () => {
  process.chdir(originalCwd);
  await rm(dir, { recursive: true, force: true });
});

const HEADER = "date,company,position,score,link,status";
const today = () => new Date().toISOString().slice(0, 10);
const readLines = async () =>
  (await readFile(join(dir, "tracker.csv"), "utf8")).split("\n").filter(Boolean);

const save = (args: { company: string; position: string; score: number; link: string }) =>
  saveToTracker.handler(args, {});

test("creates tracker.csv with header and one row", async () => {
  const result = await save({ company: "Acme", position: "Dev", score: 75, link: "https://x.io/1" });

  assert.equal(result.isError, undefined);
  assert.deepEqual(result.content, [{ type: "text", text: "Saved Acme to tracker.csv" }]);
  assert.deepEqual(await readLines(), [
    HEADER,
    `${today()},"Acme","Dev",75,"https://x.io/1",new`
  ]);
});

test("appends to an existing file without repeating the header", async () => {
  await save({ company: "A", position: "P1", score: 10, link: "l1" });
  await save({ company: "B", position: "P2", score: 20, link: "l2" });

  const lines = await readLines();
  assert.equal(lines.length, 3);
  assert.equal(lines.filter((l) => l === HEADER).length, 1);
  assert.equal(lines[2], `${today()},"B","P2",20,"l2",new`);
});

test("keeps existing content when the file already exists", async () => {
  await writeFile(join(dir, "tracker.csv"), `${HEADER}\nold,row\n`);
  await save({ company: "C", position: "P", score: 50, link: "l" });

  const lines = await readLines();
  assert.deepEqual(lines.slice(0, 2), [HEADER, "old,row"]);
  assert.equal(lines.length, 3);
});

test("escapes commas and double quotes in text fields", async () => {
  await save({
    company: 'Foo, "Bar" Inc',
    position: "Senior, Backend",
    score: 90,
    link: "vacancies/a,b.txt"
  });

  const row = (await readLines())[1];
  assert.equal(row, `${today()},"Foo, ""Bar"" Inc","Senior, Backend",90,"vacancies/a,b.txt",new`);
});

test("returns isError instead of throwing when the file cannot be written", async () => {
  // A folder named tracker.csv makes appendFile fail with EISDIR
  await mkdir(join(dir, "tracker.csv"));

  const result = await save({ company: "X", position: "Y", score: 1, link: "z" });

  assert.equal(result.isError, true);
  const first = result.content[0];
  assert.equal(first.type, "text");
  assert.match((first as { text: string }).text, /^Could not save to tracker: /);
});

test("input schema accepts scores 0..100 and rejects out-of-range or missing fields", () => {
  const schema = z.object(saveToTracker.inputSchema);
  const base = { company: "A", position: "B", link: "c" };

  assert.ok(schema.safeParse({ ...base, score: 0 }).success);
  assert.ok(schema.safeParse({ ...base, score: 100 }).success);
  assert.ok(!schema.safeParse({ ...base, score: -1 }).success);
  assert.ok(!schema.safeParse({ ...base, score: 101 }).success);
  assert.ok(!schema.safeParse({ ...base, score: "80" }).success);
  assert.ok(!schema.safeParse({ company: "A", position: "B", score: 50 }).success);
});

test("tool metadata matches what agent.ts expects", () => {
  assert.equal(saveToTracker.name, "save_to_tracker");
});
