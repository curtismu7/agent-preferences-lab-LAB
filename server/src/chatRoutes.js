// The chat route (rule 31): POST /api/chat + GET /api/chat/meta. Mock answers from the lab's own
// offline interpreter (chatMock.js), which runs the SAME gate the page's buttons run, against the
// SAME workspace state. Real would run the shared Claude loop (chatAgent.js) with this lab's one
// tool; without the key it answers 503 agent_not_configured and Mock keeps working. The mode shown
// is the mode that runs (rule 19). No model in Mock: netguard's mock-attempt count stays 0.
import { mockTurn, CHAT_LIMITS } from './chatMock.js';
import { agentConfig } from './chatAgent.js';
import { workspaceFrom } from './workspaces.js';

const ENV_PREFIX = 'APREF';

export function mountChat(app, { getMode, env = process.env, workspaces, challenges, buildHops, newTrace }) {
  const mode = () => (getMode ? getMode() : 'mock');
  // The caller mounts this router at /api, so the paths here are the part after it.
  app.get('/chat/meta', (_req, res) => {
    const cfg = agentConfig(env, { envPrefix: ENV_PREFIX });
    res.set('Cache-Control', 'no-store');
    res.json({ mode: mode(), agent: { configured: cfg.configured, model: cfg.configured ? cfg.model : null, reason: cfg.configured ? null : cfg.reason }, limits: { messageChars: CHAT_LIMITS.messageChars } });
  });
  app.post('/chat', (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (mode() !== 'real') {
      const ws = workspaceFrom(req);
      if (!ws) return res.status(400).json({ error: 'bad_workspace' });
      const out = mockTurn({ message: req.body?.message, history: req.body?.history }, {
        getPrefs: () => workspaces.prefs(ws).preferences,
        setPrefs: (p) => workspaces.setPrefs(ws, p),
        detectedAgent: workspaces.prefs(ws).detectedAgent,
        setDetection: (d, rule) => workspaces.setDetection(ws, d, rule),
        createChallenge: ({ tool, reason }) => challenges.create({ tool, reason, userId: ws }),
        recordChallenge: (taskId) => workspaces.recordChallenge(ws, taskId),
        takeApprovedChallenge: (tool) => workspaces.takeApprovedChallenge(ws, tool),
        buildHops: ({ decision, code, reason, tool, detectedAgent, scenario }) => {
          const trace = newTrace(req.headers.traceparent);
          const hops = buildHops({ trace, cast: { castHost: 'airguard' }, decision, code, reason, tool, detectedAgent, scenario });
          res.set('traceparent', hops[0].traceparent);
          return hops;
        },
      });
      if (out.error) return res.status(out.error.status).json({ error: out.error.code, message: out.error.message });
      return res.json(out);
    }
    const cfg = agentConfig(env, { envPrefix: ENV_PREFIX });
    if (!cfg.configured) return res.status(503).json({ error: 'agent_not_configured', message: cfg.reason });
    // Real needs a wired runTool before it can run; this lab has not wired it yet, so Real says so.
    return res.status(503).json({ error: 'agent_not_configured', message: `Set ${ENV_PREFIX}_ANTHROPIC_API_KEY and wire the lab's runTool (server/src/chatRoutes.js), then restart. Mock chat works without it.` });
  });
}
