const { useState, useRef, useEffect, useMemo } = React;

const AGENTS = [
  { id: "search", name: "Search agent",  desc: "Finds recent, reliable sources", key: "search_results" },
  { id: "read",   name: "Reader agent",  desc: "Scrapes the most relevant page", key: "scraped_content" },
  { id: "write",  name: "Writer",        desc: "Drafts the research report",     key: "report" },
  { id: "critic", name: "Critic",        desc: "Reviews the report",             key: "feedback" },
];

const TABS = [
  { key: "report",          label: "Report",         style: "report" },
  { key: "feedback",        label: "Critic review",  style: "plain" },
  { key: "search_results",  label: "Search results", style: "plain" },
  { key: "scraped_content", label: "Scraped page",   style: "plain" },
];

const EXAMPLES = [
  "Solid-state batteries in 2026",
  "How CRISPR is used in agriculture",
  "State of open-source LLMs",
];

const EMPTY_STEPS = { search: "pending", read: "pending", write: "pending", critic: "pending" };
const EMPTY_DATA = { search_results: "", scraped_content: "", report: "", feedback: "" };

function Markdown({ text, variant }) {
  const html = useMemo(() => {
    const raw = marked.parse(text || "", { breaks: true, gfm: true });
    const clean = DOMPurify.sanitize(raw, { USE_PROFILES: { html: true } });
    // open links in a new tab, safely
    const div = document.createElement("div");
    div.innerHTML = clean;
    div.querySelectorAll("a").forEach(a => { a.target = "_blank"; a.rel = "noopener noreferrer"; });
    return div.innerHTML;
  }, [text]);
  return <div className={`md ${variant}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

function Trace({ steps, elapsed, running }) {
  const icon = (s) => s === "done" ? "✓" : s === "error" ? "!" : s === "running" ? <span className="spinner" /> : "";
  return (
    <aside className="trace" aria-label="Agent progress">
      <h2>Agents</h2>
      {AGENTS.map(a => (
        <div key={a.id} className={`agent ${steps[a.id]}`}>
          <div className="dot" aria-hidden="true">{icon(steps[a.id])}</div>
          <div>
            <div className="agent-name">{a.name}</div>
            <div className="agent-desc">{a.desc}</div>
          </div>
        </div>
      ))}
      {(running || elapsed > 0) && <div className="elapsed">{running ? "Working" : "Finished"} · {formatTime(elapsed)}</div>}
    </aside>
  );
}

function formatTime(s) {
  const m = Math.floor(s / 60), r = s % 60;
  return m ? `${m}m ${String(r).padStart(2, "0")}s` : `${r}s`;
}

function App() {
  const [topic, setTopic] = useState("");
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState(EMPTY_STEPS);
  const [data, setData] = useState(EMPTY_DATA);
  const [tab, setTab] = useState("report");
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [started, setStarted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem("rd-theme") || ""; } catch (e) { return ""; }
  });
  const abortRef = useRef(null);

  useEffect(() => {
    if (theme) document.documentElement.setAttribute("data-theme", theme);
    else document.documentElement.removeAttribute("data-theme");
    try { theme ? localStorage.setItem("rd-theme", theme) : localStorage.removeItem("rd-theme"); } catch (e) {}
  }, [theme]);

  useEffect(() => {
    if (!running) return;
    const t0 = Date.now();
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(id);
  }, [running]);

  function toggleTheme() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark" ||
      (!theme && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setTheme(isDark ? "light" : "dark");
  }

  function handleEvent(event, payload) {
    if (event === "step") {
      setSteps(s => ({ ...s, [payload.step]: payload.status }));
    } else if (event === "result") {
      setData(d => ({ ...d, [payload.key]: payload.content }));
      if (payload.key === "report") setTab("report");
    } else if (event === "error") {
      setError(payload.message);
    }
  }

  async function run(e) {
    if (e) e.preventDefault();
    const t = topic.trim();
    if (!t || running) return;

    setError(""); setSteps(EMPTY_STEPS); setData(EMPTY_DATA);
    setElapsed(0); setTab("report"); setStarted(true); setRunning(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: t }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        let msg = `Server responded with ${res.status}.`;
        try { msg = (await res.json()).error || msg; } catch (_) {}
        throw new Error(msg);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const block = buf.slice(0, i);
          buf = buf.slice(i + 2);
          let event = "message", dataStr = "";
          block.split("\n").forEach(line => {
            if (line.startsWith("event:")) event = line.slice(6).trim();
            else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
          });
          if (dataStr) handleEvent(event, JSON.parse(dataStr));
        }
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message === "Failed to fetch"
          ? "Can't reach the server. Start it with `python server.py` and open http://127.0.0.1:8000."
          : err.message);
      }
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  }

  function stop() {
    if (abortRef.current) abortRef.current.abort();
    setSteps(s => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v === "running" ? "pending" : v])));
  }

  async function copyActive() {
    try {
      await navigator.clipboard.writeText(data[tab] || "");
      setCopied(true); setTimeout(() => setCopied(false), 1500);
    } catch (e) {}
  }

  function downloadReport() {
    const blob = new Blob([data.report], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (topic.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "report") + ".md";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const current = TABS.find(t => t.key === tab);
  const text = data[tab];
  const waitingFor = AGENTS.find(a => a.key === tab);

  return (
    <div className="shell">
      <div className="top">
        <div className="brand">Research Desk</div>
        <button className="icon-btn" onClick={toggleTheme} aria-label="Switch light or dark theme">Theme</button>
      </div>

      <section className="ask">
        <h1>What should the agents look into?</h1>
        <p>A search agent, a reader agent, a writer and a critic work through your topic in turn. A full run usually takes a few minutes.</p>
        <form className="askbar" onSubmit={run}>
          <input
            value={topic}
            onChange={e => setTopic(e.target.value)}
            placeholder="Enter a research topic"
            aria-label="Research topic"
            disabled={running}
            autoFocus
          />
          {running
            ? <button type="button" className="btn ghost" onClick={stop}>Stop</button>
            : <button type="submit" className="btn" disabled={!topic.trim()}>Start research</button>}
        </form>
        {!started && (
          <div className="examples">
            {EXAMPLES.map(x => <button key={x} className="chip" onClick={() => setTopic(x)}>{x}</button>)}
          </div>
        )}
        {error && <div className="error-box" role="alert"><strong>The run stopped</strong>{error}</div>}
      </section>

      {started && (
        <div className="work">
          <Trace steps={steps} elapsed={elapsed} running={running} />

          <div className="panel">
            <div className="tabs" role="tablist">
              {TABS.map(t => (
                <button key={t.key} role="tab" className="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>
                  {t.label}{data[t.key] && <span className="ready" aria-label="ready" />}
                </button>
              ))}
            </div>

            {text ? (
              <>
                <div className="toolbar">
                  <button className="btn ghost sm" onClick={copyActive}>{copied ? "Copied" : "Copy"}</button>
                  {tab === "report" && <button className="btn ghost sm" onClick={downloadReport}>Download .md</button>}
                </div>
                <div className="body">
                  <Markdown text={text} variant={current.style} />
                  {tab === "feedback" && <div className="feedback-note">This is the critic's review of the report, not part of the report itself.</div>}
                </div>
              </>
            ) : (
              <div className="waiting">
                <strong>{running ? `${waitingFor.name} is not done yet` : "Nothing here yet"}</strong>
                {running ? "This tab fills in as soon as the agent finishes." : "Run a topic to see results here."}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
