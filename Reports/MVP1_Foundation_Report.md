# ClauseFlow — MVP-1 Foundation Report

**Project Title:** ClauseFlow — AI-Native Enterprise Contract Lifecycle Management (CLM) Platform  
**Inspiration:** Icertis Contract Intelligence (ICI) & Vera AI  
**Brand Identity:** White & Deep Maroon (Interlocking Ribbon Logo — *"ClauseFlow — AI CONTRACT INTELLIGENCE"*)  
**Phase:** MVP-1 (Foundation, Brand Identity, Design System, Media Plan & Architecture Roadmap)  
**Date:** December 21, 2026  
**Status:** Completed  

> **Reporting Policy:** ALL future MVP verification reports, architecture notes, API specs, and testing logs **must** be saved inside `C:\Users\ASUS\Desktop\ClauseFlow\Reports`.

---

## 1. Executive Summary

**ClauseFlow** is an AI-native enterprise Contract Lifecycle Management (CLM) platform designed to help Sales, Legal, and Administrative teams author, review, approve, execute, and monitor high-value agreements from a single source of truth. Drawing functional inspiration from **Icertis ICI** and **Vera AI**, ClauseFlow blends strict governance (state-machine workflows, RBAC, immutable audit trails, automated expiry alerts) with modern AI intelligence (clause risk heatmaps, redline diffs, hierarchy visualization, and natural-language contract search).

This updated MVP-1 Foundation Report locks in the finalized **White & Deep Maroon** ClauseFlow brand identity and interlocking ribbon logo (`logo.png`), alongside the technology stack, 5-MVP delivery roadmap, core & standout feature scope, and HD looping video asset plan before frontend or backend coding begins.

---

## 2. Brand Identity, Visual Reference & Design System

ClauseFlow pairs a **Mastercard-inspired premium enterprise SaaS layout** with a refined, authoritative **White & Deep Maroon** brand system conveying legal trust, executive clarity, and modern intelligence.

### 2.1 Finalized Brand Logo
- **Design:** Deep Maroon interlocking ribbon brandmark paired with the **"ClauseFlow — AI CONTRACT INTELLIGENCE"** wordmark.
- **Saved Locations:**
  - `C:\Users\ASUS\Desktop\ClauseFlow\Reports\logo.png`
  - `C:\Users\ASUS\Desktop\ClauseFlow\frontend\public\images\logo.png`

### 2.2 Layout & Structural Patterns
- **Floating Pill Navbar:** Clean translucent centered navigation pill with the ClauseFlow ribbon logo on the left and a high-contrast Deep Maroon primary CTA on the right.
- **Rounded Full-Bleed Looping Hero Video:** Edge-to-edge rounded hero frame with dark burgundy-tinted scrim for crisp legibility over slow-motion enterprise footage.
- **Editorial Surface Rhythm:** Spacious alternating bands combining crisp white cards against soft warm off-white tints.
- **Staggered Circular & Vertical Pill Product Showcases:** Asymmetric rounded masks housing looping contextual video scenes alongside concise value propositions and metrics.

### 2.3 Color Palette (White & Deep Maroon)

| Token | Hex | Usage |
|---|---|---|
| Primary Canvas / Background | `#FFFFFF` | Crisp white global canvas, elevated cards, modals |
| Soft Section Tint | `#FAF7F7` | Subtle warm off-white section bands, callouts, secondary surfaces |
| Primary Brand Accent | `#800020` | Deep Maroon brand accents, section headers, active states, primary CTAs |
| Dark Accent / Hover / Gradient | `#4A0012` | Dark Burgundy hover states, deep gradient accents, emphasis rules |
| Primary Ink / Text | `#141413` | Charcoal headlines, body copy, high-contrast UI labels |
| Secondary Muted Text | `#6B6B68` | Warm gray supporting descriptions, captions, metadata |

---

## 3. Technology Stack Plan

### 3.1 Frontend (MVP-2 & MVP-3)
- **Core Framework:** React + Vite
- **Styling:** Tailwind CSS (utility-first design tokens mapped to the White & Maroon ClauseFlow palette)
- **Motion & Choreography:** Framer Motion (fluid scroll reveals, staggered showcases, micro-interactions, modal/drawer transitions)
- **Iconography:** Lucide Icons (`lucide-react`)

### 3.2 Backend (MVP-4 & MVP-5)
- **Runtime & Framework:** .NET 10 (C# / ASP.NET Core Web API)
- **ORM & Data Access:** Entity Framework Core
- **Database:** SQL Server / MySQL
- **Authentication & Authorization:** JWT Bearer Authentication + Role-Based Access Control (RBAC)
- **Background Jobs:** `.NET BackgroundService` for automated **30-day contract expiry alerts** and scheduled compliance checks

---

## 4. 5-MVP Delivery Roadmap

| MVP | Focus | Key Deliverables |
|---|---|---|
| **MVP-1** | Foundation & Brand Identity | Project scoping, finalized White & Deep Maroon brand palette & interlocking ribbon logo, layout blueprint, HD looping video research, and foundation report (`MVP1_Foundation_Report.md`). |
| **MVP-2** | Frontend Build | Premium React + Vite + Tailwind CSS + Framer Motion frontend in the White & Maroon system with enterprise SaaS slogans, copywriting, and looping video showcases. |
| **MVP-3** | Frontend Verification | Visual QA covering layout fidelity, responsive breakpoints, seamless video looping, animation smoothness, and verification report. |
| **MVP-4** | .NET 10 Backend Build | ASP.NET Core Web API with login/RBAC, state-machine contract workflows, immutable audit trail, 30-day expiry `BackgroundService`, and AI clause tools. |
| **MVP-5** | Verification & Deployment | End-to-end backend/frontend testing, bug fixing, production hardening, and deployment (Vercel / AWS / Render). |

---

## 5. Core CLM Features

1. **Templates & Metadata Management**
   - Reusable contract templates (MSA, NDA, SOW, SLA, Vendor Agreements, Amendments).
   - Structured metadata capture (counterparty, contract value, currency, effective date, expiry date, auto-renewal flag, governing law, department, owner).
2. **State-Machine Approval Workflow**
   - Enforced lifecycle transitions preventing invalid skips or unauthorized edits:
     ```
     Draft  →  In Review  →  Approved  →  Executed  →  Expired
     ```
   - Transition guards linked to role permissions and required metadata validation.
3. **Role-Based Access Control (RBAC)**
   - **Sales:** Create drafts, populate metadata/templates, submit for review, track status.
   - **Legal:** Review clauses, request revisions, manage redlines, approve or reject agreements.
   - **Admin:** Full platform governance, user/role management, template administration, system-wide audit access.
4. **Immutable Audit Trail**
   - Append-only chronological event log capturing every status transition, approval decision, metadata change, redline edit, download, and login event with actor ID, timestamp (UTC), and summary diff.
5. **30-Day Expiry Alerts**
   - Automated `.NET BackgroundService` scanning active `Executed` contracts daily and flagging agreements expiring within 30 days so teams avoid unintended renewals or compliance lapses.

---

## 6. Four Unique Standout Features

1. **AI Clause Risk Heatmap**
   - Visually overlays clause-by-clause risk severity (Low / Medium / High) directly on contract text using soft blush tint (`#FAF7F7`), Deep Maroon (`#800020`), and Dark Burgundy (`#4A0012`) cues, helping Legal immediately focus on non-standard indemnity, liability cap, IP, or termination clauses.
2. **Interactive Redline Diff Viewer**
   - Side-by-side and inline comparison view highlighting additions, deletions, and clause revisions across contract versions with attribution and one-click accept/reject workflows.
3. **Parent-Child Contract Hierarchy Tree**
   - Interactive visual tree mapping Master Service Agreements (MSAs) to their dependent Statements of Work (SOWs), Addenda, Amendments, and Renewal Orders—surfacing inherited obligations and aggregate contract value.
4. **Natural-Language Smart Search Bar**
   - Conversational query interface (e.g., *"Show executed MSAs above $250k expiring in the next 30 days with high liability risk"*) translated into structured metadata, status, and clause filters.

---

## 7. HD Looping Background Video Checklist

**Target Directory (for MVP-2 frontend):** `/frontend/public/videos/`

| # | Filename | Visual Description | Placement | Status |
|---|---|---|---|---|
| 1 | `hero-bg.mp4` | Modern glass office / enterprise team in slow motion | Rounded full-bleed Hero background | Planned |
| 2 | `insights-bg.mp4` | Executive reviewing documents / corporate strategy | Insights & Executive Overview section | Planned |
| 3 | `intelligence-circle.mp4` | Abstract dark digital data network | Circular AI Intelligence showcase mask | Planned |
| 4 | `workflow-pill.mp4` | Close-up of pen signing contract / business agreement | Vertical pill Workflow showcase mask | Planned |
| 5 | `impact-banner.mp4` | Global city skyline at sunrise (drone shot) | Full-width Impact / Closing CTA banner | Planned |

**Recommended Asset Standards (for MVP-2):**
- Format: MP4 (H.264), muted, optimized for seamless loop (`autoplay loop muted playsInline`).
- Resolution: 1080p HD minimum, compressed for fast web loading (aiming for crisp visual quality under ~5–10 MB per loop where feasible).
- Fallback: Subtle poster image / solid Dark Burgundy (`#4A0012`) or Charcoal (`#141413`) backdrop during initial buffering.

---

## 8. Documentation & Reporting Governance

To keep project artifacts organized across all five milestones, **every future MVP verification report, architecture decision record (ADR), API specification, and testing log must be saved inside:**

```
C:\Users\ASUS\Desktop\ClauseFlow\Reports
```

Track the status of each milestone report in [README_Reports.md](./README_Reports.md).

---

## 9. Next Step (MVP-2 Readiness)

The White & Deep Maroon brand system and finalized logo (`logo.png`) are now locked in across `Reports/` and `frontend/public/images/`. No React/Vite source code or backend code has been created yet. Upon approval, MVP-2 will initialize `/frontend`, place the 5 looping HD videos into `/frontend/public/videos/`, and build the ClauseFlow SaaS experience.
