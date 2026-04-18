# CK Productions API Documentation

*Last Updated: 2026-04-18*

## Base URL
`http://localhost:3001`

## Crew Members
- **GET** `/api/crew`: Returns all crew members.
  - Query Params: `search`, `type`, `category`, `skill`, `license`, `archived` (true/false).
- **POST** `/api/crew`: Creates a new crew member.
  - Body: `{ firstName, middleName, lastName, displayName, pronouns, birthday, type, emails[], phones[], addresses[], socials[], websites[], categories[], skills[], companies[], ... }`
- **PUT** `/api/crew/:id`: Updates an existing crew member.
- **DELETE** `/api/crew/:id`: Deletes a crew member and related sub-entities.

## Companies
- **GET** `/api/companies`: Returns all companies.
  - Query Params: `search`, `type`, `archived` (true/false).
- **GET** `/api/companies/:id`: Returns a single company with full details (contacts, linked crew).
- **POST** `/api/companies`: Creates a new company.
  - Body: `{ name, type, addressStreet, addressCity, addressZip, addressCountry, phone, email, website, instagram, linkedin, taxId, taxIdRegion, notes, contacts[], crewMembers[] }`
- **PUT** `/api/companies/:id`: Updates an existing company.
- **DELETE** `/api/companies/:id`: Deletes a company and its contacts.

## Projects
- **GET** `/api/projects`: Returns all projects.
  - Query Params: `search`, `status`, `tag`, `archived` (true/false).
- **GET** `/api/projects/:id`: Returns a single project with full details (positions, dates, needs, debriefs).
- **POST** `/api/projects`: Creates a new project.
  - Body: `{ name, description, status, location, startDate, endDate, projectDates[], tags[] }`
- **PUT** `/api/projects/:id`: Updates a project and its nested phases.
- **DELETE** `/api/projects/:id`: Deletes a project and all associated data.

## Production Requirements (Needs)
- **POST** `/api/projects/:id/needs`: Adds a requirement (e.g., "Table") to a project.
  - Body: `{ name, quantity, category, subCategory, location, fromDate, untilDate }`
- **PUT** `/api/needs/:id`: Updates a requirement.
- **DELETE** `/api/needs/:id`: Deletes a requirement.

## Project Debriefs
- **POST** `/api/projects/:id/debriefs`: Adds a debrief note.
  - Body: `{ content, category, sentiment, important }`
- **PUT** `/api/debriefs/:id`: Updates a debrief note.
  - Body: `{ content, category, sentiment, important, resolved }`
- **DELETE** `/api/debriefs/:id`: Deletes a debrief note.

## Documents & Nextcloud
- **GET** `/api/projects/:id/documents`: Lists live directory contents from Nextcloud.
  - Query Params: `subPath`.
- **GET** `/api/projects/:id/documents/download`: Streams a file from Nextcloud.
  - Query Params: `filePath`, `download` (true/false).
- **POST** `/api/projects/:id/documents`: Uploads a file to Nextcloud.
  - Multipart/form-data: `file`, `subPath`.

## Positions & Bookings
- **POST** `/api/projects/:projectId/positions`: Adds a job position to a project.
- **POST** `/api/positions/:positionId/book`: Allocates a crew member to a position.
- **PATCH** `/api/bookings/:id`: Updates a booking's status.

## Settings & Lists
- **GET** `/api/settings/categories`, `/api/settings/skills`, `/api/settings/phases`: CRUD list retrieval.
- **POST** `/api/settings/categories`, `/api/settings/skills`: Create list items.
- **PUT** `/api/settings/categories/:id`, `/api/settings/skills/:id`: Update list items.
- **DELETE** `/api/settings/categories/:id`, `/api/settings/skills/:id`: Delete list items.
- **GET** `/api/settings/needs/suggestions`: Returns unique names, categories, and subcategories.
- **POST** `/api/settings/:type/rename`: Globally renames a string-based taxonomy (needs, phases).
- **POST** `/api/settings/:type/merge`: Merges two entities (categories, skills, needs, phases).
- **GET/PUT** `/api/settings/nextcloud`: Manage system-wide Nextcloud config.

## Health Check
- **GET** `/health`: Check if the API is running.
