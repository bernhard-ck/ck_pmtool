# CK Productions API Documentation

*Last Updated: 2026-04-19 (Session 3)*

## Base URL
`http://localhost:3001`

## Authentication
All endpoints (except `/health`) require an OpenID Connect (Keycloak) Bearer Token in the `Authorization` header.
- **Header**: `Authorization: Bearer <token>`
- **Dev Bypass**: When `USE_DEV_AUTH=true` in `.env`, any request without a token is treated as an Admin (or as configured).

## Crew Members
- **GET** `/api/crew`: Returns all crew members.
  - Query Params: `search`, `type`, `category`, `skill`, `license`, `archived` (true/false).
- **POST** `/api/crew`: Creates a new crew member.
- **PUT** `/api/crew/:id`: Updates an existing crew member. Supports partial updates.
- **DELETE** `/api/crew/:id`: Deletes a crew member and related sub-entities.

## Companies
- **GET** `/api/companies`: Returns all companies.
- **GET** `/api/companies/:id`: Returns a single company.
- **POST** `/api/companies`: Creates a new company.
- **PUT** `/api/companies/:id`: Updates an existing company.
- **DELETE** `/api/companies/:id`: Deletes a company and its contacts.

## Projects
- **GET** `/api/projects`: Returns all projects with fill rates and status.
- **GET** `/api/projects/:id`: Returns full project details (positions, dates, needs, links, exports, debriefs).
- **POST** `/api/projects`: Creates a new project.
- **PUT** `/api/projects/:id`: Updates a project.
- **DELETE** `/api/projects/:id`: Deletes a project and all associated data.

## Project Links (NEW)
- **POST** `/api/projects/:id/links`: Adds an external resource. 
  - Body: `{ url, title, sticky }`
  - *Logic*: If `title` is empty, the backend fetches the page's HTML `<title>` tag.
- **PUT** `/api/links/:id`: Updates link details.
- **DELETE** `/api/links/:id`: Removes a link.

## Project Exports (NEW)
- **POST** `/api/projects/:id/exports`: Generates a professional export.
  - Body: `{ type: "PDF" | "CSV" }`
  - *Note*: PDF generation uses `pdfkit-table`. Files are versioned.
- **GET** `/api/exports/:id/download`: Streams a previously generated file from the server.

## Production Requirements (Needs)
- **POST** `/api/projects/:id/needs`: Adds a requirement.
- **PUT** `/api/needs/:id`: Updates a requirement.
- **DELETE** `/api/needs/:id`: Deletes a requirement.

## Project Debriefs
- **POST** `/api/projects/:id/debriefs`: Adds a debrief note.
- **PUT** `/api/debriefs/:id`: Updates a debrief note.
- **DELETE** `/api/debriefs/:id`: Deletes a debrief note.

## Documents & Nextcloud
- **GET** `/api/projects/:id/documents`: Lists live directory contents from Nextcloud.
- **GET** `/api/projects/:id/documents/download`: Streams a file from Nextcloud.
- **POST** `/api/projects/:id/documents`: Uploads a file to Nextcloud.

## Positions & Bookings (UPDATED)
- **POST** `/api/projects/:projectId/positions`: Adds a job position. 
  - Body: `{ role, quantity, startDate, endDate }`
  - *Note*: `role` is auto-upserted into the global skills taxonomy.
- **POST** `/api/positions/:positionId/book`: Allocates a crew member.
- **PATCH** `/api/bookings/:id`: Updates a booking status (7-stage flow).
- **DELETE** `/api/bookings/:id`: Removes a booking.

## Settings & Lists
- **GET** `/api/settings/categories`, `/api/settings/skills`, `/api/settings/phases`.
- **GET** `/api/settings/needs/suggestions`.
- **POST** `/api/settings/:type/rename`, `/api/settings/:type/merge`.
- **GET/PUT** `/api/settings/nextcloud`: Manage system-wide config.

## Health Check
- **GET** `/health`: Check if the API is running (Public).
