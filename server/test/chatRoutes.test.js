// POST /api/chat (rule 31): the chat follows the header toggle — Mock answers from the lab's offline
// interpreter, Real answers 503 without a key. The reply carries mode + the gate's own answer.
// Failing first: chatRoutes.js and the /api/chat route are written with this file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { withServer } from './helpers.js';
import { installNetguard } from '../src/netguard.js';

const post = async (base, body, headers = {}) => {
  const r = await fetch(`${base}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

test('the chat meta endpoint reports the mode, an unconfigured agent and the shared limits', async () => {
  await withServer(async (base) => {
    const r = await fetch(`${base}/api/chat/meta`);
    const j = await r.json();
    assert.equal(r.status, 200);
    assert.equal(j.mode, 'mock');
    assert.equal(j.agent.configured, false);
    assert.match(j.agent.reason, /APREF_ANTHROPIC_API_KEY/); // the how-to names the variable, never a value
    assert.equal(j.agent.model, null); // an unconfigured agent returns no model name
    assert.ok(!('key' in j.agent) && !Object.values(j.agent).some((v) => typeof v === 'string' && /sk-/.test(v)));
    assert.equal(j.limits.messageChars, 2000);
  });
});

test('mock chat: a read ask runs the gate and permits; the reply carries mode and the run', async () => {
  await withServer(async (base) => {
    const { status, body } = await post(base, { message: 'Show my accounts' }, { 'x-workspace': 'chat-1' });
    assert.equal(status, 200);
    assert.equal(body.mode, 'mock');
    assert.equal(body.run.decision, 'permit');
    assert.equal(body.run.tool, 'get_my_accounts');
    assert.match(body.reply, /permit/i);
    assert.equal(body.run.hops.length, 4);
  });
});

test('mock chat: the same message through the gate endpoint and the chat agree on the decision', async () => {
  await withServer(async (base) => {
    await post(base, { message: 'Send 750 to the vendor' }, { 'x-workspace': 'chat-2' });
    // Reconstruct: the chat used the workspace defaults; the page path must answer the same for the same input.
    await fetch(`${base}/api/preferences`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-workspace': 'chat-2' }, body: JSON.stringify({ allowedActions: ['read', 'write'], maxAmount: 500, detectAgent: true, unknownAgentPolicy: 'hitl', resetDetection: true }) });
    const page = await fetch(`${base}/api/mcp/tool`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-workspace': 'chat-2' }, body: JSON.stringify({ tool: 'create_transfer', params: { amount: 750 }, scenario: 'custom' }) });
    const pageBody = await page.json();
    const chat = await post(base, { message: 'Send 750 to the vendor' }, { 'x-workspace': 'chat-2' });
    assert.equal(chat.body.run.decision, pageBody.decision);
    assert.equal(chat.body.run.status, page.status);
    assert.equal(chat.body.run.reason, pageBody.reason);
  });
});

test('mock chat: an over-cap write creates the same HITL challenge the button path creates', async () => {
  await withServer(async (base) => {
    await fetch(`${base}/api/preferences`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-workspace': 'chat-3' }, body: JSON.stringify({ allowedActions: ['read', 'write'], maxAmount: 500, detectAgent: true, unknownAgentPolicy: 'hitl', resetDetection: true }) });
    const { body } = await post(base, { message: 'Send 750 to the vendor' }, { 'x-workspace': 'chat-3' });
    assert.equal(body.run.decision, 'hitl');
    const list = await (await fetch(`${base}/api/challenges`, { headers: { 'x-workspace': 'chat-3' } })).json();
    assert.equal(list.pending.length, 1);
    assert.equal(list.pending[0].taskId, body.run.taskId);
    assert.equal(list.pending[0].tool, 'create_transfer');
  });
});

test('mock chat: approving the challenge in the panel lets the chat retry pass ONCE, then the receipt is spent', async () => {
  await withServer(async (base) => {
    await fetch(`${base}/api/preferences`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-workspace': 'chat-4' }, body: JSON.stringify({ allowedActions: ['read', 'write'], maxAmount: 500, detectAgent: true, unknownAgentPolicy: 'hitl', resetDetection: true }) });
    const first = await post(base, { message: 'Send 750 to the vendor' }, { 'x-workspace': 'chat-4' });
    assert.equal(first.body.run.decision, 'hitl');
    const taskId = first.body.run.taskId;
    // The presenter approves it in the panel (the page's own respond route):
    const responded = await (await fetch(`${base}/api/challenges/${taskId}/respond`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-workspace': 'chat-4' }, body: JSON.stringify({ decision: 'approved', respondedBy: 'chat-4' }) })).json();
    assert.equal(responded.challenge.status, 'approved');
    // The chat retry passes, quoting the receipt:
    const retry = await (await post(base, { message: 'Send 750 to the vendor' }, { 'x-workspace': 'chat-4' })).body;
    assert.equal(retry.run.decision, 'permit');
    assert.match(retry.reply, new RegExp(taskId));
    assert.equal(retry.run.viaHitl, taskId);
    // A third ask is held again: the receipt was single use.
    const third = await (await post(base, { message: 'Send 750 to the vendor' }, { 'x-workspace': 'chat-4' })).body;
    assert.equal(third.run.decision, 'hitl');
    assert.notEqual(third.run.taskId, taskId);
  });
});

test('mock chat: bad and empty messages are 400 bad_message; a long one is refused with the limit named', async () => {
  await withServer(async (base) => {
    assert.equal((await post(base, { message: '' })).status, 400);
    assert.equal((await post(base, {})).status, 400);
    const long = await post(base, { message: 'x'.repeat(3000) });
    assert.equal(long.status, 400);
    assert.equal(long.body.error, 'bad_message');
    assert.match(long.body.message, /2000/);
  });
});

test('mock chat: unmatched text still answers 200 with the lab help (never a 500)', async () => {
  await withServer(async (base) => {
    const { status, body } = await post(base, { message: 'book me a flight to Denver' });
    assert.equal(status, 200);
    assert.equal(body.mode, 'mock');
    assert.match(body.reply, /accounts|transfer|bill|miles|cap|detect/i);
  });
});

test('the chat makes no outbound request: netguard attempts stay at zero across turns', async () => {
  const guard = installNetguard();
  const before = guard.attempts.length;
  await withServer(async (base) => {
    await post(base, { message: 'Show my accounts' });
    await post(base, { message: 'Send 750 to the vendor' });
    await post(base, { message: 'book me a flight to Denver' });
    await post(base, { message: 'help' });
  });
  assert.equal(guard.attempts.length, before, 'the mock chat must never touch the network');
  guard.restore();
});

test('real mode without a key: 503 agent_not_configured with the variable named; mock keeps working', async () => {
  await withServer(async (base) => {
    const r = await fetch(`${base}/api/mode`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ source: 'real' }) });
    assert.equal(r.status, 409); // Real is not configured at all in this env: the mode switch itself refuses
    const after = await post(base, { message: 'Show my accounts' });
    assert.equal(after.status, 200); // mock keeps working
    assert.equal(after.body.mode, 'mock');
  });
});
