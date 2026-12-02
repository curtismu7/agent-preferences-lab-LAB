# Final UI conversion: agent-preferences-lab

Date: 2026-12-02   Standard: `docs/specs/2026-11-29-final-ui-standard.md` @ `da1b968c1eb3b4824cc2a685fb261a6a5669a052`   PR: [#33 draft](https://github.com/curtismu7/agent-preferences-lab-LAB/pull/33)

Classification: agent run none · business story yes · Story no · take/e2e none
State at the end: NOT COMPLETE: owner visual approval and merge remain outstanding

- [x] 2 Palette and shared packages: canonical `standalone-ui.css`, `th-bridge`, TopMenu, ModeModal and diagram controls are byte-equal to the canonical sources; pins regenerated and tests pass; no DIVERGED files and no #865/#868 deltas.
- [x] 3 Header: shared TopMenu supplies the one View menu, mode selector, presentation, help, Reset, version and phone sheet; desktop and phone nav use the new test ids. The app adapter keeps one centered row; all nav links fit at 1280/1600, the shared Menu preserves all tabs and About at compact widths, and the full product name wraps unclipped with 44x44 mode/menu targets on phone.
- [x] 4 Mode modal with honest lines: the original `/api/mode` engine is retained. The selected Real label explicitly says preferences, Protect and the tool boundary remain simulated and that no tenant is called. No Real operation was enabled or tested.
- [x] 5 Agent run per the guide and the standard's rules: N/A — this lab has no AgentRunTab or agent-run package. The existing Diagram tab adopts the independently pinned shared `useRunStepper` and `StepperBar`; Sequence/Flow and Motion are not added.
- [x] 6 Story: N/A — no `web/src/story/` or `/api/story`; the existing business talk track remains.
- [x] 7 Ping names applied where the lab owns the text: existing lab-owned labels retained; no vendored actor labels changed.
- [x] 8 Airline default: already implemented and rechecked, not redone. Fresh browser evidence covers all four packs and default `airguard.example` trace hosts.
- [x] 9 Take and e2e updated, rehearsal ok on my own Mock server: N/A — no video take or e2e. Scratch production Playwright verification was used instead; no recording was made.
- [x] 10 README, CLAUDE.md, content-pack, shelf entry match: generated `content-pack.json` validates and generated `docs/talk-track.md` is unchanged; no mode or behavior claim changed in the other files.
- [x] 11 Tests, css, pins, ui-patterns and ui-standard results pasted below.
- [x] Browser: 1600/1280/900/768/375, light and dark, long HITL text, keyboard/focus and reduced motion; 37 state captures and four required canonical-walk screenshots generated and inspected.
- [x] Independent review: exact implementation head `1195461b9878f3b962fedeb30c00984b9464ce9d` **APPROVED with no P0–P3 findings**. Original stale diagram-kit/JsonPane vendoring and pins corrected; text size persists; Reset/mode errors are visible; Real is explicitly simulated; selection is neutral; diagram Reset restores positions; desktop navigation fits and phone brand content is not clipped. Exact three-dot patch SHA-256 `c9fd0ec9310b56cd1eaec1a3fa5b1e014a0b66d2556ed2ccddc6bac8e51c8c95`; the reviewer inspected the patch and evidence but did not rerun tests/build/browser sessions.

## Verified behavior

- Preference tiers, spend cap, unknown-agent choices, Protect evaluation and the thirteen mock Protect rules remain server-owned and unchanged.
- Existing `/api/mcp/tool` 200/428/403 responses, challenge IDs and W3C hops remain. In the isolated production browser/API pass, the first approved retry returned 200 with the original `hitl-0001`; the immediate second retry returned 428 with a new challenge. The existing idempotent duplicate challenge-response behavior was not changed.
- Deep links, reset and workspace behavior, presenter/talk track/help/VerifyMark, airline/retail/health/finance packs and loopback/same-origin/netguard behavior are preserved. Server/package sources are unchanged.
- The selected scenario reapplies its preferences after Reset; the browser check records that existing behavior rather than asserting a changed default-preferences contract.

## Commands and results (local fallback; Air hostname unreachable)

- `npm test`: 62 server + 116 web passed with one intentional Agent-run-only todo (11 files) + 19 script tests passed. The canonical `diagramKit.test.js` remains byte-identical: a test-only Vite adapter marks its one irrelevant Topology case `todo`, and a reporter fails unless all 24 applicable canonical cases pass and exactly that one case is skipped. No Agent-run stub runs in the built app.
- `npm run build`: Vite 217 modules, production `web/dist` built.
- `npm run doctor`: all checks PASS, including scenarios, verticals, diagrams, netguard and Mock-only tenant protection.
- `npm run content-pack`: valid; `npm run talk-track`: generated file unchanged.
- Canonical `cmp` loop: all shared sources and every diagram-control file equal; `check-pins.sh`: diagram-kit, TopMenu and ModeModal OK; `check-ui-standard.sh`: canonical and pin OK.
- `check-css.sh`: exit 0; historical token-definition and id-selector notes only. `check-ui-patterns.mjs`: all four enforced pages PASS; only existing advisory JsonPane T5/S1 observations.
- `check-top-menu.sh` with a scratch HOME mapping only this lab: TopMenu.jsx and top-menu.css OK. The fleet-wide default command cannot serve as a per-lab result because it reports unrelated checkouts.
- `demo-kit-base/scripts/conformance.mjs . --new`: 28 PASS, 0 failed, 0 advisory warnings. Attribution check: 0 tracked files and 0 credited commits; `git diff --check`: clean.
- Canonical `ui-walk.mjs`, copied byte-identically into the scratch harness only to resolve its existing scratch dependencies: 1600x950 and 375x812, both themes, phone reduced motion; four clean runs, zero findings and zero serious/critical axe findings. No canonical files or dependencies were changed.
- Production Mock Playwright: ten width/theme cells, no horizontal overflow; 68 assertions; nine scoped axe scans (gate, long HITL, diagram, talk, mode dialog/header and reduced-motion page) with zero violations. Covers 1280/900/768/375 shell behavior, complete unclipped phone product name, long HITL, keyboard, text-size persistence, visible operation errors, all four verticals, diagram drag/Reset, workspaces and receipt reuse. Expected HTTP 428/403 console resource messages occurred during the intentional denial/HITL workflow; no page exception occurred.
- Failing-first evidence: persistence and visible-notice regressions failed before their fixes; Reset-position coverage was added against the corrected shared stepper; the readable-notice geometry check failed before its shared Notice-body correction; the phone-complete-name assertion failed against the pre-fix clipping.
- `/api/info` on the owned isolated server: `mode/source: mock`, `simulated: true`, `realAvailable: false`.
- Impeccable after-scan: six findings, all canonical or historical decoration warnings; the broad header-edge detector warning is intentional app-owned shell layout. No new detector family was introduced.

## Limits / expected red

- Owner visual acceptance is still required. No merge, deployment, container, recording, submodule pin, Real/tenant call or credential operation was performed.
- `check-motion-version.mjs` remains red with its documented non-user defect: this lab has no Motion imports or dependency, but the checker requires `motion@14.14.0`. Adding unused runtime code would violate the no-new-dependency rule, so this is an explicit expected checker red, not a passed check.
- Main run `46467384731` was red only at the confirmed stale V1 stylesheet precheck, so the local gates above were run explicitly. Dependency audit after unchanged `npm ci`: 1 moderate, 1 high and 2 critical existing findings; dependency changes are out of scope.
- Air was unavailable, so heavy verification used the disclosed local fallback. No new durable family-wide lesson is established; the app-specific missing stylesheet pin was corrected and rechecked in this conversion.

Parked (step, what it waits for, PR number): owner visual acceptance; no component or implementation item is parked.
Blocked (the question for the owner): none app-specific; the open shared #865/#868 work was excluded as authorized.
Expected red (and the lab's main baseline): Motion non-user checker above; main V1 precheck baseline above.
