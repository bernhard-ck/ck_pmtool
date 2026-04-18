# Application Folder Structure

*Last Updated: 2026-04-18*

This project follows a monorepo-style structure, separating the concerns of the backend, frontend, and technical documentation.

## Root Directory
- `backend/`: Node.js Express server.
- `frontend/`: React (Vite) application.
- `docs/`: Technical references, logs, and summaries.
- `docker-compose.yml`: Orchestration for the PostgreSQL database.
- `README.md`: Project overview and setup instructions.

---

## Backend (`/backend`)
The backend is a TypeScript-based Express application using Prisma for database orchestration.

- `prisma/`:
  - `schema.prisma`: The "Source of Truth" for the database structure.
  - `migrations/`: Versioned history of database changes.
- `src/`:
  - `index.ts`: The main API entry point, containing route definitions and controller logic.
  - `nextcloud.ts`: Specialized service for WebDAV integration with Nextcloud.
  - `seed.ts`: Scripts for initializing the database.
- `.env`: Contains sensitive credentials.
- `package.json`: Backend dependencies and scripts.

---

## Frontend (`/frontend`)
The frontend is a React application built with Vite and styled with Tailwind CSS.

- `src/`:
  - `components/`: Modular UI components:
    - `ProjectDashboard.tsx`: Central hub for production management.
    - `CrewList.tsx`: Advanced database for personnel profiling. Now with tabbed navigation.
    - `CompanyList.tsx`: NEW. Database for managing clients and suppliers.
    - `Lists.tsx`: NEW. Global management of categories, skills, and project phases.
    - `BookingOverview.tsx`: Master view of crew allocations.
    - `Settings.tsx`: System-wide integration configuration.
    - `LocationInput.tsx`: Reusable OSM Nominatim search component.
  - `App.tsx`: Main application wrapper and routing configuration.
  - `main.tsx`: React entry point.
- `tailwind.config.js`: Production-themed aesthetic configuration.

---

## Documentation (`/docs`)
Centralized knowledge base for developers and maintainers.

- `logs/`: Session-specific development summaries.
- `api.md`: REST API reference.
- `architecture.md`: System design and integration patterns.
- `database-schema.md`: Detailed breakdown of models and relations.
- `folder-structure.md`: This file.
- `project-summary.md`: General project genesis and status.
