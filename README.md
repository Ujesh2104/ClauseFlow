# ClauseFlow — AI-Powered Enterprise Contract Lifecycle Management (CLM)

ClauseFlow is a dark-mode luxury contract lifecycle management (CLM) platform combining a React editorial workspace, a Spring Boot REST API with PostgreSQL + Flyway persistence, and the **ClauseFlow AI Engine** (LLM API integration) to draft, tailor, review, approve, sign, and audit enterprise agreements in one cohesive workspace.

---

## Live Demo

- **Web App:** [https://clause-flow-chi.vercel.app/](https://clause-flow-chi.vercel.app/)
- **Deployment:** Frontend hosted on **Vercel** (`clause-flow-chi.vercel.app`) and backend API hosted on **Render**.

---

## Key Capabilities

- **Dark-Mode Editorial Aesthetic (`#0A0A0A` / `#8B001C`)**: High-contrast obsidian canvas paired with deep maroon accents, `Instrument Serif` display typography, and `Plus Jakarta Sans` UI copy.
- **Scroll-Scrubbed Landing Showcase**:
  - Full-screen editorial hero with seamless crossfading video loop and typing headline animation.
  - Staggered capability gallery (`InsightsCarousel`) with scroll-linked clip-path morphs, parallax motion, and interactive detail cards.
  - `FeatureSpotlight` (*"Your Contracts, Over Time."*) with scroll-driven desktop panel zoom and card handoff, plus a dedicated normal-flow vertical stack on mobile so content is never faded or clipped.
- **Smooth Motion & Navigation**:
  - `<AnimatePresence mode="wait">` route transitions paired with a persistent workspace shell (zero blank white flashes between views) and animated `Preloader` / `RouteLoader`.
  - Smooth gliding active maroon pills across both desktop sidebar (`desktopActiveNavPill`) and mobile slide-out drawer (`mobileActiveNavPill`) with damped spring physics and tactile press feedback.
  - Desktop-only magnetic **CustomCursor** (`pointer: fine` devices only): instant `6px` inner dot with `mix-blend-difference`, trailing `34px` spring ring, maroon expansion over links/buttons/cards, soft shrink over text inputs, and untouched native touch on mobile.
- **Authentication & Route Protection**:
  - Dedicated `/auth` and `/login` experience with animated card transitions, autofill-hardened empty-state login validation, and SHA-256 demo credential hashing in `localStorage`.
  - Centralized `AuthContext` + `<ProtectedRoute>` guards protecting all role dashboards (`/dashboard/admin`, `/dashboard/legal`, `/dashboard/sales`) and all 17 feature routes, with strict session-only logout cleanup (preserving stored demo accounts and app data) and Back-button / bfcache protection.
- **Complete Workspace Shell (`/dashboard` & `/features/*`)**:
  - **Contract Vault**: `ClauseVault` (repository, filters, search, preview drawer), `ClauseTree` (parent-child hierarchy graph & mobile indented list), `SnapTrail` (version history & word-level diffing).
  - **Contract Flow**: `FlowGate` (approval stages with animated status cards), `RenewRadar` (expiry countdown & 12-month timeline), `RoleKey` (role-based permissions matrix & member management).
  - **Contract Lens**: `RiskLens`, `RuleGuard`, `PlainSpeak`, `AskClause`, `RedlineSync`.
  - **Contract Bridge**: `SignFlow`, `DealLink`, `HookPoint`.
  - **Contract Pulse**: `Contract Tailoring` (ClauseFlow AI Engine clause rewriting & clean export), `PulseBoard` (portfolio analytics), `TrustLog` (filterable audit log with CSV/PDF export).
- **Fully Responsive**: Tuned across phones (`320px–390px`), tablets (`768px–1024px`), and desktop (`1280px–1920px`) with generous outer/inner breathing room, safe-area insets, `100dvh` full-height screens, and zero horizontal overflow.

> **ClauseFlow AI Engine:** Powered by an LLM API integration with deterministic rule-based safeguards for risk scoring, plain-language translation, multi-turn contract Q&A (`AskClause`), and automated **Contract Tailoring**.

---

## Tech Stack

- **React 19** + **Vite 8**
- **Tailwind CSS v3**
- **Framer Motion** & **Lenis** (smooth scroll)
- **React Router DOM v7**
- **Lucide React** (icons)
- **jsPDF** + **jspdf-autotable** (lazy-loaded PDF report exports)

---

## Local Setup

```bash
cd frontend
npm install
npm run dev
```

To create a production build:

```bash
cd frontend
npm run build
```

---

## Project Structure

```text
ClauseFlow/
├── frontend/
│   ├── public/          # Brand logos, capability imagery, hero video clips
│   └── src/
│       ├── components/  # Navbar, Hero, Insights, Spotlight, CTA, Footer, CustomCursor, Loaders, AuthForms, WorkspaceLayout
│       ├── context/     # AuthContext (reactive session, cross-tab & bfcache sync)
│       ├── data/        # Feature registry + demo contracts, versions, clauses
│       ├── lib/         # Shared Framer Motion physics, workspace variants, video manifest
│       ├── pages/       # Landing, Auth, Role Dashboards, and all 17 feature workspace pages
│       ├── services/    # Async service layer (auth, contracts, versions, workflow, renewals, roles, clauses, bridge, auditLog)
│       └── utils/       # Tree builder, word diff, renewal math, playbook checks, PulseScore, PDF reports, date formatting
├── Reports/             # MVP-1 foundation report & assets
├── .gitignore
└── README.md
```
