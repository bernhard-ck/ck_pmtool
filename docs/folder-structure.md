# Application Folder Structure

*Last Updated: 2026-04-19 (Session 3)*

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
- `exports/`: NEW. Persistent storage for generated project PDF/CSV reports.
- `src/`:
  - `auth.ts`: NEW. JWT verification and RBAC middleware.
  - `index.ts`: The main API entry point.
  - `nextcloud.ts`: Specialized service for WebDAV integration.
  - `seed.ts`: Scripts for initializing the database.
- `.env`: Contains sensitive credentials and `USE_DEV_AUTH` flag.
- `package.json`: Backend dependencies and scripts.

---

## Frontend (`/frontend`)
The frontend is a React application built with Vite and styled with Tailwind CSS.

- `src/`:
  - `auth/`: NEW. Identity management layer.
    - `AuthProvider.tsx`: OIDC / Mock authentication context.
  - `components/`: Modular UI components:
    - `ProjectDashboard.tsx`: Central hub for production management.
    - `CrewList.tsx`: Advanced database for personnel profiling.
    - `CompanyList.tsx`: Database for managing clients and suppliers.
    - `Lists.tsx`: Global management of categories, skills, and project phases.
    - `BookingOverview.tsx`: Master view of crew allocations with searchable project selector.
    - `Settings.tsx`: System-wide integration configuration.
    - `LocationInput.tsx`: Reusable OSM Nominatim search component.
  - `App.tsx`: Main application wrapper with RBAC-filtered navigation.
  - `main.tsx`: React entry point.
  - `vite-env.d.ts`: Global TypeScript environment definitions.
- `.env`: Contains Keycloak configuration.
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
- `keycloak-setup.md`: NEW. Step-by-step guide for OIDC configuration.
