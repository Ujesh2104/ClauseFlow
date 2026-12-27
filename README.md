# ClauseFlow — AI-Powered Enterprise Contract Lifecycle Management (CLM)

**Draft, analyze, negotiate, approve, and audit enterprise agreements in one dark-mode AI workspace.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-clause--flow--chi.vercel.app-880826?style=for-the-badge&logo=vercel&logoColor=white)](https://clause-flow-chi.vercel.app/)
[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-316192?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Temurin%2021-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com/)
[![Render](https://img.shields.io/badge/Deployed%20on-Render-46E3B7?style=for-the-badge&logo=render&logoColor=000000)](https://render.com/)

**Live Demo:** [https://clause-flow-chi.vercel.app/](https://clause-flow-chi.vercel.app/)

---

## Overview

ClauseFlow eliminates the fragmentation of spreadsheets, email threads, and static PDFs across legal and revenue teams. Built on a refined dark-mode editorial interface (`#0A0A0A` obsidian surfaces paired with `#880826` crimson accents, `Instrument Serif` display headings, and `Plus Jakarta Sans` UI typography), it unifies contract authoring, multi-stage approvals, version redlining, renewal tracking, and **ClauseFlow AI Engine** legal analysis behind role-based security.

---

## Key Features

### Contract Lens (AI Intelligence & Policy Review)

| Module | Capability |
| :--- | :--- |
| **RiskLens** | Scores contract exposure (`0–100`) and classifies clauses into High, Medium, and Low risk tiers with actionable explanations. |
| **RuleGuard** | Evaluates agreements against configurable corporate playbook guardrails (payment windows, liability caps, termination notice). |
| **PlainSpeak** | Translates dense legal clauses into clear, plain-English summaries for faster stakeholder sign-off. |
| **AskClause** | Multi-turn conversational AI assistant grounded in contract metadata and numbered clause citations. |
| **RedlineSync** | Generates suggested redlines and computes word- and line-level comparisons across contract versions. |

### Contract Bridge (Execution & Integrations)

| Module | Capability |
| :--- | :--- |
| **SignFlow** | Tracks outbound e-signature requests, signer statuses, and execution timestamps per agreement. |
| **DealLink** | Connects commercial contract records with upstream CRM deal IDs, sources, and deal values. |
| **HookPoint** | Registers and tests outbound webhook endpoints for lifecycle event notifications (`CREATED`, `APPROVED`, `EXECUTED`). |

### Contract Pulse, Vault & Governance

| Module | Capability |
| :--- | :--- |
| **Contract Tailoring & SnapTrail** | Rewrites high- and medium-risk clauses into balanced, ready-to-paste legal text alongside immutable version snapshots (`v1`, `v2`, ...) and one-click restore. |
| **ClauseVault & ClauseTree** | Centralized searchable contract repository, reusable clause library, and parent-child agreement hierarchy visualization. |
| **FlowGate & RenewRadar** | Enforced `Draft → In Review → Approved → Executed` approval transitions plus automated `30d / 60d / 90d` renewal countdowns and reminders. |
| **RoleKey, PulseBoard & TrustLog** | JWT + HttpOnly cookie authentication (`ADMIN`, `LEGAL`, `SALES`), portfolio analytics, and exportable audit trails (CSV & PDF). |

---

## Architecture & Tech Stack

```mermaid
flowchart LR
    FE["React + Vite Frontend (Vercel)"] -->|HTTPS JSON + Credentials| BE["Spring Boot 4 REST API (Render / Docker)"]
    BE -->|JPA + Flyway Migrations| DB[("PostgreSQL (Supabase)")]
    BE -->|Prompts & Structured Context| AI["ClauseFlow AI Engine"]
```

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 3, React Router DOM 7, Framer Motion, Lenis, Lucide React, `react-markdown`, `remark-gfm`, `jsPDF` |
| **Backend** | Java 21, Spring Boot 4.2, Spring Security (JWT via HttpOnly cookies & Bearer auth, `@PreAuthorize` RBAC), Spring Data JPA, Spring Validation |
| **Database** | PostgreSQL (Supabase Pooler) with Flyway versioned schema migrations (`V1`–`V9`) |
| **AI Engine** | **ClauseFlow AI Engine** (LLM API integration over `java.net.http.HttpClient`) with deterministic rule-based fallback safeguards |
| **Deployment / DevOps** | Vercel (Frontend + SPA rewrites), Docker multi-stage build (`maven:3.9-eclipse-temurin-21-alpine` → `eclipse-temurin:21-jre-alpine`), Render (Backend API) |

---

## Project Structure

```text
ClauseFlow/
├── backend/
│   ├── Dockerfile                          # Multi-stage Maven + Eclipse Temurin 21 container
│   ├── pom.xml                             # Spring Boot 4.2, Java 21, Flyway, JJWT, PostgreSQL
│   └── src/main/
│       ├── java/com/clauseflow/backend/
│       │   ├── config/                     # SecurityConfig (CORS/RBAC), AdminSeeder, ContractSeeder
│       │   ├── controller/                 # Auth, Contracts, AskClause, AI, Clauses, Signatures, Webhooks, Pulse
│       │   ├── dto/                        # Request/response records & risk/diff/tailor payloads
│       │   ├── entity/                     # User, Contract, ContractVersion, Clause, AuditLog, SignatureRequest, Webhook
│       │   ├── model/                      # Role enum (ADMIN, SALES, LEGAL)
│       │   ├── repository/                 # Spring Data JPA repositories
│       │   ├── security/                   # JwtService, JwtAuthenticationFilter
│       │   └── service/                    # AuthService, AiService, ContractRiskService
│       └── resources/
│           ├── application.properties      # Datasource, Flyway, and ClauseFlow AI Engine settings
│           └── db/migration/               # Flyway SQL migrations (V1–V9)
├── frontend/
│   ├── index.html                          # Document metadata & unboxed crimson ribbon favicon
│   ├── package.json                        # React 19, Vite 8, Tailwind, Framer Motion, jsPDF
│   ├── vercel.json                         # SPA rewrite rule for client-side nested routes
│   ├── public/                             # Favicon, imagery, and hero media assets
│   └── src/
│       ├── components/                     # Navbar, Hero, Spotlight, Loaders, AuthForms, WorkspaceLayout, Dashboard UI
│       ├── context/                        # AuthContext (session state & role routing)
│       ├── data/                           # Feature registry & fallback sample datasets
│       ├── lib/                            # Motion variants & media helpers
│       ├── pages/                          # Landing, Auth, Role Dashboards, and 17 feature workspace views
│       ├── services/                       # API client layer bound to VITE_API_URL
│       └── utils/                          # Tree builder, diffing, renewal math, playbook checks, PDF reports
└── README.md
```

---

## Local Development Setup

### Prerequisites

- **Java 21** (JDK 21+)
- **Maven 3.9+** (or included `./mvnw` / `mvnw.cmd`)
- **Node.js 20+** and **npm**
- **PostgreSQL 15+** (or a Supabase PostgreSQL instance)

### 1. Backend (`backend/`)

```bash
cd backend
# Configure backend/.env or export environment variables (see table below)
./mvnw spring-boot:run
```

The API server starts on `http://localhost:8080`, runs Flyway migrations (`V1`–`V9`) automatically, and seeds demo accounts and commercial sample contracts on startup if empty.

### 2. Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev
```

The React application starts on `http://localhost:5173`.

For a production bundle:

```bash
cd frontend
npm run build
```

### Environment Variables

| Scope | Variable | Description |
| :--- | :--- | :--- |
| Backend | `DB_PASSWORD` | PostgreSQL / Supabase database password |
| Backend | `AI_API_KEY` | API key for the ClauseFlow AI Engine LLM integration |
| Backend | `AI_MODEL` | Target LLM model identifier configured for the ClauseFlow AI Engine |
| Backend | `APP_JWT_SECRET` | Secret key (`>= 32` bytes) used to sign and verify JWT tokens |
| Backend | `PORT` | HTTP server port injected in containerized deployments (defaults to `8080`) |
| Frontend | `VITE_API_URL` | Base URL of the deployed backend API (defaults to `http://localhost:8080` locally) |

---

## Deployment

- **Frontend (Vercel):** Deployed directly from `frontend/` with [`frontend/vercel.json`](frontend/vercel.json) rewriting all nested SPA paths (`/(.*)`) to `/index.html` and `VITE_API_URL` configured for production API requests.
- **Backend (Render + Docker):** Packaged via [`backend/Dockerfile`](backend/Dockerfile) using a multi-stage Maven + Eclipse Temurin 21 Alpine build and served on Render with HTTPS cross-site cookies (`SameSite=None; Secure`) and Vercel CORS origins enabled.

---

## Author

**Ujesh Mishra** — [@Ujesh2104](https://github.com/Ujesh2104)
