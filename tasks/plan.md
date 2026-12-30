# Implementation Plan: Adopt the Shared Dependabot Reviewer (R2)

**Status:** Approved for implementation — 2026-12-28. Every merge still needs the
maintainer's yes.

Source spec: [SPEC-shared-reviewer-adoption.md](../SPEC-shared-reviewer-adoption.md)

## Overview

Run the shared Dependabot reviewer beside the existing one, prove it on a real
Dependabot PR, and record the evidence on [issue #316][issue]. One PR adds the
config, caller, tests, and docs with a pin that cannot write. A second switches to
the live pin. Two more run and undo the invalid-config trial.

This file replaces the plan for the existing reviewer, at the maintainer's request.
That plan remains in git history at `35f21989610f27b2bc2cfd696119a7109c203616`. Two
of its items were still unchecked: the final PR 271 replay (Phase 7, Task 3) and a
review checkpoint in Phase 6. They are dropped here, not completed.

Tasks are tracked in this file. The maintainer chose this on 2026-12-28 instead of
the repository's usual one GitHub issue per task.

## Architecture Decisions

- **Rehearse before writing docs about results.** Cross-repository resolution is the
  largest unknown, so the no-write rehearsal comes straight after the first merge.
- **One adoption PR.** The config, caller, tests, docs, and spec land together. The
  caller without its config, or either without its test, is not a valid state.
- **Compare whole files, not fields.** The caller test compares the full text and
  the config test compares the full object. This rejects additions without a YAML
  parser or a new dependency.
- **Do not hardcode the SHA in a test.** The test checks its format; the PR diff and
  the run log show its value.
- **Keep trial evidence out of the tree.** It goes on issue #316, as the spec says.

## Who Does What

Claude prepares changes, runs checks, and collects evidence. The maintainer:

- merges every PR;
- changes the App, its key, and the secrets (Task 3); and
- approves each action that posts or starts something on GitHub: editing issue #316, commenting `@dependabot rebase`, rerunning CI for a
  trial, and posting the record. One approval can cover a whole trial if it names
  these actions.

## Dependency Graph

```text
T1 App-scope amendment (shared repo) → T3 App access and secrets ─┐
T2 Audit fix on main ─────────────────────────────────────────────┤
T4 Config ──┐                                                     │
T5 Caller ──┼→ T7 Verified adoption PR ────────────────→ Checkpoint A: merge
T6 Docs ────┘                                                     │
                                                                  ▼
T8 Rehearsal → T9 Live pin → T10 Success → T11 Stale run
                                                  ▼
                              T12 Invalid config and revert → T13 Record
```

T1, T2, and T4–T7 can proceed in parallel. Everything after Checkpoint A is
sequential.

## Task List

Sizes: S is one source file and its test, M is one module, and L crosses modules,
amends an approved spec, or changes CI.

### Phase 1: Clear the way

- [x] **Task 1: Allow one App in several named repositories (L)**
  - Done 2026-12-29 UTC: [dependency-update-advisor PR 681][pr681] merged, and
    issue #316 matches it.
  - Acceptance: In the shared repository, the setup guide, requirement 4 of
    `SPEC-repo-adoption.md`, and the App-scope statements in
    `SPEC-adoption-self.md` permit an App installed on explicitly selected consumer
    repositories. They state the shared-key risk, require a separate key per
    repository, and still forbid installing on all repositories. Issue #316's "on
    this repository only" wording matches.
  - Verify: That repository's `npm run lint`, `npm run lint:md`,
    `npm run format:check`, and `npm test -- --run`; a search for remaining
    one-repository wording finds none that conflicts.
  - Files: `docs/adoption-setup.md`, `docs/specs/SPEC-repo-adoption.md`, and
    `docs/specs/SPEC-adoption-self.md`, in the shared repository.
  - Depends on: nothing.

- [x] **Task 2: Get the audit fix onto `main` (maintainer)**
  - Done 2026-12-29 UTC: PR #327 merged as `3db47dc9125eb7c6fa4d24799ea74b96e1e25dda`.
  - Acceptance: [PR #327][pr327] or another fix is merged, and `Run Tests` passes on
    the resulting `main`. The cause of PR #327's failing, non-required
    `Performance regression` check is known before it merges.
  - Verify: `npm audit --omit=dev --audit-level=high` exits 0 on `main`, and the
    `main` CI run is green.
  - Files: none in this plan. The work belongs to PR #327.
  - Depends on: nothing.

- [x] **Task 3: Give this repository access to the App (maintainer)**
  - Done 2026-12-29 UTC: the maintainer confirmed the App's selected repositories and
    permissions, and the three secret names exist.
  - Acceptance: The App is installed only on the intended repositories, with write
    access to issues, pull requests, and commit statuses, and read access to
    metadata. This repository has its own key. `llm_api_key`,
    `review_app_client_id`, and `review_app_private_key` exist as Actions secrets.
  - Verify: The maintainer confirms scope and permissions in GitHub's settings.
    `gh secret list --repo andrewpucci/andrewpucci.com` shows the three names.
  - Files: none.
  - Depends on: Task 1.

### Phase 2: Build the adoption PR

- [x] **Task 4: Add the trusted config and its test (S)**
  - Acceptance: `.github/dependabot-review.json` equals the spec's config. The test
    rejects each config mutation the spec lists.
  - Verify: The focused test fails before the config exists, passes with it, and
    fails on each mutation in turn. Record each result.
  - Files: `.github/dependabot-review.json`,
    `.github/actions-scripts/shared-dependabot-review/config.test.ts`.
  - Depends on: nothing.

- [x] **Task 5: Add the caller and its test (M)**
  - Acceptance: The caller equals the spec's text at the rehearsal pin
    `a258af8deb6d8cb6495f4d9023e3510d5aef98f8`. The test rejects each caller mutation
    the spec lists, and accepts another full 40-character SHA.
  - Verify: As for Task 4, plus one check with the live SHA to show that a re-pin
    needs no test change.
  - Files: `.github/workflows/dependabot-review-caller.yml`,
    `.github/actions-scripts/shared-dependabot-review/caller.test.ts`.
  - Depends on: nothing.

- [x] **Task 6: Update the license record and the reader guide (L, docs only)**
  - Acceptance: Every license statement the spec names says that license changes
    produce follow-ups in the shared reviewer and stay informational in the existing
    one. The guide explains the two comments, which App posts each, the advisory
    status, and reviews of PRs with failed CI.
  - Verify: The spec's `markdownlint-cli2` command; a search for `licen` finds no
    contradiction; the existing reviewer's tests pass unchanged.
  - Files: `SPEC-review-policy.md`, `CAPABILITY-MAP-dependabot-review.md`,
    `docs/dependabot-intelligent-review.md`.
  - Depends on: nothing.

- [x] **Task 7: Verify the adoption PR and its rollback (M)**
  - Done 2026-12-29 UTC: [PR #329][pr329] merged with the config, caller, tests, and docs.
  - Acceptance: Tasks 4–6, the spec, and this plan are in one open PR based on
    current `main`. A fresh-context reviewer confirms the mutation results. The
    rollback works on a local branch: with the adoption files deleted and the docs
    reverted, all checks pass.
  - Verify: Every command in the spec's Commands section, on the PR's exact head and
    on the local rollback branch. `.github/dependabot.yml` and the existing
    reviewer's workflow and scripts have no diff.
  - Files: `SPEC-shared-reviewer-adoption.md`, `tasks/plan.md`.
  - Depends on: Tasks 4, 5, and 6; Task 2 for a green audit.

### Checkpoint A: Ready to merge

- [x] Tasks 1–7 are complete, and `Run Tests` passes on the PR.
- [x] The maintainer approves and merges the adoption PR.

### Phase 3: Go live

- [x] **Task 8: Prepare the trial PR and rehearse (M)**
  - Done 2026-12-29 UTC: the rehearsal ran on [PR #330][pr330], which replaced #326, and wrote
    nothing. Its evidence was incomplete until [PR #332][pr332] repaired the lockfile.
  - Acceptance: The trial PR has been rebased and `Run Tests` passes on its new head.
    The rehearsal meets every condition in the spec's Rollout step 3, and the shared
    App wrote nothing.
  - Verify: The caller run's log, plus the head's statuses and the PR's comments
    before and after the run.
  - Files: none.
  - Depends on: Checkpoint A.

- [x] **Task 9: Switch to the live pin (S)**
  - Done 2026-12-29 UTC: [PR #333][pr333] switched to the live pin. Later re-pins fixed defects the
    trials found; issue #316 lists each one.
  - Acceptance: One merged PR changes only the SHA in the caller, to
    `dc0a4683a06508e287bdbd0fe61200d925729032` or the first adopter's newer pin, with
    the choice recorded.
  - Verify: The focused test and `Run Tests`; the diff is one line.
  - Files: `.github/workflows/dependabot-review-caller.yml`.
  - Depends on: Task 8.

- [x] **Task 10: Prove a successful review (M)**
  - Done 2026-12-29 UTC: passed, and was repeated after each re-pin that restarted the trials.
  - Acceptance: The spec's Success row holds, including edit history for both
    comments, and the log names the live pin.
  - Verify: The spec's trial commands before and after the run.
  - Files: none.
  - Depends on: Task 9.

### Checkpoint B: Live and working

- [x] The maintainer reads the first live comment and agrees to continue. If it is
      misleading, or the trial failed, follow the spec's failed-trial steps.

### Phase 4: Prove the failure paths

- [x] **Task 11: Prove that a stale run writes nothing (M)**
  - Done 2026-12-30 UTC: passed, and was repeated on the final pin.
  - Acceptance: The spec's Stale run row holds. The new head then shows `success`
    and the shared App's comment names it.
  - Verify: The spec's trial commands on both heads, before and after.
  - Files: none.
  - Depends on: Checkpoint B.

- [x] **Task 12: Prove the invalid-config failure, then revert (M)**
  - Done 2026-12-30 UTC: [PR #348][pr348] broke the config, the review failed as expected, and
    [PR #349][pr349] restored it.
  - Acceptance: The spec's Invalid config and Revert rows hold. The revert PR is
    prepared before the broken config merges.
  - Verify: `npm audit` on `main` immediately before the merge; the trial commands;
    a comparison of the tree before the trial with the tree after the revert.
  - Files: `.github/dependabot-review.json`,
    `.github/actions-scripts/shared-dependabot-review/config.test.ts`.
  - Depends on: Task 11.

- [x] **Task 13: Leave a current review and record the adoption (S)**
  - Done 2026-12-30 UTC: the [adoption record][record] is on issue #316.
  - Acceptance: Both reviewers' comments and the status name the trial PR's current
    head. The record on issue #316 has everything in the spec's requirement 7, and
    contains no secret, raw payload, or private link.
  - Verify: Check the record against the spec's Success Criteria one by one, and
    state plainly any that do not hold. Set the spec's status to `Implemented` in a
    small PR.
  - Files: `SPEC-shared-reviewer-adoption.md`, `tasks/plan.md`.
  - Depends on: Task 12.

### Checkpoint C: Complete

- [x] All of the spec's success criteria hold. `.github/dependabot.yml` changed only
      through unrelated upgrades, #327 and #337.
- [ ] The maintainer closes issue #316. Only then may the next adopter start.

## Risks and Mitigations

| Risk                                                               | Impact | Mitigation                                                                                           |
| ------------------------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------- |
| The bundled action does not resolve from another repository.       | High   | The rehearsal finds this before anything can write. Fix it in the shared repository.                 |
| A new advisory blocks the revert and strands the broken config.    | High   | Prepare the revert first, check the audit just before merging, and disable the caller if stuck.      |
| Dependabot replaces the trial PR partway through.                  | Medium | Avoid Tuesday mornings; restart at Task 10 on the replacement. The next scheduled run is 2026-12-29. |
| The trial PR fails `Run Tests` after the SvelteKit upgrade.        | Medium | Use another open Dependabot PR and record why.                                                       |
| Both reviewers together hit Mistral's rate limits.                 | Medium | Record it as a finding and rerun once. If it repeats, stop and ask.                                  |
| The review ends `incomplete-evidence`, so its status is `failure`. | Medium | Find the cause, fix it in the shared repository, and re-pin.                                         |
| A leaked App key reaches every repository the App is installed on. | Medium | Accepted in the spec. Use a separate key, and revoke it on suspicion.                                |

## Open Questions

None block approval. Requiring GitHub Actions as the only source for `Run Tests`
would close the forged-status risk, but it is a separate branch-rule change that
needs its own yes.

[issue]: https://github.com/andrewpucci/andrewpucci.com/issues/316
[pr327]: https://github.com/andrewpucci/andrewpucci.com/pull/327
[pr329]: https://github.com/andrewpucci/andrewpucci.com/pull/329
[pr330]: https://github.com/andrewpucci/andrewpucci.com/pull/330
[pr332]: https://github.com/andrewpucci/andrewpucci.com/pull/332
[pr333]: https://github.com/andrewpucci/andrewpucci.com/pull/333
[pr348]: https://github.com/andrewpucci/andrewpucci.com/pull/348
[pr349]: https://github.com/andrewpucci/andrewpucci.com/pull/349
[pr681]: https://github.com/andrewpucci/dependency-update-advisor/pull/681
[record]: https://github.com/andrewpucci/andrewpucci.com/issues/316#issuecomment-8234018211
