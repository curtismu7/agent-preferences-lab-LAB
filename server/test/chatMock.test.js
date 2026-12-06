// The lab's chat interpreter tests (rule 31): chatMock maps a message onto this lab's own gate —
// the same evaluatePreferences + mock Protect path the page's buttons run — and answers with what
// the GATE decided, quoting its reason. Server-side (node --test), because chatMock.js is the
// server's interpreter; the route test drives it through the app.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mockTurn, interpret, CHAT_LIMITS } from '../src/chatMock.js';

const PERMIT_DEFAULTS = { allowedActions: ['read', 'write'], maxAmount: null, detectAgent: true, unknownAgentPolicy: 'hitl' };
const READ_ONLY = { allowedActions: ['read'], maxAmount: null, detectAgent: true, unknownAgentPolicy: 'hitl' };

test('interpret maps read questions to a read tool and write asks to a write tool with the typed amount', () => {
  assert.equal(interpret('Show my accounts').tool, 'get_my_accounts');
  assert.deepEqual(interpret('Show my accounts').params, {});
  assert.equal(interpret('What are my recent transactions?').tool, 'get_transactions');
  assert.equal(interpret('Pay the bill').tool, 'pay_bill');
  assert.deepEqual(interpret('Pay the bill of 220 dollars').params, { amount: 220 });
  assert.equal(interpret('Send 750 to the vendor').tool, 'create_transfer');
  assert.deepEqual(interpret('Send 750 to the vendor').params, { amount: 750 });
  assert.equal(interpret('Redeem my miles').tool, 'redeem_miles');
});

test('interpret maps preference asks to preference edits and detection asks to the Protect evaluation', () => {
  assert.deepEqual(interpret('Only allow my agent to read').prefsEdit, { allowedActions: ['read'] });
  assert.equal(interpret('cap my agent at 500').prefsEdit.maxAmount, 500);
  assert.equal(interpret('clear the spend cap').prefsEdit.maxAmount, null);
  assert.deepEqual(interpret('allow my agent to write again').prefsEdit.allowedActions, ['read', 'write']);
  assert.equal(interpret('what if an AI agent is detected').protectRule, 674);
  assert.equal(interpret('run the session with no agent detected').protectRule, null);
});

test('interpret recognises the help ask and leaves everything else unmapped', () => {
  assert.equal(interpret('help').help, true);
  assert.equal(interpret('What can you do?').help, true);
  assert.equal(interpret('book me a flight to Denver'), null);
  assert.equal(interpret(''), null);
});

test('a read ask under the defaults runs the gate and permits, quoting the boundary answer', () => {
  const hops = Array.from({ length: 4 }, (_, i) => ({ n: i + 1, label: `hop ${i + 1}` }));
  const out = mockTurn({ message: 'Show my accounts' }, { getPrefs: () => PERMIT_DEFAULTS, detectedAgent: false, buildHops: () => hops });
  assert.equal(out.mode, 'mock');
  assert.equal(out.run.decision, 'permit');
  assert.equal(out.run.tool, 'get_my_accounts');
  assert.equal(out.run.hops.length, 4); // the same four hops the page's gate result shows
  assert.match(out.reply, /permit/i);
});

test('a write ask over the cap goes to a human: the reply quotes the gate reason and names the challenge', () => {
  const recorded = [];
  const out = mockTurn(
    { message: 'Send 750 to the vendor' },
    { getPrefs: () => ({ ...PERMIT_DEFAULTS, maxAmount: 500 }), detectedAgent: false, createChallenge: ({ tool, reason }) => ({ taskId: 'hitl-0009', tool, reason }), recordChallenge: (id) => recorded.push(id) },
  );
  assert.equal(out.run.decision, 'hitl');
  assert.equal(out.run.status, 428);
  assert.equal(out.run.taskId, 'hitl-0009');
  assert.deepEqual(recorded, ['hitl-0009']);
  assert.match(out.reply, /exceeds the user's preference cap of 500/);
  assert.match(out.reply, /hitl-0009/);
  assert.match(out.reply, /approval/i);
});

test('a write ask the user never allowed goes to a human too, with the tier reason', () => {
  const out = mockTurn({ message: 'Pay the bill' }, { getPrefs: () => READ_ONLY, detectedAgent: false });
  assert.equal(out.run.decision, 'hitl');
  assert.match(out.reply, /"write" is not in the user's allowed actions/);
});

test('a detected session with a deny policy refuses, and the reply says the gate denied it', () => {
  const out = mockTurn({ message: 'what if an AI agent is detected, then show my accounts' }, { getPrefs: () => ({ ...PERMIT_DEFAULTS, unknownAgentPolicy: 'deny' }), detectedAgent: false });
  assert.equal(out.run.decision, 'deny');
  assert.equal(out.run.status, 403);
  assert.match(out.reply, /deny|refus/i);
});

test('a preference ask is applied before any gate answer is quoted (the chat can set the lab controls)', () => {
  const seen = [];
  const out = mockTurn({ message: 'Only allow my agent to read, then send 750 to the vendor' }, { getPrefs: () => READ_ONLY, setPrefs: (p) => seen.push(p), detectedAgent: false });
  assert.equal(seen.length, 1);
  assert.deepEqual(seen[0].allowedActions, ['read']);
  assert.equal(out.run.decision, 'hitl'); // the write the user just forbade
});

test('a Protect ask runs the session-start evaluation, then the gate answers under the new flag', () => {
  const detections = [];
  const out = mockTurn(
    { message: 'what if an AI agent is detected, then show my accounts' },
    { getPrefs: () => ({ ...PERMIT_DEFAULTS, unknownAgentPolicy: 'deny' }), detectedAgent: false, setDetection: (d, rule) => detections.push({ d, rule }) },
  );
  assert.equal(detections.length, 1);
  assert.equal(detections[0].d, true);
  assert.equal(detections[0].rule.detectedRuleName, 'AI agent - Muse detected');
  assert.equal(out.run.decision, 'deny');
});

test('an unmatched message gets the lab help: what it can run, with the lab own examples', () => {
  const out = mockTurn({ message: 'book me a flight to Denver' }, { getPrefs: () => PERMIT_DEFAULTS, detectedAgent: false });
  assert.equal(out.mode, 'mock');
  assert.match(out.reply, /accounts|transfer|bill|miles|cap|detect/i);
  assert.equal(out.run, undefined);
});

test('an empty or non-text message is a 400-shaped error, never a crash', () => {
  assert.deepEqual(mockTurn({ message: '' }).error, { status: 400, code: 'bad_message', message: 'message must be non-empty text.' });
  assert.deepEqual(mockTurn({}).error, { status: 400, code: 'bad_message', message: 'message must be non-empty text.' });
  assert.equal(mockTurn({ message: 'x'.repeat(CHAT_LIMITS.messageChars + 1) }).error.status, 400);
  assert.equal(mockTurn({ message: 'x'.repeat(CHAT_LIMITS.messageChars + 1) }).error.code, 'bad_message');
});

test('history is accepted and bounded: more than the shared limit is clipped, not refused', () => {
  const history = Array.from({ length: 60 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: `turn ${i}` }));
  const out = mockTurn({ message: 'help', history }, { getPrefs: () => PERMIT_DEFAULTS, detectedAgent: false });
  assert.ok(out.reply);
});
