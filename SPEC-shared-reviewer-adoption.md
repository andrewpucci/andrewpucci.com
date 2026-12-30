# Spec: Adopt the Shared Dependabot Reviewer (R2) — V1

**Status:** Implemented — 2026-12-30. See the
[adoption record][record].

Implements [issue #316][issue]. It applies the shared [adoption contract][adoption]
to this repository and adds only what is specific to it. Where the two overlap,
the shared contract is authoritative, except for the App scope change in
[P2](#prerequisites).

## Objective

Run the reviewer from `andrewpucci/dependency-update-advisor` on this
repository's Dependabot pull requests, beside the existing one. Prove that it:

- reviews the current PR head and publishes an advisory `dependabot-review` status;
- edits only its own comment;
- fails visibly, without touching the older comment, when its config is invalid; and
- writes nothing for a stale run.

The user is the maintainer deciding whether to merge a Dependabot PR. Success
means the shared reviewer is live and proven here, the existing reviewer still
works, and one PR can undo the adoption.

This is the first consumer outside the shared reviewer's own repository. It is
therefore also the first proof that the pinned workflow and its bundled action
resolve from another repository.

## Decisions

The maintainer made decisions 1–5 on 2026-12-28. Decisions 6 and 7 are proposals
that approval of this spec would confirm.

1. **Source excerpts: off.** `sendSourceExcerptsToModel` is `false`. The existing
   reviewer sends short `src` excerpts, so this is an accepted fidelity loss:
   advice on packages the site uses directly will be less specific. The reasons
   are that most updates are development tools or Actions, and that opting in
   needs a hand-maintained list of exact files that cannot include `[slug]`
   routes. The disclosure review does not apply.
2. **License changes are flagged.** The shared default,
   `licenseChange: merge_with_followups`, applies. This changes requirement 6 of
   [SPEC-review-policy.md](SPEC-review-policy.md), which kept licenses
   informational; see [requirement 5](#requirements).
3. **Model: `mistral-large-latest`**, the model the first adopter's live trial
   passed on. The existing reviewer uses `mistral-medium-latest`. Record this as
   an intentional difference for the parity review.
4. **GitHub App: reuse the first adopter's App**, with a separate private key for
   this repository. Accepted risk: a key belongs to the App, so a leaked key
   could write issues, pull requests, and statuses in every repository the App
   is installed on. It cannot write repository contents. The ruleset accepts
   `Run Tests` from any source, so a leaked key might also be able to forge that
   required status; this has not been tested.
5. **Invalid-config trial: change the config and its test in one PR**, then
   revert both. Branch protection stays on and `main` stays green.
6. **Policy and limits: shared defaults, except the limits below.** No `policy`
   section. `limits` sets `coverage.packetChanges` to 256. Amended by the
   maintainer on 2026-12-29: the reviewer rejects a whole PR above this limit, and
   a grouped update of 18 packages changed 170 packages in the lockfile, above the
   shared default of 160. The default model-call limit covers 256 changes when each
   call carries its full 8 decision units. Larger reviews take longer and make more
   model calls.

   Amended again the same day, after measuring [PR #340][pr340], which changes 164
   packages, at reviewer revision `67819285c3351bb10e95c88af6f29b0b2411b2f2`:

   | Setting                               | Value  | Reason                                                                                                                  |
   | ------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------- |
   | `githubRequests.upstream`             | 768    | The review used 588 requests with a cap of 640. The default of 240 stops it early.                                      |
   | `githubRequests.snapshot`, `.session` | 60     | All three share one maximum. The review used 27 of these two together.                                                  |
   | `coverage.workflows`                  | 8      | The lower session share needs fewer workflow files per PR. This repository has 8; adding one means revisiting this row. |
   | `evidence.deadlineMs`                 | 300000 | Without a practical cap, research took 219 of the default 240 seconds.                                                  |
   | `analysis.maxConcurrentCalls`         | 4      | Two model calls ran out of time at the default of 2. Lower it if Mistral's rate limits refuse calls.                    |

   The measurement makes no model calls. A live review of the same PR then made 22
   calls at this concurrency. Twenty of its 21 batches were accepted, and no reply
   suggested a rate limit. The other reply cited evidence wrongly, and its retry was
   cut off after 17 seconds when the analysis time ran out, so the review ended
   incomplete.

   The caller therefore sets `job_timeout_minutes` to 30 instead of the default 21,
   approved by the maintainer on 2026-12-29. The extra time all goes to analysis. A
   retry repeats the same request, so it can still fail.

7. **Re-pins are manual.** The shared repository has no version tags, and
   [Dependabot's code][fetcher] proposes nothing for a SHA pin in that case. This
   is read from code, not documented, and it changes if the shared repository ever
   adds a version tag. If Dependabot does propose a re-pin, do not merge it as
   routine; treat it as a re-pin under [Boundaries](#boundaries).

## Current State

Inventory taken on 2026-12-28 at `main` `cb84dc0b83b623b4667f7075350d80a73608cf6c`.

| Item               | Observed                                                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dependabot         | `github-actions` at `/`, weekly, Tuesday 08:00; `npm` at `/`, weekly, Tuesday 09:00; both America/Los_Angeles. Groups and ignores stay as they are. |
| CI identity        | Workflow `CI`, file `.github/workflows/ci.yml`, job `Run Tests`                                                                                     |
| Branch rules       | Ruleset `protect-default`: PR required, `Run Tests` required and strict, signed commits, no force push or deletion, no bypass actors                |
| Actions policy     | All actions and reusable workflows allowed; SHA pinning not enforced by GitHub                                                                      |
| Existing reviewer  | `.github/workflows/dependabot-intelligent-review.yml`, after `CI`; withholds its review when CI fails                                               |
| Existing comments  | Owned by `dependabot-review-commenter[bot]`, marker `<!-- dependabot-intelligent-review -->`                                                        |
| Existing secrets   | `DEPENDABOT_REVIEW_APP_ID`, `DEPENDABOT_REVIEW_APP_PRIVATE_KEY`, `MISTRAL_API_KEY`                                                                  |
| Missing for R2     | `llm_api_key`, `review_app_client_id`, `review_app_private_key`                                                                                     |
| `main` merge state | Blocked: `npm audit` in `Run Tests` fails on a high-severity `@sveltejs/kit` advisory                                                               |

Both reviewers use the same marker but find their comment by marker **and**
author. Different Apps therefore keep them apart.

The shared reviewer accepts any completed CI conclusion, so it can review a PR
whose `Run Tests` failed. The existing one does not. That is an intentional
difference, not a defect.

## Prerequisites

None of these is implemented by this spec's PRs. All must hold before the first
adoption PR merges.

- **P1. `Run Tests` can pass on `main`.** The audit failure is separate work with
  its own decision under [ADR-0003](docs/adr/0003-security-posture.md).
- **P2. The shared contracts allow one App in more than one named repository.**
  A docs PR in the shared repository amends the [setup guide][setup], requirement
  4 of [the adoption contract][adoption], and the App-scope statements in
  [the first adopter's spec][r1]. Issue #316's "on this repository only" wording
  is corrected to match. The App must never be installed on all repositories.
- **P3. The maintainer sets up access**, after P2: adds this repository to the
  App's selected repositories, generates a key for it, and adds the three missing
  Actions secrets. Secret values never appear in chat, issues, or commits. Before
  the adoption PR merges, the maintainer also confirms in GitHub's settings that
  the App is installed only on the intended repositories, with write access to
  issues, pull requests, and commit statuses, and read access to metadata. The
  rehearsal cannot show this, because its token does not request pull-request
  write.

## Tech Stack

A GitHub Actions `workflow_run` caller, the shared reusable workflow pinned by
full commit SHA, a JSON config on the default branch, and Vitest contract tests
in the existing `server` project. No new dependency.

## Commands

Run against the exact revision being merged:

```sh
vp install
vp check
vp run check:svelte
npm run test:coverage -- --project=server
npm audit --omit=dev --audit-level=high
npx markdownlint-cli2 SPEC-shared-reviewer-adoption.md SPEC-review-policy.md CAPABILITY-MAP-dependabot-review.md docs/dependabot-intelligent-review.md
```

Focused test:

```sh
npm test -- --project server .github/actions-scripts/shared-dependabot-review
```

Trial commands. Each rerun is allowed for 30 days after the run first started:

```sh
gh run rerun <ci-run-id> --repo andrewpucci/andrewpucci.com
gh run list --workflow dependabot-review-caller.yml --repo andrewpucci/andrewpucci.com
gh api repos/andrewpucci/andrewpucci.com/commits/<sha>/statuses
gh api repos/andrewpucci/andrewpucci.com/issues/<pr>/comments
gh api graphql -F pr=<pr> -f query='query($pr: Int!) { repository(owner: "andrewpucci", name: "andrewpucci.com") { pullRequest(number: $pr) { comments(first: 100) { nodes { databaseId author { login } userContentEdits(first: 100) { nodes { editor { login } editedAt } } } } } } }'
```

## Project Structure

```text
.github/dependabot-review.json                     → new trusted config
.github/workflows/dependabot-review-caller.yml     → new caller
.github/actions-scripts/shared-dependabot-review/  → new contract tests
docs/dependabot-intelligent-review.md              → explains the second comment
SPEC-review-policy.md                              → license amendment
CAPABILITY-MAP-dependabot-review.md                → matching license note
SPEC-shared-reviewer-adoption.md                   → this spec
```

The tests sit under `.github/actions-scripts/` because the `server` project
collects tests only there and in `src/`. They have their own directory so that
retiring the existing reviewer does not delete them.

## Code Style

Keep the caller declarative and in the first adopter's shape, plus the job timeout
from [decision 6](#decisions):

```yaml
name: Dependabot review caller

on:
  workflow_run:
    workflows: [CI]
    types: [completed]

permissions:
  actions: read
  contents: read
  pull-requests: read

jobs:
  review:
    uses: andrewpucci/dependency-update-advisor/.github/workflows/dependabot-review.yml@<full-sha>
    with:
      ci_workflow: .github/workflows/ci.yml
      job_timeout_minutes: 30
    secrets:
      llm_api_key: ${{ secrets.llm_api_key }}
      review_app_client_id: ${{ secrets.review_app_client_id }}
      review_app_private_key: ${{ secrets.review_app_private_key }}
```

The config is:

```json
{
  "version": 1,
  "analysis": { "provider": "mistral", "model": "mistral-large-latest" },
  "context": { "sourceRoots": ["src"], "sendSourceExcerptsToModel": false },
  "limits": {
    "coverage": { "packetChanges": 256, "workflows": 8 },
    "githubRequests": { "upstream": 768, "snapshot": 60, "session": 60 },
    "evidence": { "deadlineMs": 300000 },
    "analysis": { "maxConcurrentCalls": 4 }
  }
}
```

## Requirements

1. **Config.** Merge the config above to `main`.
2. **Caller.** Merge the caller above. It has no checkout, artifact, cache,
   `secrets: inherit`, moving ref, or write permission.
3. **Pins.** Use two, in this order:
   - Rehearsal: `a258af8deb6d8cb6495f4d9023e3510d5aef98f8`, the last no-write
     revision the first adopter ran. Its job always fails, by design.
   - Live: `dc0a4683a06508e287bdbd0fe61200d925729032`, the first adopter's pin on
     2026-12-28. If the first adopter has moved to a newer pin by then, that one
     may be used instead; record which and why. Later pins fixed defects that the
     trials found. The caller shows the live one, and the adoption record lists them
     all with reasons.
4. **Existing reviewer.** Do not change its workflow, scripts, App, or secrets.
5. **License record.** Amend `SPEC-review-policy.md` to say that a changed license
   identifier produces `merge_with_followups` in the shared reviewer, and that the
   existing reviewer stays informational until it is retired. Update every place
   that states the old rule: requirement 6, the license-enforcement boundary, the
   informational-license test note, and the closing scope decision on license
   non-enforcement. Update the matching license note in
   `CAPABILITY-MAP-dependabot-review.md`. The existing reviewer's tests do not
   change.
6. **Reader guidance.** In `docs/dependabot-intelligent-review.md`, explain why a
   PR can show two review comments, which App posts each, that the status is
   advisory, and that the shared reviewer also reviews PRs whose CI failed.
7. **Record.** Post the adoption record on issue #316: shared and consumer
   revisions, commands and results, App name and repository scope, excerpt choice,
   rehearsal findings, every trial's head, run, status and comment, intentional
   differences, and rollback. Include no secrets, raw model payloads, or private
   links.

## Rollout

Each step gates the next. Every merge needs the maintainer's yes.

1. **Adoption PR.** Config, caller at the rehearsal pin, tests, docs, and the
   license amendment.
2. **Prepare the trial PR.** Comment `@dependabot rebase` so that its head includes
   the audit fix from P1. Rerunning an old CI run is not enough, because a rerun
   reuses the original commit. Continue only when `Run Tests` succeeds on the new
   head, because the existing reviewer otherwise posts a "withheld" notice without
   reviewing anything. If the update itself fails `Run Tests`, use another PR.
3. **Rehearsal.** Use the caller run that the new head's CI started, or rerun that
   CI. It passes when:
   - the log's `Download action repository` line names the shared repository at the
     rehearsal pin;
   - the App token step succeeds, and its log shows access to this repository only;
   - the review step prints a line starting
     `dependabot-review: no-write rehearsal recorded`; and
   - the shared App has posted no comment, and the head has no `dependabot-review`
     status.

   An `invalid-config` outcome fails the rehearsal. Rerun after `stale`. For any
   other outcome except `complete`, record the stated reason and explain why the
   live pin should not repeat it before continuing. A wrong or missing credential
   must be fixed first. This checks wiring, not analysis quality, because the
   rehearsal pin is older than fixes the live pin contains. The success trial is
   the proof that `llm_api_key` works.

   If cross-repository resolution fails, fix it in the shared repository. Do not
   copy the action here. Keep this window short, because the rehearsal pin leaves
   failed caller runs.

4. **Live PR.** Change only the pin.
5. **Success trial.** Also confirm that the log names the live pin.
6. **Stale-run trial.** Continue only when the new head shows
   `dependabot-review: success` and the shared App's comment names it. Without
   both, the next trial could not show a status change or a preserved comment.
7. **Invalid-config PR, trial, and revert PR.** Immediately before merging the
   broken config, confirm that `npm audit --omit=dev --audit-level=high` passes on
   `main` and that no other Dependabot PR has CI in progress. A new advisory could
   otherwise block the revert.
8. **Final review and record.** Rerun CI on the current head, confirm that both
   reviewers' comments and the status name it, then post the record.

Run steps 5–7 outside Tuesday mornings, when Dependabot runs.

**If a live trial fails,** stop new reviews at once with
`gh workflow disable dependabot-review-caller.yml`. Restore the last working pin
through a PR, or use [Rollback](#rollback) if there is none, and record the ref
restored. Fix a reviewer defect in the shared repository, re-pin, enable the
workflow again, and restart at step 5. If the invalid-config revert cannot merge,
keep the workflow disabled until it can.

**Trial PR:** [#326][pr326], a small npm production group. Use its head and latest
CI run at trial time, and record both: Dependabot can rebase or replace it at any
time. On 2026-12-28 its head was `7021a0dbc448d720baef7c85cd965403b11c3bb8` and its
CI run was `49597128891`, which can be rerun until 2027-01-14. If the PR has closed
or the run has expired, use another open Dependabot PR, and record the choice. Keep
the trial PR open until step 8.

The trials used [#330][pr330] instead, the open production group when they ran.

Dependabot sometimes closes a PR and opens a replacement instead of rebasing it. If
that happens during a live trial, restart at step 5 on the replacement once it
meets step 2's `Run Tests` condition, because it has no reviewed older head.

### Trial evidence

Before and after each trial, capture every `dependabot-review` status on the
relevant heads and the ID, author, update time, body hash, and edit history of both
managed comments. The same CI rerun starts both reviewers, so only the edit
history's `editor` shows which App changed a comment.

| Trial          | Action                                                                                                 | Required result                                                                                                                                                                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Success        | Rerun CI on the current head                                                                           | Status on that head goes `pending`, then `success`. The shared App has exactly one comment naming that head. Every edit to each managed comment was made by the App that owns it. The existing reviewer's comment names that head and is not the "withheld" notice. |
| Stale run      | Comment `@dependabot rebase`, wait for the new head's review to finish, then rerun CI for the old head | The run reports `event skipped (obsolete)`. Statuses on both heads and the shared App's comment are unchanged.                                                                                                                                                      |
| Invalid config | Merge `"version": 2` with a test that expects exactly that; rerun CI on the current head               | The run reports `invalid-config`. Status on that head is `failure`. The shared App's comment is unchanged in ID, update time, and body hash.                                                                                                                        |
| Revert         | Merge the revert                                                                                       | The tree of `main` equals the tree of the commit before the invalid-config merge, if nothing else merged between them. Otherwise the config and its test match that commit exactly.                                                                                 |

The existing reviewer also reacts to each CI rerun and may update its own comment.
That is expected and is not a failure of the trial. If the old head's CI fails when
rerun in the stale-run trial, the existing reviewer replaces its comment with a
"withheld" notice naming the old head. The final review in step 8 corrects that.

## Testing Strategy

Two Vitest tests in `.github/actions-scripts/shared-dependabot-review/`:

- **Caller.** Replace the pinned ref with a placeholder after asserting that it is
  40 lowercase hexadecimal characters, then compare the whole file with the
  expected text. This needs no YAML parser. The SHA is not hardcoded, because a
  literal SHA in a test already makes the open Actions PR #320 fail. Also assert
  that `ci.yml` is still named `CI`.
- **Config.** Parse the file and compare it with the exact expected object.

Show each test failing on these mutations, one at a time, and passing without them:

| Test   | Mutations it must reject                                                                                                                                                                                    |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Caller | Branch or short-SHA ref; `secrets: inherit`; an extra secret; a write permission; an expression in `ci_workflow`; a missing or changed job timeout; an added checkout, cache, or artifact job; `CI` renamed |
| Config | Missing file; excerpts on; another model; an added `policy` section; a missing, changed, or added limit; `version: 2`                                                                                       |

Mocked tests cannot prove token scope, secret resolution, or publication. Only the
rehearsal and live trials prove those. Because this is an L-sized change, a
fresh-context reviewer or the maintainer confirms the mutation results.

ADR-0014 does not select browser CI for this change, and none is needed.

## Boundaries

- **Always:** pin a full SHA; keep the token permissions minimal; leave the
  existing reviewer running; record evidence for the exact head and revision; say
  plainly when a trial did not run or did not pass.
- **Ask first:** merge any PR; re-pin outside [Rollout](#rollout); enable excerpts;
  change provider, model, policy, or limits; edit `.github/dependabot.yml`; add a
  dependency; make `dependabot-review` a required check; loosen the branch rules.
- **Never:** commit or paste secret values; use `secrets: inherit`; run PR code
  with credentials; install the App on all repositories; retire the existing
  reviewer in this work; start the next adopter before the success criteria hold.

## Rollback

Merge one PR that deletes the caller, the config, and
`.github/actions-scripts/shared-dependabot-review/`, and reverts the docs and
license amendment. Keep this spec and set its status to
`Rolled back`. This rewrites no history. No new review starts after the merge.
Existing statuses and comments remain and block nothing. The existing reviewer is
unaffected.

To stop sooner, the maintainer runs
`gh workflow disable dependabot-review-caller.yml`, lists running and queued reviews
with `gh run list --all --workflow dependabot-review-caller.yml`, and cancels each
with `gh run cancel <run-id>`. This also works if the rollback PR cannot merge.
Afterwards they can revoke this repository's key, remove the three secrets, and
remove this repository from the App.

The deleted directory also holds `lockfile.test.ts`, which checks the lockfile
whichever reviewer runs. Move it first to keep that check.

Rehearse the deletion PR's changes on a local branch and run
[the checks](#commands) before calling the rollback verified.

## Success Criteria

1. `main` holds the approved config and a live, full-SHA-pinned caller, and every
   listed mutation fails its test.
2. The rehearsal passed from this repository with no writes to the PR.
3. The success, stale-run, invalid-config, and revert results all match
   [the table](#trial-evidence).
4. The existing reviewer's workflow and scripts are unchanged, and it completed a
   review of a trial head on which the shared reviewer also ran.
5. `.github/dependabot.yml` is unchanged, and `dependabot-review` is not required.
6. The [commands](#commands) pass on the exact caller and config revision.
7. The record states which repositories the App can reach and its permissions, as
   the maintainer confirmed under P3.
8. The rollback was rehearsed locally, and the adoption record is on issue #316.

## Out of Scope (Deferred)

- **Retiring the existing reviewer:** [issue #317][retire], after the parity gate.
- **Comparing the two reviewers' advice:** the [parity review][parity] owns it.
- **Skipping non-Dependabot runs in the caller:** the shared reviewer already
  rejects them. A guard could avoid some short jobs, but it would depart from the
  caller shape already proven.
- **Source excerpts and policy overrides:** revisit if the live advice proves too
  generic.

## Open Questions

None block approval. Two assumptions are tested during rollout: that the bundled
action resolves from another repository, and that both reviewers can share the
Mistral account without hitting its rate limits.

[adoption]: https://github.com/andrewpucci/dependency-update-advisor/blob/main/docs/specs/SPEC-repo-adoption.md
[fetcher]: https://github.com/dependabot/dependabot-core/blob/main/github_actions/lib/dependabot/github_actions/package/package_details_fetcher.rb
[issue]: https://github.com/andrewpucci/andrewpucci.com/issues/316
[parity]: https://github.com/andrewpucci/dependency-update-advisor/issues/28
[pr326]: https://github.com/andrewpucci/andrewpucci.com/pull/326
[pr330]: https://github.com/andrewpucci/andrewpucci.com/pull/330
[pr340]: https://github.com/andrewpucci/andrewpucci.com/pull/340
[r1]: https://github.com/andrewpucci/dependency-update-advisor/blob/main/docs/specs/SPEC-adoption-self.md
[record]: https://github.com/andrewpucci/andrewpucci.com/issues/316#issuecomment-8234018211
[retire]: https://github.com/andrewpucci/andrewpucci.com/issues/317
[setup]: https://github.com/andrewpucci/dependency-update-advisor/blob/main/docs/adoption-setup.md
