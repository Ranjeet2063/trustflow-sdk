# Spike: Mutation Testing Evaluation for `@trustflow/sdk` (Issue #797)

## Context

High line/branch coverage (e.g. Jest's 60% global floor) only proves that lines executed during tests — not that assertions actually verify the resulting behavior. Silent cache-invalidation misses, swallowed errors, and off-by-one boundary checks can still pass a 90%+ line-covered suite.

## Sampled Module Profile (`src/escrow/`)

Running the existing escrow unit suites against `src/escrow/**/*.ts` (`npx jest tests/escrow*.test.ts --coverage --collectCoverageFrom="src/escrow/**/*.ts"`):

- **Test suites:** 7 suites (`escrow-builder`, `escrow-cancel`, `escrow-client`, `escrow-create`, `escrow-release-function`, `escrow-release-milestones`, `escrow`)
- **Tests:** 91 tests passing
- **Baseline runtime:** ~18.3s
- **Target surface:** 1,031 lines / 1,098 statements / 787 branches / 159 functions across `src/escrow/`

## Research Questions

### 1. Does Stryker work well with async / RPC-mocked code, or does it produce mostly noise?

- **Signal quality is high for pure state machines, validation, and error-handling paths**, where mutants such as flipping boolean conditions (`if (amount <= 0n)` → `if (amount < 0n)`), removing `throw`, or mutating status checks (`EscrowStatus.Active`) directly expose missing assertions.
- **Noise sources exist in two predictable places:**
  1. **Logging & telemetry strings:** Mutating `logger.debug(...)` / error message literals creates *equivalent* or low-value survivors unless ignored via Stryker's `excludedMutations` (`StringLiteral`, `ObjectLiteral` in logger calls).
  2. **Async timeout / retry constants:** Mutating backoff multipliers or default timeout numbers in RPC-mocked tests can either time out (counted as killed, but slow) or survive when tests use `latencyMs: 0`.
- **Verdict:** With `StringLiteral` / logger-call exclusions and `--testRunner jest` + `@stryker-mutator/typescript-checker`, Stryker produces actionable signal on `src/escrow/`, `src/auth/`, and `src/utils/` rather than mostly noise.

### 2. What is a reasonable CI time budget?

- Even with TypeScript type-checking pruning invalid mutants and coverage analysis (`coverageAnalysis: "perTest"`), running ~800–1,200 mutants for `src/escrow/` at ~18s per full-suite equivalent (or ~1–2s per isolated test file with `perTest` analysis) takes **~8–15 minutes** on a standard 2–4 vCPU GitHub Actions runner.
- Running mutation testing across the entire `src/` tree would exceed **45–60 minutes**, which is too slow for synchronous PR feedback.

### 3. When should mutation testing run (every PR, nightly, or on-demand)?

- **Do not gate every PR** on full mutation testing due to the 10–15+ minute runtime and runner cost.
- **Recommended adoption strategy:**
  1. **Nightly scheduled GitHub Actions workflow** (e.g. `cron: "0 3 * * *"`) + **`workflow_dispatch`** for on-demand runs targeting high-criticality modules (`src/escrow/**/*.ts`, `src/auth/**/*.ts`, `src/contract/invoke.ts`) with a 20-minute `timeout-minutes` budget.
  2. **Optional PR diff-only mode** (`--since origin/main` / `stryker-incremental.json` cache) on PRs that touch `src/escrow/` or `src/contract/`, keeping PR overhead under ~3–5 minutes.
  3. **Suggested `stryker.config.mjs` baseline:**
     - `testRunner: "jest"`, `coverageAnalysis: "perTest"`
     - `checkers: ["typescript"]`
     - `mutate: ["src/escrow/**/*.ts", "!src/escrow/index.ts"]`
     - `thresholds: { high: 80, low: 65, break: null }` (report-only initially; ratchet `break` once baseline survivors are triaged)
     - `timeoutMS: 10000` (prevents hung retry/polling mutants from stalling CI)

## Recommendation

Adopt **StrykerJS (`@stryker-mutator/core`, `@stryker-mutator/jest-runner`, `@stryker-mutator/typescript-checker`)** in a **non-blocking nightly + on-demand CI workflow** scoped to `src/escrow/` and `src/auth/` first. Once the initial survivor backlog is burned down, enable incremental PR runs (`--incremental`) for security- and fund-moving modules.
