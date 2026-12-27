import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Moon,
  Sigma,
  Sun,
  Terminal,
  Upload,
} from 'lucide-react';
import { exportNomenclatureLatex, runSymbolLintAudit } from './lib/crossRefAudit';
import { CLEAN_BIB, CLEAN_LATEX, FLAWED_LATEX, SAMPLE_BIB } from './lib/sampleLatex';

type Tab = 'ledger' | 'acronyms' | 'export';
const THEME_KEY = 'symbollint_theme_v1';

function downloadText(text: string, name: string) {
  const blob = new Blob([text], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [tab, setTab] = useState<Tab>('ledger');
  const [tex, setTex] = useState(FLAWED_LATEX);
  const [bib, setBib] = useState(SAMPLE_BIB);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const report = useMemo(() => runSymbolLintAudit(tex, bib), [tex, bib]);
  const nomTex = useMemo(() => exportNomenclatureLatex(report.symbols), [report.symbols]);

  const handleCopy = async (txt: string) => {
    await navigator.clipboard.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">SL</div>
          <div>
            <div className="brand-name">SymbolLint</div>
            <div className="brand-sub">LaTeX Notation, Acronym &amp; Ref Ledger</div>
          </div>
        </div>
        <nav className="main-nav" aria-label="Primary navigation">
          <button type="button" className={tab === 'ledger' ? 'active' : ''} onClick={() => setTab('ledger')}>
            <Sigma size={14} /> Symbol Ledger ({report.symbols.length})
            {report.issues.length > 0 && <span className="nav-badge">{report.issues.length}</span>}
          </button>
          <button type="button" className={tab === 'acronyms' ? 'active' : ''} onClick={() => setTab('acronyms')}>
            <BookOpen size={14} /> Acronyms &amp; Refs ({report.acronyms.length})
          </button>
          <button type="button" className={tab === 'export' ? 'active' : ''} onClick={() => setTab('export')}>
            <Terminal size={14} /> Nomenclature &amp; CLI
          </button>
        </nav>
        <div className="topbar-actions">
          <button
            type="button"
            className="btn small hide-xs"
            onClick={() => {
              const goingClean = tex !== CLEAN_LATEX;
              setTex(goingClean ? CLEAN_LATEX : FLAWED_LATEX);
              setBib(goingClean ? CLEAN_BIB : SAMPLE_BIB);
            }}
          >
            <CheckCircle2 size={13} /> {tex === CLEAN_LATEX ? 'Flawed Demo' : 'Clean Demo'}
          </button>
          <input ref={fileRef} type="file" hidden accept=".tex,.bib,.txt" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const content = await f.text(); if (f.name.endsWith('.bib')) setBib(content); else setTex(content); }} />
          <button type="button" className="btn small primary" onClick={() => fileRef.current?.click()}>
            <Upload size={13} /> <span className="hide-xs">Load .tex / .bib</span>
          </button>
          <button type="button" className="icon-btn" aria-label="Toggle light and dark theme" onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}>
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </div>
      </header>

      <main className="main-content">
        <section className="kpi-row">
          <div className="kpi-card">
            <div className="kpi-label">Notation Verdict</div>
            <div className={`kpi-value ${report.verdict.toLowerCase()}`}>{report.verdict} · {report.score}/100</div>
            <div className="kpi-note">{report.failCount} fail · {report.warnCount} warn</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Math Symbols</div>
            <div className="kpi-value">{report.symbols.length}</div>
            <div className="kpi-note">Tracked by first appearance</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Acronyms</div>
            <div className="kpi-value">{report.acronyms.length}</div>
            <div className="kpi-note">Order, duplicate &amp; reuse checks</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Labels &amp; Macros</div>
            <div className="kpi-value">{report.labelsCount} / {report.macrosCount}</div>
            <div className="kpi-note">Cross-refs &amp; orphan commands</div>
          </div>
        </section>

        {tab === 'ledger' && (
          <div className="grid-side">
            <section className="card">
              <div className="card-head">
                <h2 className="card-title">LaTeX Source (.tex)</h2>
              </div>
              <textarea className="textarea" value={tex} onChange={(e) => setTex(e.target.value)} aria-label="LaTeX source" />
              <div className="card-head" style={{ marginTop: '12px', marginBottom: '6px' }}>
                <h2 className="card-title" style={{ fontSize: '13.5px' }}>Optional Bibliography (.bib)</h2>
              </div>
              <textarea className="textarea" style={{ minHeight: '110px' }} value={bib} onChange={(e) => setBib(e.target.value)} aria-label="BibTeX source" />
            </section>

            <section className="card">
              <div className="card-head">
                <h2 className="card-title"><AlertTriangle size={15} /> Lint Diagnostics ({report.issues.length})</h2>
              </div>
              {report.issues.length === 0 ? (
                <div className="issue-item pass"><div className="issue-head">Zero notation, acronym, cross-ref, or macro issues.</div></div>
              ) : (
                <div className="issue-list">
                  {report.issues.map((iss, idx) => (
                    <div key={idx} className={`issue-item ${iss.severity}`}>
                      <div className="issue-head">
                        <span><span className={`pill ${iss.severity}`}>{iss.ruleId}</span> L{iss.line}</span>
                        <span className="pill info">{iss.category.toUpperCase()}</span>
                      </div>
                      <div className="issue-body">{iss.message}</div>
                      <div className="muted" style={{ marginTop: '3px' }}><strong>Fix:</strong> {iss.fix}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'acronyms' && (
          <div className="grid-side">
            <section className="card">
              <div className="card-head"><h2 className="card-title">Symbol Occurrence Ledger</h2></div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Symbol</th><th>Variants</th><th>First Seen</th><th>Count</th><th>Defined Cue</th></tr></thead>
                  <tbody>
                    {report.symbols.map((s) => (
                      <tr key={s.baseSymbol}>
                        <td className="mono"><strong>{s.baseSymbol}</strong></td>
                        <td className="mono">{s.variants.join(', ')}</td>
                        <td className="muted">{s.firstSection} (L{s.firstLine})</td>
                        <td className="mono">{s.count}</td>
                        <td><span className={`pill ${s.definedCue ? 'pass' : 'warn'}`}>{s.definedCue ? 'YES' : 'MISSING'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="card">
              <div className="card-head"><h2 className="card-title">Acronym Lifecycle Table</h2></div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Acronym</th><th>First Use</th><th>Defined</th><th>Uses</th></tr></thead>
                  <tbody>
                    {report.acronyms.map((a) => (
                      <tr key={a.acronym}>
                        <td className="mono"><strong>{a.acronym}</strong></td>
                        <td className="mono">L{a.firstUseLine}</td>
                        <td className="mono">{a.definitionLine ? `L${a.definitionLine}` : 'NO'}</td>
                        <td className="mono">{a.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'export' && (
          <div className="grid-side">
            <section className="card">
              <div className="card-head">
                <h2 className="card-title">Auto-Generated LaTeX Table of Notation</h2>
                <div className="row-actions">
                  <button type="button" className="btn small" onClick={() => void handleCopy(nomTex)}>
                    {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button type="button" className="btn small primary" onClick={() => downloadText(nomTex, 'nomenclature_table.tex')}>
                    <Download size={13} /> Save .tex
                  </button>
                </div>
              </div>
              <pre className="code-pre">{nomTex}</pre>
            </section>
            <section className="card">
              <div className="card-head"><h2 className="card-title"><Terminal size={15} /> Node CLI Usage</h2></div>
              <pre className="code-pre">{`# Audit LaTeX symbols, acronyms, refs & BibTeX
node bin/symbollint.mjs check main.tex --bib refs.bib

# Export JSON and gate CI on broken refs / style clashes
node bin/symbollint.mjs check main.tex --format json --fail-on fail`}</pre>
            </section>
          </div>
        )}
      </main>

      <footer className="footer-note">
        SymbolLint · 100% non-AI, browser-local &amp; offline-capable deterministic LaTeX auditor.
      </footer>
    </div>
  );
}

export default App;
