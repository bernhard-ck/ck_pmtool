# Application Folder Structure

This project follows a monorepo-style structure, separating the concerns of the backend, frontend, and technical documentation.

## Root Directory
- `backend/`: Node.js Express server.
- `frontend/`: React (Vite) application.
- `docs/`: Technical references, logs, and summaries.
- `docker-compose.yml`: Orchestration for the PostgreSQL database.

---

## Backend (`/backend`)
The backend is a TypeScript-based Express application using Prisma for database orchestration.

- `prisma/`:
  - `schema.prisma`: The "Source of Truth" for the database structure.
  - `migrations/`: Versioned history of database changes.
- `src/`:
  - `index.ts`: The main API entry point, containing route definitions and controller logic.
  - `nextcloud.ts`: Specialized service for WebDAV integration with Nextcloud.
  - `seed.ts`: Scripts for initializing the database with sample or system data.
- `.env`: (Ignored) Contains sensitive credentials (DB URL, Port, Nextcloud secrets).
- `package.json`: Backend dependencies and scripts.

---

## Frontend (`/frontend`)
The frontend is a React application built with Vite and styled with Tailwind CSS.

- `public/`: Static assets (favicon, SVG icons).
- `src/`:
  - `assets/`: Global visual resources (logos, hero images).
  - `components/`: Modular UI components:
    - `ProjectDashboard.tsx`: Central hub for production management.
    - `CrewList.tsx`: Advanced database for personnel profiling.
    - `BookingOverview.tsx`: Global view of crew allocations.
    - `Settings.tsx`: System configuration and taxonomy management.
    - `LocationInput.tsx`: Reusable OSM Nominatim search component.
  - `App.tsx`: Main application wrapper and routing configuration.
  - `main.tsx`: React entry point.
- `tailwind.config.js`: Custom theme configuration for the "Production Technical" aesthetic.
- `vite.config.ts`: Frontend build and dev-server configuration.

---

## Documentation (`/docs`)
Centralized knowledge base for developers and maintainers.

- `logs/`: Chronological session summaries.
- `api.md`: Comprehensive REST API reference.
- `architecture.md`: High-level system design and integration patterns.
- `database-schema.md`: Detailed breakdown of Prisma models and relationships.
- `folder-structure.md`: This file.
- `project-summary.md`: General project genesis and future roadmap.
