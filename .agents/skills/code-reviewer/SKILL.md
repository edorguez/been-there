---
name: code-reviewer
description: >-
  Performs an independent QA and security code review gate before committing or opening
  a Checkpoint PR, grading findings by severity (Critical, High, Normal, Low). Use during
  the REVIEW stage of every SDD task.
---

# Independent Code Review Gate (`been-there`)

Inspect the current diff (`git status` and `git diff`) with a critical reviewer mindset before moving to SHIP.

## Review Dimensions
1. **Correctness & Business Rules:** Does the code fulfill every acceptance criterion in `docs/TASKS.md` and `docs/SPEC.md`? Are edge cases (denied GPS, empty lists, invalid prices, missing photos) handled?
2. **Security & Isolation:** Are Clerk JWT checks and `user_id` ownership filters strictly enforced? Any leaked secrets, unsafe SQL, or unvalidated inputs?
3. **Architecture & Cleanliness:**
   - Go: Modular monolith boundaries respected? Zero ORM? Context propagated? Errors wrapped cleanly?
   - Mobile: Unistyles `*.styles.ts` used? Zero hardcoded brand hex colors? Zero hardcoded UI strings (both `en-US` & `es-419` present)?
4. **Tests & Reliability:** Do unit/integration tests assert real behavior (not mocks of mocks)? Are race conditions (`-race`) checked?
5. **Cost & Policy Guardrails:** Are external paid APIs cached/bounded? Are Apple Sign-In, ATT, and Maps/Ad attribution policies respected?

## Severity Grading & Action Policy
- **Critical** (Security bug, data leak, broken build, missing auth): **MUST fix immediately.**
- **High** (Logic bug, violated architecture invariant, missing core test): **MUST fix immediately.**
- **Normal** (Maintainability issue, missing edge-case check, naming inconsistency): **Fix before commit.**
- **Low** (Minor polish, tiny readability improvement): **Fix if trivial and safe; otherwise note briefly.**

Re-run full verification commands after applying review fixes.
