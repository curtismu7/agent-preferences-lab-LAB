// The Mock chat interpreter (rule 31): fully offline. It reads the visitor's message, maps it onto
// THIS lab's own controls (the preference editor, the mock Protect panel, the tool boundary), runs
// the SAME code path the page's buttons run (evaluatePreferences / evaluateProtectSignals via the
// app's workspace state), and answers with what the GATE decided — quoting its own reason. No model,
// no network: netguard's mock-attempt count stays 0 across chat turns (test-pinned).
import { evaluatePreferences, evaluateProtectSignals, normalizePreferences, getRequiredTier, TOOLS, DEFAULT_PREFERENCES } from './preferences.js';
import { createChallengeStore } from './preferences.js';

export const CHAT_LIMITS = Object.freeze({ messageChars: 2000, historyMessages: 40, historyBytes: 12000 });

// ── the message → control mapping ─────────────────────────────────────────────
// One alias class per lab control. The interpreter returns what it understood; mockTurn runs it.

const TOOL_ASKS = [
  { re: /\b(account|accounts|balance|balances)\b/i, tool: 'get_my_accounts' },
  { re: /\b(transaction|transactions|history|statement)\b/i, tool: 'get_transactions' },
  { re: /\b(loyalty|tier status|status)\b/i, tool: 'get_loyalty_status' },
  { re: /\b(transfer|send|move)\b/i, tool: 'create_transfer' },
  { re: /\b(bill|pay)\b/i, tool: 'pay_bill' },
  { re: /\b(redeem|miles)\b/i, tool: 'redeem_miles' },
];

const AMOUNT = /(?:\$|usd\s?)?(\d[\d,]*(?:\.\d+)?)/i;

// Preference asks: "only allow read", "allow write", "cap at 500", "clear the cap".
const READ_ONLY_ASK = /(?:only\s+)?(?:allow|let|permit)[^.]*(?:read(?:ing)?(?:\s+only)?|no\s+writes?)/i;
const WRITE_TOO_ASK = /(?:allow|let|permit)[^.]*(?:write|transfer|pay)/i;
const CAP_ASK = /(?:cap|limit|spend cap)[^\d]*?(\d[\d,]*)/i;
const CAP_CLEAR_ASK = /\b(?:no cap|remove the cap|clear the (?:spend )?cap|without a cap)\b/i;

// Detection asks: run the session-start mock Protect evaluation.
const DETECT_ASK = /\b(?:what if|when|if)\b[^.]*\b(?:an?\s+)?(?:AI\s+)?agent[^.]*\b(?:detect|detected|detection)\b/i;
const DETECT_ON_ASK = /\b(?:detect|simulate|pretend)\b[^.]*\bagent\b/i;
const DETECT_CLEAR_ASK = /\b(?:no agent|clear (?:the )?session|not detected|undetected)\b/i;

const HELP_ASK = /^\s*(help|what can (?:you|we)|how do (?:you|we|this)|commands?|what does this (?:lab|chat))\b/i;

const plain = (s) => String(s ?? '').replace(/\u0000/g, '').slice(0, CHAT_LIMITS.messageChars);
const num = (s) => { const m = AMOUNT.exec(String(s).replace(/,/g, '')); return m ? Number(m[1]) : null; };

export function interpret(message) {
  const m = plain(message).trim();
  if (!m) return null;
  if (HELP_ASK.test(m)) return { help: true };
  const out = { tool: null, params: {}, prefsEdit: null, protectRule: undefined };
  // Tool: the first ask that names a tool.
  for (const t of TOOL_ASKS) { if (t.re.test(m)) { out.tool = t.tool; break; } }
  if (out.tool) {
    const t = TOOLS.find((x) => x.name === out.tool);
    if (t && t.sampleAmount !== null) {
      const typed = num(m);
      out.params = typed !== null ? { amount: typed } : { amount: t.sampleAmount };
    }
  }
  // Preference edit: only-allow-read, allow-write, cap N, clear cap.
  const edit = {};
  if (READ_ONLY_ASK.test(m)) edit.allowedActions = ['read'];
  else if (WRITE_TOO_ASK.test(m) && /\ballow|let|permit/i.test(m)) edit.allowedActions = ['read', 'write'];
  const cap = CAP_ASK.exec(m);
  if (cap) edit.maxAmount = Number(cap[1].replace(/,/g, ''));
  if (CAP_CLEAR_ASK.test(m)) edit.maxAmount = null;
  if (Object.keys(edit).length) {
    // Preserve the untouched side of the allowed list: a "read only" ask keeps read allowed even if
    // the current prefs are the story defaults; "allow write" re-adds write over a read-only state.
    if (edit.allowedActions && !edit.allowedActions.includes('read')) edit.allowedActions = ['read', ...edit.allowedActions];
    out.prefsEdit = edit;
  }
  // Protect evaluation ask.
  if (DETECT_CLEAR_ASK.test(m)) out.protectRule = null;
  else if (DETECT_ASK.test(m) || DETECT_ON_ASK.test(m)) out.protectRule = 674; // "AI agent - Muse detected"
  // Nothing understood at all: null, so mockTurn answers with the lab's help.
  if (!out.tool && !out.prefsEdit && out.protectRule === undefined) return null;
  return out;
}

const list = (items) => items.map((t) => `"${t}"`).join(', ');
const TOOL_WORDS = TOOLS.map((t) => t.name).join(', ');

const HELP = [
  'I run this lab\'s gate for you — the same preferences, mock Protect signal and tool boundary the page\'s buttons run.',
  `Ask me to call a tool (${TOOL_WORDS}), with an amount for the write tools ("send 750 to the vendor");`,
  'to change your agent preferences ("only allow my agent to read", "cap my agent at 500", "clear the spend cap");',
  'or to run the session-start Protect evaluation ("what if an AI agent is detected").',
  'Every reply quotes the gate\'s own decision and reason — what the page would show, labelled simulated.',
].join(' ');

// deps: the caller (the app route) hands the workspace's live state and setters, so the chat and the
// page always agree: { getPrefs(), setPrefs(p), detectedAgent, setDetection(detected, rule),
// createChallenge({tool, reason}), recordChallenge(id), buildHops(...) } — the same stores the page
// paths use, never copies.
export function mockTurn({ message, history } = {}, deps = {}) {
  if (typeof message !== 'string' || !message.trim()) return { error: { status: 400, code: 'bad_message', message: 'message must be non-empty text.' } };
  if (message.length > CHAT_LIMITS.messageChars) return { error: { status: 400, code: 'bad_message', message: `A message longer than ${CHAT_LIMITS.messageChars} characters is refused.` } };
  const plan = interpret(message);
  const getPrefs = deps.getPrefs || (() => DEFAULT_PREFERENCES);
  const prefsNow = () => getPrefs() || DEFAULT_PREFERENCES; // a fresh workspace has null: the story defaults, like the page path
  if (!plan || plan.help) return { mode: 'mock', reply: HELP };
  const steps = [];
  // 1. Preference edit first: the gate must measure against what the visitor just asked for.
  if (plan.prefsEdit) {
    const merged = normalizePreferences({ ...prefsNow(), ...plan.prefsEdit });
    deps.setPrefs?.(merged);
    deps.prefsState = merged; // the gate below measures against the edited state, not the pre-edit one
    steps.push({ title: 'Preferences saved', label: 'agentPreferences', detail: `allowedActions: [${merged.allowedActions.join(', ')}] · maxAmount: ${merged.maxAmount ?? 'none'}` });
  }
  // 2. Protect evaluation: the session-start signal, exactly what the mock Protect panel runs.
  let detected = Boolean(deps.detectedAgent);
  if (plan.protectRule !== undefined) {
    const result = evaluateProtectSignals({ ruleId: plan.protectRule });
    deps.setDetection?.(result.detectedAgent, result.botDetection);
    detected = result.detectedAgent;
    steps.push({ title: result.detectedAgent ? `Session flagged: ${result.botDetection.detectedRuleName}` : 'Session clear: no agent detected', label: 'MOCK Protect', detail: `level ${result.botDetection.level} · simulated, no Signals SDK` });
  }
  // 3. The tool boundary, when the message names a tool: the same evaluatePreferences the page runs.
  if (!plan.tool) {
    const prefLine = steps.find((s) => s.label === 'agentPreferences');
    const protectLine = steps.find((s) => s.label === 'MOCK Protect');
    const parts = [];
    if (prefLine) parts.push(`Preferences saved: ${prefLine.detail}.`);
    if (protectLine) parts.push(`${protectLine.title}.`);
    parts.push('Name a tool to call (for example "show my accounts"), or ask for help.');
    return { mode: 'mock', reply: parts.join(' '), ...(steps.length ? { run: { ok: true, headline: 'updated', detail: steps.map((s) => s.title).join(' · ') } } : {}) };
  }
  const prefs = deps.prefsState ?? prefsNow(); // the state the gate measures against, after any edit above
  const tier = getRequiredTier(plan.tool);
  const amount = plan.params.amount ?? null;
  // HITL receipt (single use, the same rule the button path runs): an approved challenge for this
  // tool discharges the block for ONE retried call, then the receipt is consumed.
  const approved = deps.takeApprovedChallenge ? deps.takeApprovedChallenge(plan.tool) : null;
  const result = approved
    ? { decision: 'permit', status: 200, code: 'agent_preferences_permit', reason: null, viaHitl: approved.taskId }
    : evaluatePreferences({ prefs, requiredTier: tier, amount, detectedAgent: detected });
  // A held call creates the same challenge the button path creates: one taskId, in the workspace's
  // store, so the approval panel below the chat shows it and an approval lets the retry pass once.
  let taskId = null;
  if (result.decision === 'hitl' && deps.createChallenge) {
    const c = deps.createChallenge({ tool: plan.tool, reason: result.reason });
    taskId = c.taskId;
    deps.recordChallenge?.(taskId);
  }
  steps.push({ title: `Gate: ${result.decision.toUpperCase()} on ${plan.tool}`, label: 'tool boundary', detail: result.reason || 'the tier is allowed and nothing flagged the session' });
  // The reply quotes the gate's own words (its reason), the way the page's verdict does.
  const held = taskId ? ` It is challenge ${taskId} — approve or deny it in the approval panel below; an approved challenge lets the retried call pass once.` : ' Approve or deny it in the approval panel below — an approved challenge lets the retried call pass once.';
  const said = result.decision === 'permit'
    ? (result.viaHitl
      ? `The gate permitted ${plan.tool}${amount !== null ? ` (${amount})` : ''} on the approved challenge ${result.viaHitl} (single use — the receipt is now spent): ${result.reason || 'the tier is allowed and nothing flagged the session.'}`
      : `The gate permitted ${plan.tool}${amount !== null ? ` (${amount})` : ''}: ${result.reason || 'the tier is allowed and nothing flagged the session.'}`)
    : result.decision === 'deny'
      ? `The gate refused ${plan.tool} (HTTP 403): ${result.reason}. Nothing more will be tried for this ask.`
      : `The gate held ${plan.tool} for a human (HTTP 428): ${result.reason}.${held}`;
  return {
    mode: 'mock',
    reply: said,
    run: { ok: result.decision === 'permit', headline: result.decision === 'permit' ? 'ran' : result.decision === 'deny' ? 'refused' : 'held for approval', detail: result.reason || plan.tool, decision: result.decision, status: result.status, tool: plan.tool, reason: result.reason, taskId, viaHitl: result.viaHitl ?? null, hops: deps.buildHops ? deps.buildHops({ decision: result.decision, code: result.code, reason: result.reason, tool: plan.tool, detectedAgent: detected, scenario: 'chat' }) : [] },
    steps,
  };
}
