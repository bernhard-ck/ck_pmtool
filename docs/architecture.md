# CK Productions - Architecture Overview

*Last Updated: 2026-04-18*

## Project Structure
- `backend/`: Node.js Express server with Prisma ORM.
- `frontend/`: React (Vite) application with Tailwind CSS.
- `docs/`: Technical documentation, session logs, and schema references.

## Core Technologies
- **Runtime:** Node.js 20+
- **Frontend:** React 18, Tailwind CSS, Lucide Icons, Vite
- **Backend:** Express.js, Multer (multipart handling)
- **Database:** PostgreSQL 17
- **ORM:** Prisma 7
- **Storage:** Nextcloud via WebDAV (Dynamic Proxy)

## Technical Architecture

### 1. Backend Services & Integration
- **Express Server**: Orchestrates RESTful communication, validation, and data persistence.
- **Prisma Client**: Managed via PostgreSQL adapter for type-safe database queries.
- **NextcloudService**: A high-level abstraction for WebDAV operations:
  - **Dynamic Feed**: Unlike initial versions, project documents are no longer stored in the database. The service fetches live directory contents in real-time.
  - **Contextual Uploads**: Files are uploaded directly to current navigation paths.
  - **Secure Proxying**: Backend handles authentication with Nextcloud, keeping credentials away from the client.

### 2. Database Design & Taxonomies
The schema leverages complex relational chains to support professional production workflows:
- **Personnel**: Advanced `CrewMember` model with multi-contact labeling, logistical specs, and corporate affiliations.
- **Companies**: Corporate database linked via many-to-many relationship with Crew Members, allowing for talent grouping by employer/representation.
- **Logistics (Needs)**: Categorized physical requirements with quantity tracking and smart sub-category grouping.
- **Intelligence (Debriefs)**: Persistent feedback system with sentiment analysis (Positive, Negative, etc.) and status tracking (Resolved/Important).
- **Taxonomy Management**: A unified `merge` and `rename` logic allows for global cleanup of categories, skills, and project phases.

### 3. Frontend Architecture
- **Tabbed Navigation Pattern**: Heavy data entities (Crew, Projects) utilize a persistent tabbed modal to maintain context (Overview, Schedule, Debrief, etc.).
- **Smart UI Logic**:
  - **Gantt View**: Automated timeline anchoring based on project start dates.
  - **Global Overlays**: Image previews are rendered using fixed positioning to avoid overflow clipping in scrollable containers.
  - **Search-Driven Affiliation**: Large dataset management using 3-character search thresholds for linking companies and crew.

## Key Design Patterns
- **Local Edit Buffering**: Complex editing (e.g., Debriefs) uses a temporary local state to prevent premature saving during dropdown/checkbox interactions.
- **Dynamic Anchoring**: The timeline view intelligently centers on the project's operational window, providing instant relevance for future productions.
- **Source of Truth (Files)**: The application treats Nextcloud as the absolute source of truth for files, eliminating database sync issues.
