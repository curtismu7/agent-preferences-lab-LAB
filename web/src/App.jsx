import { useCallback, useEffect, useState } from "react";
import PreferencesGate from "./components/PreferencesGate";
import ChatPanel from "./chat-agent/ChatPanel";
import DiagramTab from "./components/DiagramTab";
import TalkTrack from "./components/TalkTrack";
import TopMenu, { applyFontSize } from "./top-menu/TopMenu";
import VerifyMark from "./components/VerifyMark.jsx";
import ModeModal from "./mode-modal/ModeModal.jsx";
import { getJson, resetWorkspace, setMode, sendChat } from "./api";

export const TABS = [
  { id: "gate", label: "Preference gate" },
  { id: "diagram", label: "Diagram" },
  { id: "talk", label: "Talk track" },
];
// The Real-or-mock modal's lines (it replaced the simulation banner and keeps its local and hosted states). Until /api/info answers (and if it fails) the mode is
// not known, so the modal shows nothing (mode={null}). Real changes only the mode: the preferences, the Protect signal and the tool boundary stay mock
// (the server answers simulated: true in both modes, and nothing in the server reads the REAL_PINGONE_* settings beyond reporting that Real is available).
const TAIL = "Nothing here calls a real gateway, identity provider or tenant.";
export const MODE_LINES = {
  mock: `Everything on this page is simulated: mock preferences, a mock Protect signal and a mock tool boundary. ${TAIL}`,
  hosted: `Hosted and simulated: mock preferences, a mock Protect signal and a mock tool boundary. ${TAIL}`,
  real: `Real mode is set, but the preferences, the Protect signal and the tool boundary on this page are still mock. ${TAIL}`,
};

const THEMES = ["auto", "light", "dark"];
function useTheme() {
  const [theme, setTheme] = useState(() => {
    try { const saved = window.localStorage.getItem("aplab.theme"); return THEMES.includes(saved) ? saved : "auto"; } catch { return "auto"; }
  });
  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
    try { window.localStorage.setItem("aplab.theme", theme); } catch { /* storage blocked */ }
  }, [theme]);
  return [theme, setTheme];
}

// The chat panel's session, shared by the chat-agent kit (rule 31). The panel renders; the lab owns
// the words: starters in the visitor's words, and the note that says what Mock does here.
const CHAT_STARTERS = [
  "Show my accounts",
  "Send 750 to the vendor",
  "Only allow my agent to read",
  "Cap my agent at 500, then pay the bill",
  "What if an AI agent is detected?",
];
const CHAT_NOTE = {
  mock: "SIMULATED agent. No model is called: it reads your message, sets the same preferences and runs the same mock gate the page's buttons run, then reports what the gate decided.",
  real: "REAL agent. Each message calls the model through the Anthropic API (billed to the key in this lab's .env); every gate answer it reports comes from this lab's real mock machinery.",
};
// The kit's onSend spreads its return into the agent message: adapt the API's { ok, status, body }
// to { text, run, error } — an error status renders as a chat error line, never a thrown promise.
const chatSend = async (message) => {
  const { ok, body } = await sendChat({ message });
  if (!ok) return { error: true, text: body.message || body.error || `The chat failed (HTTP ${body.status ?? ""}).`.replace("  ", " ") };
  return { text: body.reply, run: body.run ?? null, steps: body.steps ?? null };
};

const hashParts = () => {
  const h = window.location.hash.replace("#", "");
  const m = /^scenario-([a-z0-9-]{1,40})$/.exec(h);
  if (m) return { tab: "gate", scenario: m[1] };
  return { tab: TABS.some((t) => t.id === h) ? h : "gate", scenario: null };
};

export default function App() {
  const [vertical, setVertical] = useState("airlines");
  const [story, setStory] = useState(null);
  const [info, setInfo] = useState(undefined); // undefined = loading, null = failed
  const [error, setError] = useState(null);
  const [tab, setTab] = useState(hashParts().tab);
  const [requested, setRequested] = useState(hashParts().scenario);
  const [lastRun, setLastRun] = useState(null); // the gate tab's last run; the diagram tab shows its hops in the expanded boxes
  const [presenter, setPresenter] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [resetMsg, setResetMsg] = useState("");
  const [theme, setTheme] = useTheme();
  const [fontStep, setFontStep] = useState(() => {
    try { const saved = window.localStorage.getItem("aplab.font"); return ["S", "M", "L"].includes(saved) ? saved : "M"; } catch { return "M"; }
  });

  useEffect(() => { getJson("/api/info").then(setInfo, () => setInfo(null)); }, []);
  useEffect(() => { getJson(`/api/scenarios?vertical=${encodeURIComponent(vertical)}`).then((j) => { setStory(j); setError(null); }, (e) => setError(e.message)); }, [vertical]);
  useEffect(() => {
    const on = () => { const p = hashParts(); setTab(p.tab); setRequested(p.scenario); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const select = (id) => { setTab(id); setRequested(null); try { window.history.replaceState(null, "", `#${id}`); } catch { /* ignore */ } };
  const pickScenario = (sid) => { try { window.history.replaceState(null, "", `#scenario-${sid}`); } catch { /* ignore */ } };

  useEffect(() => {
    const on = (e) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === "p" || e.key === "P") setPresenter((v) => !v);
      else if (e.key === "Escape") setPresenter(false);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  useEffect(() => {
    applyFontSize(fontStep);
    try { window.localStorage.setItem("aplab.font", fontStep); } catch { /* storage blocked */ }
  }, [fontStep]);

  const closeMenuOnTab = (event) => {
    const link = event.target.closest(".sheet__nav a");
    if (!link || !event.currentTarget.contains(link)) return;
    const menu = event.currentTarget.querySelector('[data-testid="menu-button"]');
    if (menu?.getAttribute("aria-expanded") === "true") menu.click();
  };

  const reset = useCallback(async () => {
    const ok = await resetWorkspace().catch(() => false);
    setResetSignal((n) => n + 1);
    setResetMsg(ok ? "Reset: your workspace's preferences, detection flag, challenges and runs are back to defaults." : "Reset failed on the server; the view was reset.");
  }, []);

  const hosted = story ? !!story.hosted : !!(info && info.hosted);
  const mock = hosted ? MODE_LINES.hosted : MODE_LINES.mock;
  const mode = info?.mode === "real" ? "real" : "mock";
  return (
    <div className={`app${presenter ? " app--presenter" : ""}`}>
      <header className="shell-bar" onClick={closeMenuOnTab}>
        <div className="shell-brand">
          <span className="brand-mark" aria-hidden="true">◈</span>
          <span className="shell-brand__text">
            <h1>Agent Preferences Lab</h1>
            <span className="shell-brand__tag">Preferences, detection &amp; the tool boundary</span>
          </span>
          <span className="mode-chip" data-mode={info?.mode === "real" ? "real" : "mock"} data-testid="mode">
            {info?.mode === "real" ? "Real (simulated)" : "Mock"}
          </span>
        </div>
        <nav className="shell-bar__nav" aria-label="Lab sections">
          {TABS.map((t) => (
            <a key={t.id} href={`#${t.id}`} aria-current={tab === t.id ? "page" : undefined}
              onClick={(e) => { e.preventDefault(); select(t.id); }}>{t.label}</a>
          ))}
        </nav>
        <TopMenu
          mode={{ value: info?.mode === "real" ? "real" : "mock", onChange: async (target) => {
            if (info?.mode === target) return;
            const res = await setMode(target).catch(() => ({ ok: false, body: {} }));
            if (res.ok) { window.location.reload(); }
            else setResetMsg(res.body?.detail || "Could not switch mode.");
          }, realAvailable: info ? info.realAvailable : null, realHint: info?.realAvailable ? undefined : "Real is not configured: set REAL_PINGONE_ENV_ID, REAL_PINGONE_WORKER_ID and REAL_PINGONE_WORKER_SECRET (owner-run). Mock keeps working." }}
          vertical={{ value: vertical, onChange: setVertical, options: story ? story.verticals : ["airlines"] }}
          theme={{ value: theme, onChange: setTheme }}
          fontSize={{ value: fontStep, onChange: setFontStep }}
          present={{ active: presenter, onToggle: () => setPresenter((v) => !v) }}
          talkTrack={{ active: tab === "talk", onToggle: () => select("talk") }}
          shelf
          help={{ href: "https://github.com/curtismu7/agent-preferences-lab#readme" }}
          version={info?.version || null}
          onReset={reset}
          extra={<VerifyMark id="agent-preferences-lab" />}
        >
          <nav className="sheet__nav" aria-label="Lab sections">
            {TABS.map((t) => (
              <a key={t.id} href={`#${t.id}`} aria-current={tab === t.id ? "page" : undefined}
                onClick={(e) => { e.preventDefault(); select(t.id); }}>{t.label}</a>
            ))}
            <label className="sheet__vertical">
              Vertical
              <select aria-label="Vertical" data-testid="sheet-vertical-select" value={vertical} onChange={(e) => setVertical(e.target.value)}>
                {(story?.verticals || ["airlines"]).map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
          </nav>
        </TopMenu>
      </header>
      <main className="page">
        {error && <p className="app-error" role="alert">Could not load the lab ({error}). Is the server running?</p>}
        {resetMsg ? <div className="notice" data-tone={resetMsg.startsWith("Reset: ") ? "info" : "error"} role="status" aria-live="polite"><p className="notice__body">{resetMsg}</p></div> : null}
        {!presenter && story && <p className="intro">{story.intro}</p>}
        <div id={`panel-${tab}`}>
          {error ? null : !story ? <p className="muted">Loading...</p> : (
            <>
              {presenter && tab !== "talk" && (
                <aside className="presenter-say notice" data-tone="info" data-testid="presenter-say" aria-label="Talk track">
                  <svg className="notice__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z" /></svg>
                  <strong className="notice__title">Say this</strong>
                  <div className="notice__body">
                    {story.talkTrack.filter((t) => (tab === "gate" ? ["say-first", "preferences", "boundary", "hitl", "protect", "unverified"] : ["say-first"]).includes(t.id)).map((t) => <p key={t.id}><strong>{t.title}.</strong> {t.say}</p>)}
                  </div>
                </aside>
              )}
              {/* Rule 31: the chat is the lab's front door — the first thing in main, on every tab's page. */}
              <ChatPanel
                mode={mode}
                starters={CHAT_STARTERS}
                note={CHAT_NOTE}
                onSend={chatSend}
              />
              {tab === "gate" && <PreferencesGate key={vertical} story={story} resetSignal={resetSignal} requestedId={requested} onSelect={pickScenario} onRun={setLastRun} />}
              {tab === "diagram" && <DiagramTab vertical={vertical} resetSignal={resetSignal} run={lastRun} />}
              {tab === "talk" && <TalkTrack talk={story.talkTrack} />}
            </>
          )}
        </div>
      </main>
      <ModeModal mode={info ? (info.mode === "real" ? "real" : "mock") : null} lines={{ mock, real: MODE_LINES.real }} storageKey="aplab-mode" />
    </div>
  );
}
