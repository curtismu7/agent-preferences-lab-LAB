# Agent Preferences final-UI conversion

**Status:** draft  **Owner:** curtismu7  **Tier:** 2

## Goal
Bring Agent Preferences Lab to the approved final UI standard while preserving its mock preference gate, Protect evaluation, HITL receipts, diagrams, and honest simulation disclosures.

## Acceptance criteria
1. Vendor current shared files byte-for-byte from canonical AI-DEMO-Standalone `main` `da1b968c1eb3b4824cc2a685fb261a6a5669a052`, regenerate package pins, and hand-edit no vendored source. Do not import open #865/#868 deltas.
2. Migrate to the shared final-UI header and mode dialog, removing duplicate theme/text controls. Preserve the existing mode API and truthful disclosure that even selected Real mode leaves preferences, Protect, and the tool boundary simulated; no live requests are introduced.
3. Preserve all preference tiers, spend caps, unknown-agent choices, Protect evaluation, tool-call permit/approval/denial outcomes, 428 challenge IDs, single-use receipts, run history, diagram trace/hops, scenario deep links, reset, presenter, talk track, help, VerifyMark and AirGuard/other vertical packs.
4. Apply canonical palette, statuses/messages, selection and type patterns with readable wrapping and keyboard focus at 1600/1280/900/768/375 in both themes. Every gate decision, raw error, decisive approval control and long scenario name remains available on phone and desktop.
5. Add failing-first UI tests for changed behavior. Run full tests, production build, doctor/content-pack/talk-track, pin/CSS/UI pattern/conformance checks and isolated production Mock browser verification, or record exact pre-existing limitations rather than claiming green.
6. Exact implementation head receives independent read-only review. Publish a draft PR and conversion record with evidence and limits; owner visual approval and merge are separate.

## Unhappy paths
- Loading/scenario fetch failure, empty runs/preferences, invalid caps and unknown agents remain explicit and non-destructive.
- Denied 403 and approval-required 428 tool calls remain distinct; duplicate/expired/missing challenge responses and reused single-use receipts cannot become approvals.
- Mode switch failure retains current mode and visible error; Real never silently becomes functional simulation or a tenant call.
- Reset failure does not claim server state reset; unavailable story/diagram/run data does not crash or fabricate evidence.

## Out of scope
No tenant/Real calls, changed policy/evaluation/server security semantics, new product features, shared-source changes, dependency additions, deployment, container changes, recording, submodule pin, merge, AI-DEMO2 or other labs.

## Protected / must not break
Loopback/same-origin/netguard, mock token disclosure, workspace isolation, scenario tokens and generated docs invariant, thirteen mock Protect rules, 200/428/403 responses, single-use challenge behavior, W3C mock trace hops, fixed safe ports, AirGuard default and four vertical packs.

## Verification plan
Inspect baseline features/tests; add failing-first UI coverage. Run complete local gates using the disclosed local fallback while the Air is unreachable. Use only an owned isolated no-env production Mock server, first confirming `/api/info`; exercise permit, approval/denial, challenge reuse, reset, mode disclosure and every tab at all target widths/themes, keyboard/reduced motion. Save inspected screenshots and reports outside the repo. Hand the exact implementation patch to a separate reviewer, resolve findings, rerun affected/full verification, publish draft, and stop owned resources only. No merge or deployment.
