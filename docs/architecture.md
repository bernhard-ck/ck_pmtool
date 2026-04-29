# CK Productions - Architecture Overview

*Last Updated: 2026-04-30 (Post-Deployment Fixes)*

## Project Structure
- `backend/`: Node.js Express server with Prisma ORM.
- `frontend/`: React (Vite) application with Tailwind CSS.
- `docs/`: Technical documentation, session logs, and schema references.

## Core Technologies
- **Runtime:** Node.js 24 (Backend), Node 24 (Frontend Build)
- **Frontend:** React 19, Tailwind CSS 4, Lucide Icons, Vite 8
- **Backend:** Express.js 5, Multer (multipart handling)
- **Database:** PostgreSQL 15+
- **ORM:** Prisma 7
- **Storage:** Nextcloud via WebDAV (Dynamic Proxy)
- **Authentication:** Keycloak (OIDC) via `react-oidc-context` and `jwks-rsa`.
- **Advanced UI:** `@dnd-kit` (Kanban drag-and-drop), `gantt-task-react` (Timelines).
- **Export Engine:** `pdfkit-table` (PDF) and `papaparse` (CSV).

## Technical Architecture

### 1. Dependency Management (React 19)
- **Problem**: Some legacy libraries (like `gantt-task-react`) have strict peer dependencies for React 18, causing installation failures with React 19.
- **Solution**: The project uses the **npm `overrides`** field in `frontend/package.json` to force sub-dependencies to use React 19. This eliminates the need for the `--legacy-peer-deps` flag during deployment and ensures a consistent dependency tree.

### 2. Authentication & Identity
- **OIDC Integration**: The frontend uses a global `AuthProvider` to manage the OpenID Connect flow with Keycloak.
- **User Synchronization**: Local `User` table automatically upserts from Keycloak tokens during API requests to provide task assignees.
- **Secure Dev Mode**: A built-in "Mock Auth" system allows for development without a live Keycloak instance. It is strictly disabled in production via `import.meta.env.DEV` and `process.env.NODE_ENV` checks.
- **RBAC (Role Based Access Control)**:
  - Six roles defined: `Admin`, `Producer`, `External Producer`, `Production Assistant`, `Accountant`, `Crew`.
  - Frontend navigation and UI actions are filtered based on the roles contained in the JWT.
  - Backend middleware `requireAuth` and `requireRole` protect all sensitive API routes.

### 2. Backend Services & Integration
- **Express Server**: Orchestrates RESTful communication, validation, and data persistence.
- **NextcloudService**: A high-level abstraction for WebDAV operations.
- **Export Service**: 
  - Generates versioned PDF and CSV snapshots of project requirements and tasks.
  - Uses `pdfkit-table` for robust, stream-based server-side PDF generation.
  - Files are stored in `backend/exports/` and tracked in the database for historical re-downloading.

### 3. Database Design & Taxonomies
- **Advanced Crewing**:
  - `Position` model now supports `quantity` and role-specific dates.
  - **Skill-Based Allocation**: Personnel allocation is strictly filtered by the skills required for a position.
  - **7-Stage Workflow**: Bookings follow a detailed lifecycle from `PROPOSED` to `CONFIRMED` or `CANCELLED`.
- **Project Intelligence**: Dedicated "Links" model with support for auto-fetching page titles via backend scraping (`axios`).
- **Task Management**: Multi-project linked tasks, sub-task checklists, and history tracking.

### 4. Frontend Architecture
- **Tabbed Navigation Pattern**: Modular interface for complex entities.
- **Interactive Embeds**: The "Links" tab uses intelligent URL parsing to provide collapsible previews for YouTube, Twitch, Vimeo, and Spotify without leaving the application.
- **Advanced Data Views**: Implementations of List, Kanban, and Gantt charts for comprehensive task management.
- **Metrics & Dashboards**:
  - Real-time calculation of "Crew Fill Rate" (Confirmed vs Needed) displayed as progress bars on project tiles and list views.
  - Searchable, date-prioritized project selectors for cross-project booking management.

## Key Design Patterns
- **Dual-Mode Provider**: The `AuthProvider` switches between real OIDC and Mock data based on the environment, ensuring seamless local development.
- **Stream-Based Exports**: Using streams for PDF generation to minimize memory footprint on the backend.
- **Source of Truth (Files)**: Nextcloud remains the source for operational documents, while the local `exports/` folder handles system-generated snapshots.
- **Event Sourcing (Lite)**: Recording key lifecycle changes to the `TaskHistory` model for auditability.
