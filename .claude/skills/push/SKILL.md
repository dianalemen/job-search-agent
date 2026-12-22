---
name: push
description: Commit and push current changes
disable-model-invocation: true
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git add:*), Bash(git commit:*), Bash(git push:*)
---

1. Run `git status`.
2. If .env, resume.md, tracker.csv, logs/, vacancies/ or output/
   are in the list, stop and tell me. Do not commit.
3. Look at `git diff` and write a short commit message.
4. Commit and push to the current branch.
5. Show me the commit message and the branch.