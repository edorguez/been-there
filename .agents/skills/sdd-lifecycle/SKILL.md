---
name: sdd-lifecycle
description: >-
  Executes Spec-Driven Development (SDD) tasks for been-there strictly one task at a time
  following DEFINE -> PLAN -> BUILD -> VERIFY -> REVIEW -> SHIP, including Checkpoint PR
  formatting and automated GitHub Actions CI monitoring and fixing. Use when starting any
  task in docs/TASKS.md or opening a Checkpoint PR.
---

# SDD Lifecycle Runbook (`been-there`)

Follow this exact 6-stage lifecycle for **1 task at a time**. Never parallelize unrelated tasks.

## 1. DEFINE
- Read the target task in `docs/TASKS.md` and its requirements in `docs/SPEC.md`.
- Confirm all prerequisite tasks/checkpoints are checked off (`[x]`).
- Restate explicit acceptance criteria and edge cases before editing code.

## 2. PLAN
- List every file to create/modify and every test case needed to prove the business rules.
- Ensure no architecture invariants in `AGENTS.md` are violated.

## 3. BUILD
- Implement cleanly following scoped rules (`backend/AGENTS.md` or `apps/mobile/AGENTS.md`).
- If any Go HTTP endpoint or schema changes, regenerate `packages/api-client/` (`make openapi`).

## 4. VERIFY
- Run all relevant build, lint, typecheck, and test commands:
  - Backend: `make backend-test` and `make backend-lint`
  - Mobile & Packages: `make mobile-test` and `make mobile-lint`
- Do not proceed if any test fails, is skipped, or fails to compile.

## 5. REVIEW
- Activate the `code-reviewer` skill and inspect `git diff` critically.
- Classify issues as `Critical`, `High`, `Normal`, or `Low`.
- Fix all `Critical`, `High`, and actionable `Normal`/`Low` findings, then re-run VERIFY.

## 6. SHIP
- Update `docs/TASKS.md` marking the completed task `[x]`.
- Commit on the active phase branch (`feat/phase-<N>-<slug>`) using Conventional Commits.
- **At a Human Checkpoint (end of Phase):**
  1. Push the branch: `git push -u origin <branch>`.
  2. Open 1 Checkpoint PR using `gh pr create` with the **Concise Emoji PR Template** below.
  3. Watch CI until completion: `gh pr checks --watch`.
  4. If any CI check fails, inspect logs (`gh run view --log-failed`), fix the root cause, re-verify locally, commit & push, and re-watch CI until 100% green.
  5. **STOP and hand off to the human reviewer.** Do not start the next phase until merged/approved.

## Concise Emoji PR Template

```markdown
## 🎯 Summary
- <1-sentence high-level goal>
- <1-sentence user/system outcome>

## ✨ Key Changes
- **Backend:** <concise bullets>
- **Mobile:** <concise bullets>
- **Infra / Docs:** <concise bullets>

## 📂 Files Touched
| Area | Key Paths |
| :--- | :--- |
| Backend | `backend/...` |
| Mobile | `apps/mobile/...` |
| Infra / CI | `.github/workflows/...` |

## ✅ Verification
- [x] `make backend-test` & `make backend-lint`
- [x] `make mobile-test` & `make mobile-lint`
- [x] GitHub Actions CI green

## 👀 Human Checkpoint Notes
- <2-3 focused things for the reviewer to verify before approving>
```
