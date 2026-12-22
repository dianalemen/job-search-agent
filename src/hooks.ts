import { resolve, relative, isAbsolute } from "node:path";
import type { HookCallback } from "@anthropic-ai/claude-agent-sdk";

const OUTPUT_DIR = "output";

// True if filePath (relative to cwd, or absolute) is inside cwd/output
export function isInsideOutput(filePath: string, cwd: string): boolean {
  const outputDir = resolve(cwd, OUTPUT_DIR);
  const rel = relative(outputDir, resolve(cwd, filePath));
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}

// PreToolUse hook: blocks any Write outside the output folder
export const onlyWriteToOutput: HookCallback = async (input) => {
  if (input.hook_event_name !== "PreToolUse" || input.tool_name !== "Write") return {};

  const filePath = (input.tool_input as { file_path?: unknown }).file_path;
  if (typeof filePath === "string" && isInsideOutput(filePath, input.cwd)) return {};

  return {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: `Write is only allowed inside ${OUTPUT_DIR}/. Blocked: ${String(filePath)}`
    }
  };
};
