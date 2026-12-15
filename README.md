# PharmaComply AI

**An open-source, AI-powered pharmaceutical customer complaint management system** built by **BlockaBits Technologies Private Limited**.

PharmaComply AI streamlines pharmaceutical complaint intake, structured data extraction, triage, completeness checks, duplicate detection, root-cause hypothesis generation, CAPA draft recommendations, and QMS-style reporting using LLMs and agentic workflows—while keeping authorized human reviewers in control of all quality, safety, and regulatory decisions.

> [!IMPORTANT]
> **Human-in-the-Loop & Non-Validated Software Notice**
> PharmaComply AI is an open-source engineering and workflow-assistance project. **It is not a validated regulated pharmaceutical quality management system (QMS) or pharmacovigilance system.** AI outputs (extracted fields, classifications, completeness scores, root-cause hypotheses, CAPA suggestions, risk scores, and summaries) are draft aids only and must be reviewed and approved by qualified personnel. The system must never independently make final medical, regulatory, product-release, recall, causality, reportability, or complaint-closure decisions.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Features](#features)
- [Architecture](#architecture)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Local Installation & Setup](#local-installation--setup)
- [Environment Variables](#environment-variables)
- [Email Integration Configuration](#email-integration-configuration)
- [API Documentation](#api-documentation)
- [Screenshots & Demo](#screenshots--demo)
- [Testing & AI Evaluation](#testing--ai-evaluation)
- [Security, Privacy & Data Integrity](#security-privacy--data-integrity)
- [Known Limitations](#known-limitations)
- [MVP Roadmap](#mvp-roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Project Overview

Pharmaceutical complaint-handling teams receive unstructured customer reports via email, PDFs, Word documents, and web forms. PharmaComply AI assists teams across the complaint lifecycle:

- **Controlled Intake Principle**: An incoming email is **not** automatically treated as a complaint case. Every message is stored, parsed, and assessed before a human reviewer creates a new case, links it to an existing case, marks it as a non-complaint enquiry, or escalates potential safety-related signals.
- **Unified Processing**: Supports both IMAP email ingestion and manual document upload / pasted text intake.
- **Full Traceability**: Preserves original source files, message metadata, processing status, and audit events.

For full design requirements and milestone plans, see [PharmaComply_AI_Development_Specification.txt](./PharmaComply_AI_Development_Specification.txt).

---

## Features

### Implemented in Current Codebase
- **Authentication & Role-Based Access Control (RBAC)**: Token-based session auth (`/api/auth/login`, `/api/auth/logout`, `/api/auth/me`) with backend role checks (`Administrator`, `Complaint Coordinator`, `Quality Assurance`, `Investigator`, `Read-only Auditor`) and audit event logging.
- **IMAP Email Account Management & Sync**: Configure encrypted IMAP mailbox credentials, test connectivity, and sync incoming messages + attachments idempotently (`provider_message_id` and `Message-ID` deduplication) with thread grouping and raw `.eml` preservation.
- **Complaint Inbox API**: List inbox messages filtered by processing status, inspect full message metadata and attachments, mark messages as non-complaint, or link messages to existing complaint cases.
- **Automated Document & Text Extraction**: Upload `PDF`, `DOCX`, `TXT`, or `EML` files (up to 10 MB) or paste raw text; extracts structured complaint fields (`customerName`, `productName`, `productStrength`, `batchNumber`, `manufacturingDate`, `expiryDate`, `quantityAffected`, `complaintType`, `complaintDate`, `description`, `severity`, `priority`) via LangGraph + Groq (`llama-3.3-70b-versatile`).
- **Conversational AI Assistant**: Interactive chat panel in the UI that understands current complaint form state and proposes structured field updates alongside conversational guidance.
- **Complaint Intelligence Endpoints**:
  - **Completeness Check** (`/api/ai/completeness-check`): Evaluates missing/populated fields and computes a review score.
  - **Root-Cause Analysis** (`/api/ai/root-cause`): Suggests probable root-cause hypotheses for investigator review.
  - **Duplicate Detection** (`/api/ai/duplicate-check`): Compares against stored complaints to surface potential duplicates.
  - **CAPA Recommendations** (`/api/ai/capa`): Generates draft Corrective and Preventive Action suggestions.
  - **Risk Classification** (`/api/ai/risk-classify`): Produces multi-dimensional AI risk triage breakdowns.
  - **QMS Summary** (`/api/ai/summarize`): Generates a structured QMS-style draft summary.
- **Complaint Form & Dashboard UI**: React 19 single-page application for reviewing/editing extracted fields, interacting with the AI assistant, saving complaints, and viewing persisted complaints on the dashboard.

### Planned in Specification (MVP Phases)
- Full Inbox, Investigation Workspace, CAPA Tracking, and Admin Settings UI pages in the React frontend.
- Background asynchronous sync/AI workers using **Redis** + **Celery** (or equivalent) and **Alembic** database migrations.
- Outbound human-approved "Request Missing Information" email workflow, Gmail API / Microsoft Graph adapters, and OCR for scanned PDFs/images.
- Dedicated automated test suite, AI evaluation benchmark, and Docker Compose setup.

---

## Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend (React 19 + Vite + Redux Toolkit)"]
        UI_Form["Complaint Intake & Form"]
        UI_Chat["Conversational AI Assistant"]
        UI_Dash["Dashboard"]
    end

    subgraph API["Backend (FastAPI)"]
        Auth["Auth & RBAC\n(/api/auth/*)"]
        InboxAPI["IMAP & Inbox API\n(/api/email-accounts, /api/inbox/*)"]
        ComplaintAPI["Complaints API\n(/api/extract, /api/complaints)"]
        AI_API["AI Endpoints\n(/api/chat, /api/ai/*)"]
    end

    subgraph Processing["Parsing & Agentic AI"]
        Parser["Document & Email Parser\n(PyMuPDF, python-docx, email)"]
        Graph["LangGraph Workflow\n(extract -> assess)"]
        LLM["Groq API\n(llama-3.3-70b-versatile)"]
    end

    subgraph Storage["Persistence"]
        DB[("Database\nSQLite (dev) / PostgreSQL")]
        FS["Local File Storage\n(./storage/emails/)"]
        IMAP["External IMAP Mailbox"]
    end

    Client --> API
    InboxAPI <--> IMAP
    InboxAPI --> FS
    InboxAPI --> DB
    Auth --> DB
    ComplaintAPI --> Parser --> Graph --> LLM
    AI_API --> LLM
    ComplaintAPI --> DB
```

---

## Technology Stack

### Frontend (`/frontend`)
- **React** (`^19.2.8`) & **TypeScript** (`~6.0.2`)
- **Vite** (`^8.2.0`)
- **Redux Toolkit** (`^2.12.0`) & **React Redux** (`^9.3.0`)
- **React Router DOM** (`^7.18.2`)
- **Lucide React** (`^1.28.0`) for icons
- **React Markdown** (`^10.1.0`) & **remark-gfm** (`^4.0.1`)

### Backend (`/backend`)
- **Python 3** & **FastAPI** (`0.141.1`) + **Uvicorn** (`0.52.1`)
- **SQLAlchemy** (`2.0.51`) & **Pydantic** (`2.13.4`)
- **LangGraph** (`1.2.10`), **LangChain Core** (`1.5.3`), **LangChain Groq** (`1.1.3`), **Groq** (`0.37.1`) — default model: `llama-3.3-70b-versatile`
- **PyMuPDF** (`1.28.0`), **python-docx** (`1.2.0`), & Python standard `email`/`imaplib` for document and MIME parsing
- **SQLite** (default local dev via `DATABASE_URL`) / **PostgreSQL** (`psycopg2-binary==2.9.12`)

---

## Project Structure

```text
PharmaComply_AI/
├── backend/
│   ├── agent/
│   │   ├── graph.py          # LangGraph workflow (extract -> assess)
│   │   ├── nodes.py          # Extraction, risk, completeness, RCA, duplicate, CAPA, summary nodes
│   │   └── state.py          # GraphState definition
│   ├── api/
│   │   └── routes.py         # REST API routes (auth, email, inbox, extract, chat, complaints, AI)
│   ├── core/
│   │   ├── database.py       # SQLAlchemy engine, SessionLocal, Base, get_db
│   │   └── security.py       # PBKDF2 password hashing, session tokens, Fernet secret encryption, RBAC
│   ├── models/
│   │   ├── orm.py            # SQLAlchemy models (Organization, User, Role, EmailAccount, IncomingMessage, etc.)
│   │   └── schemas.py        # Pydantic request/response schemas
│   ├── main.py               # FastAPI app entrypoint, CORS setup, local demo seeding
│   └── requirements.txt      # Pinned Python dependencies
├── frontend/
│   ├── src/
│   │   ├── components/       # AIAssistant, ComplaintForm, Dashboard, Header, Layout, LeftPanel
│   │   ├── store/            # Redux store, assistantSlice, formSlice
│   │   ├── App.tsx           # Router & top-level layout
│   │   └── main.tsx          # React entrypoint
│   └── package.json
├── PharmaComply_AI_Development_Specification.txt
├── .gitignore
└── README.md
```

---

## Local Installation & Setup

### Prerequisites

- **Node.js** v18+ (and `npm`)
- **Python** 3.10+ (3.12 recommended)
- **Groq API Key** from [Groq Console](https://console.groq.com/keys)
- *(Optional for production-like DB)* **PostgreSQL**

### 1. Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create and activate a virtual environment:
   ```bash
   python -m venv venv
   # Windows (PowerShell)
   .\venv\Scripts\Activate.ps1
   # macOS / Linux
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
   > **Note:** `backend/core/security.py` uses `cryptography.fernet.Fernet` to encrypt stored IMAP credentials. If `cryptography` is not already installed in your environment via transitive dependencies, install it with `pip install cryptography`.
4. Create `backend/.env` with your environment variables (see [Environment Variables](#environment-variables)).
5. Start the FastAPI server:
   ```bash
   python main.py
   # or
   uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```
   - API base URL: `http://localhost:8000`
   - Interactive Swagger docs: `http://localhost:8000/docs`

   On startup, `main.py` initializes database tables and seeds a local demo organization (`Local PharmaComply Organization`), the 5 RBAC roles, and a local administrator account:
   - **Email**: `admin@pharmacomply.local`
   - **Password**: `ChangeMe123!` *(local development only — change immediately in any shared or deployed environment)*

### 2. Frontend Setup

1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   - Frontend URL: `http://localhost:5173`
   - Useful scripts: `npm run build` (TypeScript check + production build), `npm run lint` (`oxlint`).

---

## Environment Variables

Create `backend/.env` (never commit `.env` files or real credentials):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GROQ_API_KEY` | **Yes** | — | API key for Groq LLM inference (`llama-3.3-70b-versatile`). |
| `APP_SECRET_KEY` | Recommended | `development-only-secret-change-me` | Secret used to derive the Fernet encryption key for IMAP mailbox credentials. **Must be set to a strong random secret in non-dev environments.** |
| `DATABASE_URL` | No | `sqlite:///./pharmacomply.db` | SQLAlchemy connection string. Example for PostgreSQL: `postgresql+psycopg2://user:password@localhost:5432/pharmacomply` |

Example `backend/.env`:
```env
GROQ_API_KEY=your_groq_api_key_here
APP_SECRET_KEY=replace_with_a_long_random_secret
DATABASE_URL=sqlite:///./pharmacomply.db
```

---

## Email Integration Configuration

PharmaComply AI uses a generic **IMAP** connector (`imaplib`) for email intake:

1. Authenticate as an `Administrator` via `POST /api/auth/login` to obtain a bearer token.
2. Register a mailbox via `POST /api/email-accounts`:
   ```json
   {
     "name": "Quality Complaints Inbox",
     "mailbox_address": "complaints@example.com",
     "imap_host": "imap.example.com",
     "imap_port": 993,
     "username": "complaints@example.com",
     "password": "app-specific-password",
     "use_ssl": true,
     "sync_enabled": true,
     "poll_interval_seconds": 120
   }
   ```
3. Verify connectivity with `POST /api/email-accounts/{account_id}/test`.
4. Trigger a sync with `POST /api/email-accounts/{account_id}/sync` (requires `Complaint Coordinator` or `Administrator` role).

**Sync behavior:**
- Fetches up to the latest 50 UIDs from `INBOX` per sync call.
- Deduplicates messages using `provider_message_id` (`<account_id>:<uid>`) and RFC `Message-ID`.
- Preserves raw `.eml` files and sanitized attachments under `backend/storage/emails/<incoming_message_id>/` with SHA-256 checksums.
- Does not delete or modify messages in the source IMAP mailbox.

---

## API Documentation

Interactive OpenAPI documentation is available at `http://localhost:8000/docs` when the backend is running. All routes are prefixed with `/api`.

### Authentication
| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Public | Authenticate with email/password and receive bearer token. |
| `POST` | `/api/auth/logout` | Authenticated | Invalidate current session token. |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile and assigned roles. |

### Email Accounts & Complaint Inbox
| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/email-accounts` | Authenticated | List configured IMAP accounts for the organization. |
| `POST` | `/api/email-accounts` | `Administrator` | Create an IMAP email account (encrypts credentials). |
| `POST` | `/api/email-accounts/{account_id}/test` | `Administrator` | Test IMAP connectivity and login. |
| `POST` | `/api/email-accounts/{account_id}/sync` | `Complaint Coordinator`, `Administrator` | Sync emails and attachments into the Complaint Inbox. |
| `GET` | `/api/inbox/messages` | Authenticated | List inbox messages (optional `?status=` filter). |
| `GET` | `/api/inbox/messages/{message_id}` | Authenticated | Get full email headers, body, and attachment metadata. |
| `POST` | `/api/inbox/messages/{message_id}/mark-non-complaint` | `Complaint Coordinator`, `Administrator` | Mark a message as `Non-Complaint` with an audit reason. |
| `POST` | `/api/inbox/messages/{message_id}/link-case` | `Complaint Coordinator`, `Administrator` | Link a message to an existing complaint case ID. |

### Manual Intake, Complaints & AI Intelligence
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/extract` | Upload a file (`PDF`, `DOCX`, `TXT`, `EML`, max 10 MB) or submit pasted `text` to extract complaint fields and identify missing fields. |
| `POST` | `/api/chat` | Conversational AI assistant returning `{ response, updates }` for interactive complaint form updates. |
| `POST` | `/api/complaints` | Persist a reviewed complaint record. |
| `GET` | `/api/complaints` | List saved complaints (ordered newest first). |
| `POST` | `/api/ai/completeness-check` | Evaluate complaint data completeness and return per-field status + score. |
| `POST` | `/api/ai/root-cause` | Generate probable root-cause hypotheses. |
| `POST` | `/api/ai/duplicate-check` | Compare complaint data against existing complaints for potential duplicates. |
| `POST` | `/api/ai/capa` | Generate draft Corrective and Preventive Action (CAPA) recommendations. |
| `POST` | `/api/ai/summarize` | Generate a draft QMS-style complaint summary. |
| `POST` | `/api/ai/risk-classify` | Perform multi-dimensional AI risk classification. |

---

## Screenshots & Demo

Demo screenshots and walkthrough media are not yet committed to the repository. As UI modules (Inbox, Investigation Workspace, CAPA Tracking, and Dashboard) are completed, screenshots will be added under `docs/screenshots/`.

---

## Testing & AI Evaluation

Automated backend/frontend test suites and AI evaluation benchmarks are specified in Section 14 of [PharmaComply_AI_Development_Specification.txt](./PharmaComply_AI_Development_Specification.txt) and are planned for upcoming milestones.

Planned test coverage includes:
- **Backend tests**: API validation, RBAC enforcement, plain-text/HTML/multipart email parsing, attachment validation, IMAP sync idempotency, case lifecycle transitions, and audit logging.
- **AI evaluation**: Field-level extraction accuracy, classification precision/recall, completeness consistency, duplicate detection recall/precision, hallucination review, and prompt-injection resistance using synthetic (non-PHI/non-PII) fixtures.

In the meantime, you can verify the frontend build and linter locally:
```bash
cd frontend
npm run lint
npm run build
```

---

## Security, Privacy & Data Integrity

- **Secrets Management**: Store `GROQ_API_KEY` and `APP_SECRET_KEY` in environment variables or a secret manager; never commit `.env` files or credentials.
- **Password & Session Security**: Passwords are hashed using PBKDF2-HMAC-SHA256 (200,000 iterations) with per-user salts; session tokens are stored hashed (`SHA-256`) with 12-hour expiration.
- **IMAP Credential Protection**: Mailbox passwords are encrypted at rest with Fernet symmetric encryption derived from `APP_SECRET_KEY`.
- **Untrusted Input Handling**: Customer emails, attachments, and uploaded documents (10 MB limit, filename sanitization) must be treated as untrusted data; never execute macros/scripts or allow document text to override authorization or system instructions.
- **No Real Patient/Customer Data in Dev**: Use synthetic test data only during development and evaluation.
- **Auditability**: Auth, mailbox, and inbox triage actions write records to `audit_events`. For regulated GxP / 21 CFR Part 11 environments, independent computer system validation (CSV), tamper-evident storage, electronic signatures, and organizational SOPs would be required.

---

## Known Limitations

- **Not a Validated QMS / Pharmacovigilance System**: Does not provide out-of-the-box regulatory compliance (e.g., FDA 21 CFR Part 11, EU Annex 11, GxP validation).
- **LLM Accuracy & Determinism**: AI extraction, root-cause hypotheses, risk scores, and CAPA drafts can omit details or produce plausible inaccuracies; human verification against source documents is mandatory.
- **Frontend Coverage**: Currently, the React UI covers the manual complaint intake form, conversational AI assistant, and complaints dashboard. Login, Inbox, Investigation, and CAPA management UI views are currently backend/spec-stage and not yet wired into the frontend.
- **Synchronous Processing & Auth Gaps on Legacy Endpoints**: Long-running LLM calls and IMAP sync currently run in HTTP request handlers rather than a Redis/Celery background queue, and `/api/extract`, `/api/chat`, `/api/complaints`, and `/api/ai/*` routes are not yet gated behind `get_current_user`.
- **Schema Management**: Tables are currently created via `Base.metadata.create_all()` on startup rather than Alembic versioned migrations.
- **IMAP Sync Scope**: Sync currently reads up to the latest 50 UIDs from `INBOX` on manual trigger (`POST /api/email-accounts/{id}/sync`); scheduled background polling is not yet active.
- **OCR Not Yet Included**: Scanned image-only PDFs and image attachments are not OCR-parsed yet.

---

## MVP Roadmap

1. **Phase 1 — Foundation**: Auth UI, normalized complaint case CRUD, Alembic migrations, and persisted dashboard metrics.
2. **Phase 2 — Complaint Inbox**: Background IMAP polling worker (Redis/Celery), unified inbox UI, message detail & attachment preview, and retry handling.
3. **Phase 3 — AI Intake**: Connect inbox ingestion to the LangGraph extraction/classification/completeness pipeline with safety-signal escalation queues.
4. **Phase 4 — Complaint Intelligence**: Investigation workspace, human-approved root cause & CAPA tracking, historical RAG retrieval, and QMS reporting.
5. **Phase 5 — Hardening & Release**: Automated pytest + AI evaluation suites, Docker Compose, synthetic fixtures, and `LICENSE` / `CONTRIBUTING.md` additions.

---

## Contributing

Contributions are welcome! To contribute to PharmaComply AI:

1. Fork the repository and create a feature branch from `main`.
2. Review [PharmaComply_AI_Development_Specification.txt](./PharmaComply_AI_Development_Specification.txt) to align with architectural boundaries and safety guidelines.
3. Keep frontend, API routes, business logic, email connectors, and LangGraph AI nodes modular.
4. Never include real patient, customer, or proprietary data in fixtures, tests, or pull requests.
5. Run `npm run lint` and `npm run build` in `frontend/` and verify backend endpoints before opening a pull request.
6. Open a pull request describing your changes, test steps, and any new environment variables.

---

## License

This project is open-source software licensed under the **MIT License**. See the specification and repository metadata for license terms.
