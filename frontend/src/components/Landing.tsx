import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bot,
  Check,
  ClipboardCheck,
  Copy,
  FileCheck2,
  FileSearch,
  Inbox,
  Layers3,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Upload,
} from 'lucide-react';
import './Landing.css';

const Github = ({ size = 18 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
    <path d="M9 18c-4.51 2-5-2-7-2" />
  </svg>
);

const REPO_URL = 'https://github.com/AkhilllYadav02/PharmaComply_AI';
const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;

const QUICKSTART_SNIPPET = `git clone ${REPO_URL}.git
cd PharmaComply_AI
cp .env.example .env
docker compose up --build -d`;

const workflowSteps = [
  {
    number: '01',
    icon: Inbox,
    title: 'Controlled intake',
    text: 'Capture IMAP emails, PDFs, Word documents, text files, and manual entries in a single traceable queue before opening a case.',
  },
  {
    number: '02',
    icon: Sparkles,
    title: 'AI-assisted extraction',
    text: 'Parse product strength, batch numbers, dates, and complaint descriptions via LangGraph and highlight missing fields for review.',
  },
  {
    number: '03',
    icon: ShieldCheck,
    title: 'Human sign-off',
    text: 'Keep qualified QA and safety personnel in control of severity classification, CAPA approval, and final regulatory decisions.',
  },
];

const capabilities = [
  {
    icon: FileSearch,
    title: 'Document & Email Extraction',
    text: 'Upload PDF, DOCX, TXT, or EML files up to 10 MB or paste raw text to populate structured complaint fields.',
  },
  {
    icon: ClipboardCheck,
    title: 'Completeness & Duplicate Check',
    text: 'Score missing intake fields automatically and compare incoming reports against stored complaints to surface potential duplicates.',
  },
  {
    icon: Bot,
    title: 'Root-Cause & CAPA Drafts',
    text: 'Generate probable root-cause hypotheses, investigation areas, and structured corrective/preventive action drafts.',
  },
  {
    icon: ShieldAlert,
    title: 'Risk Triage & QMS Summary',
    text: 'Assess patient safety, regulatory, and business impact dimensions with recommended response timelines and QMS summaries.',
  },
  {
    icon: Mail,
    title: 'IMAP Complaint Inbox',
    text: 'Encrypt mailbox credentials with Fernet, sync incoming threads idempotently, and preserve raw .eml files with SHA-256 hashes.',
  },
  {
    icon: Lock,
    title: 'RBAC & Audit Logging',
    text: 'Enforce role-based permissions across 5 QMS roles with PBKDF2 password hashing and audit event records.',
  },
];

export const Landing = () => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(QUICKSTART_SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-nav">
          <Link to="/" className="landing-brand" aria-label="PharmaComply AI home">
            <span className="landing-brand-mark"><Activity size={20} /></span>
            <span>PharmaComply <strong>AI</strong></span>
          </Link>
          <nav className="landing-links" aria-label="Main navigation">
            <a href="#platform">Platform</a>
            <a href="#workflow">Workflow</a>
            <a href="#capabilities">Capabilities</a>
            <a href="#open-source">Open source</a>
          </nav>
          <div className="landing-actions">
            <a
              className="landing-github"
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="View PharmaComply AI on GitHub"
            >
              <Github size={18} />
              <span>GitHub</span>
            </a>
            <Link className="landing-login" to="/login">Sign in <ArrowRight size={16} /></Link>
          </div>
        </div>
      </header>

      <main>
        <section className="landing-hero" id="platform">
          <div className="hero-copy">
            <div className="hero-eyebrow"><span className="status-dot" /> Open-source · MIT License</div>
            <h1>Turn complaint chaos into <em>review-ready cases.</em></h1>
            <p className="hero-description">
              An open-source, AI-powered pharmaceutical complaint management workspace that helps QA teams
              extract, triage, assess, and trace customer reports—with qualified humans in control.
            </p>
            <div className="hero-buttons">
              <Link className="primary-button" to="/login">
                Open workspace <ArrowRight size={18} />
              </Link>
              <a
                className="secondary-button"
                href={REPO_URL}
                target="_blank"
                rel="noreferrer"
              >
                <Github size={18} /> View on GitHub
              </a>
            </div>
            <p className="human-loop-note">
              <ShieldCheck size={16} />
              Draft intelligence only — not a validated QMS or pharmacovigilance system.
            </p>
          </div>

          <div className="hero-product" aria-label="PharmaComply AI interface preview">
            <div className="product-glow" />
            <div className="product-window">
              <div className="window-bar">
                <div className="window-brand">
                  <span><Activity size={14} /></span>
                  <strong>PharmaComply AI</strong>
                </div>
                <div className="window-meta">Complaint intake</div>
              </div>
              <div className="product-body">
                <aside className="product-rail">
                  <span className="rail-active"><FileCheck2 size={16} /></span>
                  <span><Inbox size={16} /></span>
                  <span><Bot size={16} /></span>
                  <span><Layers3 size={16} /></span>
                </aside>
                <div className="intake-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="panel-kicker">NEW COMPLAINT</span>
                      <h3>Customer report</h3>
                    </div>
                    <span className="draft-badge">Ready for review</span>
                  </div>
                  <div className="source-card">
                    <span className="source-icon"><Upload size={16} /></span>
                    <div>
                      <strong>customer-email.eml</strong>
                      <small>Source document · 142 KB</small>
                    </div>
                    <span className="processed">Processed</span>
                  </div>
                  <div className="form-preview">
                    <label>
                      <span>Customer name</span>
                      <div>Maria Santos</div>
                    </label>
                    <label>
                      <span>Product</span>
                      <div>Cardiva 10 mg</div>
                    </label>
                    <label>
                      <span>Batch number</span>
                      <div>BT-24018</div>
                    </label>
                    <label>
                      <span>Complaint type</span>
                      <div>Packaging defect</div>
                    </label>
                  </div>
                  <div className="missing-callout">
                    <span><Sparkles size={15} /></span>
                    <div><strong>3 fields need review</strong><small>Expiry date, quantity affected, complaint date</small></div>
                  </div>
                </div>
                <aside className="assistant-panel">
                  <div className="assistant-header">
                    <span><Bot size={15} /></span>
                    <strong>AI assistant</strong>
                    <span className="online-dot" />
                  </div>
                  <div className="assistant-message">
                    I found a likely packaging defect and extracted the available batch details.
                  </div>
                  <div className="suggestion-card">
                    <span>Suggested update</span>
                    <strong>Severity: Medium</strong>
                    <small>Review required</small>
                  </div>
                  <div className="assistant-input">Ask about this complaint...</div>
                </aside>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-proof" aria-label="Project capabilities">
          <div><strong>PDF · DOCX · TXT · EML</strong><span>Unified intake up to 10 MB</span></div>
          <div><strong>LangGraph + Groq</strong><span>Structured extraction &amp; triage</span></div>
          <div><strong>RBAC + Audit Log</strong><span>5 roles &amp; encrypted IMAP</span></div>
          <div><strong>MIT Licensed</strong><span>Docker Compose self-hosting</span></div>
        </section>

        <section className="workflow-section" id="workflow">
          <div className="section-heading">
            <span>ONE CONTROLLED WORKFLOW</span>
            <h2>From first report to review-ready record.</h2>
            <p>Reduce manual transcription while preserving source evidence, traceability, and reviewer authority.</p>
          </div>
          <div className="workflow-grid">
            {workflowSteps.map((step) => {
              const Icon = step.icon;
              return (
                <article className="workflow-card" key={step.number}>
                  <div className="workflow-card-top">
                    <span className="workflow-icon"><Icon size={22} /></span>
                    <span className="workflow-number">{step.number}</span>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="capabilities-section" id="capabilities">
          <div className="capabilities-inner">
            <div className="section-heading">
              <span>BUILT-IN INTELLIGENCE &amp; GOVERNANCE</span>
              <h2>Everything reviewers need in one workspace.</h2>
              <p>Modular AI copilot tools paired with controlled email ingestion and role-based access control.</p>
            </div>
            <div className="capabilities-grid">
              {capabilities.map((item) => {
                const Icon = item.icon;
                return (
                  <article className="capability-card" key={item.title}>
                    <span className="capability-icon"><Icon size={20} /></span>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="open-source-section" id="open-source">
          <div className="open-copy">
            <span className="open-eyebrow"><Github size={16} /> OPEN SOURCE · MIT LICENSE</span>
            <h2>Self-host in minutes. Inspect every line.</h2>
            <p>
              Fork the repository, inspect the LangGraph workflows, swap in your own `.env` credentials,
              and run the full React + FastAPI + PostgreSQL stack with Docker Compose.
            </p>
            <div className="quickstart-box">
              <div className="quickstart-bar">
                <span><Terminal size={14} /> Quick start</span>
                <button type="button" onClick={handleCopy} className="copy-snippet-btn">
                  {copied ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
                </button>
              </div>
              <pre><code>{QUICKSTART_SNIPPET}</code></pre>
            </div>
            <div className="open-actions">
              <a
                className="open-button"
                href={REPO_URL}
                target="_blank"
                rel="noreferrer"
              >
                Explore the repository <ArrowRight size={18} />
              </a>
              <Link className="secondary-button open-login-btn" to="/login">
                Launch sign-in
              </Link>
            </div>
          </div>
          <div className="open-right-col">
            <div className="stack-card">
              <div className="stack-row"><span>Frontend</span><strong>React 19 · TypeScript · Vite</strong></div>
              <div className="stack-row"><span>Backend</span><strong>FastAPI · SQLAlchemy · Alembic</strong></div>
              <div className="stack-row"><span>AI workflows</span><strong>LangGraph · Groq (llama-3.3-70b)</strong></div>
              <div className="stack-row"><span>Storage &amp; Queue</span><strong>PostgreSQL · Redis · IMAP</strong></div>
              <div className="stack-row"><span>Deployment</span><strong>Docker Compose · Nginx</strong></div>
            </div>
            <div className="compliance-banner">
              <ShieldCheck size={18} />
              <div>
                <strong>Human-in-the-loop notice</strong>
                <p>
                  PharmaComply AI is an engineering and workflow-assistance project—not a validated regulated
                  QMS or pharmacovigilance system. Qualified personnel must approve all quality, safety, and
                  regulatory decisions.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <Link to="/" className="landing-brand footer-brand">
          <span className="landing-brand-mark"><Activity size={18} /></span>
          <span>PharmaComply <strong>AI</strong></span>
        </Link>
        <p>Open-source pharmaceutical complaint workflow assistance · MIT License</p>
        <div className="footer-links">
          <Link to="/login">Sign in</Link>
          <a href={LICENSE_URL} target="_blank" rel="noreferrer">MIT License</a>
          <a href={REPO_URL} target="_blank" rel="noreferrer">GitHub</a>
        </div>
      </footer>
    </div>
  );
};
