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

### Phase 4: Production Requirements (Needs) (Current)
- **Logistics Logic**: Categorized requirements system with "Learn-as-you-go" suggestions.
- **Smart Date Adjustment**: Implemented single-day shifting (+/-) for production dates to allow rapid scheduling adjustments.

## 3. Technical Insights & Architecture Patterns

### A. Large Component Management
- **Insight**: Large React components (e.g., `ProjectDashboard.tsx` at ~420+ lines) can hit output limits in CLI/Agent environments, leading to truncation and `PARSE_ERROR`.
- **Strategy**: Break down complex UI into smaller sub-components or use sequential `cat` append operations to ensure file integrity during automated edits.

### B. Database & ORM Strategy (Prisma)
- **Pattern**: Using many-to-many relations effectively (e.g., Projects <-> Tags) and complex one-to-many chains (Project -> Position -> Booking -> CrewMember).
- **Insight**: Cascading deletes and explicit status updates (Pencil/Confirmed) are critical for data integrity in production scheduling.

### C. Backend Proxying (Nextcloud/WebDAV)
- **Pattern**: The backend acts as a proxy for file operations. This abstracts credentials from the client and allows for automated folder scaffolding.
- **Insight**: Sanitizing project names for folder paths (removing special characters) is essential to prevent WebDAV errors.

### D. UI/UX "Smart Labels" & Interactive Feedback
- **Pattern**: Responsive tab labels that truncate or change icons based on viewport size.
- **Visuals**: Use of "glowing" status indicators (e.g., pulsing green for CONFIRMED) and uppercase tracking for a "Technical/Production" aesthetic.

## 4. Current Architecture State

### Backend
- **Prisma Schema**: Expanded to include `SystemSetting` for global suggestions and `ProjectNeed` for logistics.
- **Environment**: Managed via `.env` with strict credential protection.

### Frontend
- **Routing**: `react-router-dom` handles persistent URLs (`/projects`, `/crew`, etc.).
- **Components**: Atomic design with reusable `LocationInput` (OpenStreetMap Nominatim) and `AutocompleteInput`.

## 5. Future Roadmap
1. **Assets Module**: Version tracking for media files.
2. **Global Schedule**: Multi-project calendar view.
3. **Conflict Detection**: Automated alerts for crew double-bookings.
4. **Settings Sync**: Centralized management of skills and logistics categories.

---
*Created: April 18, 2026 | Last Updated: Session 2*
