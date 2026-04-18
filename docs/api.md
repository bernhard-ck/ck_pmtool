# CK Productions API Documentation

## Base URL
`http://localhost:3001`

## Crew Members
- **GET** `/api/crew`: Returns all crew members.
  - Query Params: `search`, `type`, `category`, `archived` (true/false).
- **POST** `/api/crew`: Creates a new crew member.
  - Body: `{ firstName, middleName, lastName, displayName, pronouns, birthday, type, emails[], phones[], addresses[], socials[], websites[], categories[], skills[], ... }`
- **PUT** `/api/crew/:id`: Updates an existing crew member.
- **DELETE** `/api/crew/:id`: Deletes a crew member and related sub-entities.

## Projects
- **GET** `/api/projects`: Returns all projects.
  - Query Params: `search`, `status`, `tag`, `archived` (true/false).
- **GET** `/api/projects/:id`: Returns a single project with full details (positions, dates, docs, needs).
- **POST** `/api/projects`: Creates a new project.
  - Body: `{ name, description, status, location, startDate, endDate, projectDates[], tags[] }`
- **DELETE** `/api/projects/:id`: Deletes a project and all associated data.

## Production Requirements (Needs)
- **POST** `/api/projects/:id/needs`: Adds a requirement (e.g., "Table") to a project.
  - Body: `{ name, quantity, category, location, fromDate, untilDate }`
- **PUT** `/api/needs/:id`: Updates a requirement.
  - Body: `{ name, quantity, category, location, fromDate, untilDate }`
- **DELETE** `/api/needs/:id`: Deletes a requirement.

## Documents & Nextcloud
- **POST** `/api/projects/:id/documents`: Uploads a file to Nextcloud and records it in the database.
  - Multipart/form-data: `file` field.

## Positions & Bookings
- **POST** `/api/projects/:projectId/positions`: Adds a job position (e.g., "Director") to a project.
  - Body: `{ role }`
- **POST** `/api/positions/:positionId/book`: Allocates a crew member to a position.
  - Body: `{ crewMemberId, status: "PENCIL" | "CONFIRMED", startDate, endDate, notes }`
- **PATCH** `/api/bookings/:id`: Updates a booking's status or notes.
  - Body: `{ status, notes }`

## Settings & Global Config
- **GET** `/api/settings/categories`: Lists all unique crew categories.
- **GET** `/api/settings/skills`: Lists all unique crew skills.
- **GET** `/api/settings/needs/suggestions`: Returns unique names and categories from existing Needs.
- **GET** `/api/settings/nextcloud`: Fetches Nextcloud system settings.
- **PUT** `/api/settings/nextcloud`: Updates Nextcloud configuration.
- **POST** `/api/settings/:type/merge`: Merges two categories or skills into one.
  - Params: `type` ("categories" or "skills").
  - Body: `{ sourceId, targetId }`

## Health Check
- **GET** `/health`: Check if the API is running.
