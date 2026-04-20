# CK Productions API Documentation

*Last Updated: 2026-04-20 (Session Summary)*

## Base URL
`http://localhost:3001`

## Authentication & RBAC
All endpoints (except `/health`) require an OpenID Connect (Keycloak) Bearer Token in the `Authorization` header.
- **Header**: `Authorization: Bearer <token>`
- **Role-Based Access Control (RBAC)**: Sensitive data (Financials and HR records) is masked based on the user's role. 
    - **Authorized Roles**: `Admin`, `Accountant`, `Producer`.
    - **Protected Data**: Rate cards, individual performance ratings, passport/ID numbers, internal notes, and project budget totals.

## Crew Members
- **GET** `/api/crew`: Returns all crew members.
  - Query Params: `search`, `type`, `category`, `skill`, `license`, `archived` (true/false).
  - *RBAC*: Automatically masks sensitive fields if the user is unauthorized.
- **GET** `/api/crew/:id`: Returns a single crew member with full masked profile.
- **POST** `/api/crew`: Creates a new crew member. Supports nested `rateCards`.
- **PUT** `/api/crew/:id`: Updates an existing crew member. Supports partial updates and `rateCards`.
- **DELETE** `/api/crew/:id`: Deletes a crew member and related sub-entities.

## Companies
- **GET** `/api/companies`: Returns all companies.
- **GET** `/api/companies/:id`: Returns a single company.
- **POST** `/api/companies`: Creates a new company.
- **PUT** `/api/companies/:id`: Updates an existing company.
- **DELETE** `/api/companies/:id`: Deletes a company and its contacts.

## Projects
- **GET** `/api/projects`: Returns all projects with fill rates and status.
  - *RBAC*: Masking applied to all nested booking financials.
- **GET** `/api/projects/:id`: Returns full project details.
- **POST** `/api/projects`: Creates a new project.
- **PUT** `/api/projects/:id`: Updates a project.
- **DELETE** `/api/projects/:id`: Deletes a project and all associated data.

## Positions & Bookings (UPDATED)
- **POST** `/api/projects/:projectId/positions`: Adds a job position.
- **PATCH** `/api/positions/:id`: Updates position details (role, quantity, dates). (NEW)
- **DELETE** `/api/positions/:id`: Removes a position and its bookings. (NEW)
- **POST** `/api/positions/:positionId/book`: Allocates a crew member.
    - *Logic*: Auto-assigns the default rate card if available.
- **PATCH** `/api/bookings/:id`: Updates a booking. Supports status, notes, dates, and **Financial Configuration** (rateType, rateCardId, selectedRate, customRate, totalKm, expenses).
- **DELETE** `/api/bookings/:id`: Removes a booking.

## Project Links
- **POST** `/api/projects/:id/links`: Adds an external resource. 
- **PUT** `/api/links/:id`: Updates link details.
- **DELETE** `/api/links/:id`: Removes a link.

## Project Exports
- **POST** `/api/projects/:id/exports`: Generates a professional export (PDF/CSV).
- **GET** `/api/exports/:id/download`: Streams a generated file.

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

## Settings & Lists
- **GET** `/api/settings/categories`, `/api/settings/skills`, `/api/settings/phases`.
- **GET** `/api/settings/needs/suggestions`.
- **POST** `/api/settings/:type/rename`, `/api/settings/:type/merge`.
- **GET/PUT** `/api/settings/nextcloud`: Manage system-wide config.

## Health Check
- **GET** `/health`: Check if the API is running (Public).
