# CK Productions - Project Genesis & Technical Summary

## 1. Project Overview
**CK Productions ERP** is a full-stack application designed to modernize production management. It integrates crew database management, project tracking, production logistics (Needs), and automated file storage (Nextcloud).

## 2. Evolution & Milestones

### Phase 1: Foundation (April 17, 2026)
- **Tech Stack**: React (Vite) + Tailwind CSS, Node.js + Express, PostgreSQL 17 + Prisma 7.
- **Database**: Initial schema established with models for `CrewMember`, `Project`, `Position`, and `Booking`.
- **Infrastructure**: Dockerized PostgreSQL environment for consistent development.

### Phase 2: Advanced Crew Database (April 17-18, 2026)
- **Profiling**: Implemented detailed crew profiles including pronouns, homebase tracking, multiple contact methods, and technical/logistical specs (driver's licenses, specialized equipment).
- **Internationalization**: Integrated Belgian-default phone validation while supporting international formats.

### Phase 3: Project Management & Nextcloud (April 18, 2026)
- **Integrated Storage**: Automated Nextcloud folder creation via WebDAV.
- **Automated Workflow**: Folder structure: `[Root]/ck-projectmanagement/projects/[ProjectName]`.
- **Tabbed Interface**: Developed a modular project detail modal (Overview, Crewing, Documents, Needs, Assets, Schedule).

### Phase 4: Production Requirements (Needs) (April 18, 2026)
- **Logistics Logic**: Categorized requirements system with "Learn-as-you-go" suggestions.
- **Smart Date Adjustment**: Implemented single-day shifting (+/-) for production dates.

### Phase 5: Auth, Exports & Advanced Crewing (April 19, 2026 - Current)
- **Identity & RBAC**: Integrated Keycloak OIDC with 6 distinct roles (Admin, Producer, External Producer, Assistant, Accountant, Crew).
- **Secure Dev Mode**: Implemented a "Mock Auth" system for rapid local development, explicitly secured against production use.
- **Crewing Intelligence**: Overhauled positions with quantity tracking and strict skill-based allocation.
- **Document Generation**: Integrated `pdfkit-table` for professional PDF/CSV exports of project requirements with version history.
- **Project Links**: Added dedicated "Links" tab with smart title auto-fetching and collapsible media embeds (YouTube, Twitch, etc.).

## 3. Technical Insights & Architecture Patterns

### A. Authentication & Security
- **Pattern**: JWT verification middleware with a dual-mode AuthProvider.
- **Insight**: Decoupling the real OIDC flow from a developer bypass ensures speed during testing without compromising the production security posture.

### B. Scalable Crewing Logic
- **Pattern**: Filtering talent allocation based on many-to-many skill relations.
- **Insight**: Auto-syncing position roles into global skills ensures the database grows organically with the production team's terminology.

### C. File Export & Versioning
- **Pattern**: Server-side generation using streams (`pdfkit`) combined with database tracking for version history.
- **Insight**: Storing previous exports ensures "snapshot" integrity when production requirements change over time.

## 4. Current Architecture State

### Backend
- **Prisma Schema**: Expanded with `ProjectLink`, `ProjectExport`, and updated `Position` models.
- **Security**: All API routes (except `/health`) are protected by JWT verification.

### Frontend
- **Auth Layer**: Global `AuthProvider` handles token injection for all Axios calls.
- **RBAC**: Sidebar and navigation items are dynamically filtered based on Keycloak roles.

## 5. Future Roadmap
1. **Assets Module**: Version tracking for media files.
2. **Global Schedule**: Multi-project calendar view.
3. **Conflict Detection**: Automated alerts for crew double-bookings.
4. **Email Integration**: Automated "Availability Requested" notifications to crew.

---
*Created: April 18, 2026 | Last Updated: Session 3 (April 19, 2026)*
