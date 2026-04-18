# CK Productions - Architecture Overview

## Project Structure
- `backend/`: Node.js Express server with Prisma ORM.
- `frontend/`: React (Vite) application with Tailwind CSS.
- `docs/`: Technical documentation, logs, and API references.

## Core Technologies
- **Runtime:** Node.js 20+
- **Frontend:** React 18, Tailwind CSS, Lucide Icons, Vite
- **Backend:** Express.js, Multer (file handling)
- **Database:** PostgreSQL 17
- **ORM:** Prisma 7
- **Storage:** Nextcloud via WebDAV (Backend Proxy)

## Technical Architecture

### 1. Backend Services
- **Express Server**: Handles REST API requests, validation, and business logic.
- **Prisma Client**: Type-safe database access with an PostgreSQL adapter.
- **NextcloudService**: A specialized service that uses `webdav` to communicate with the CK Productions Nextcloud instance. It handles:
  - Automated project folder creation.
  - File uploads to specific project repositories.
  - Path sanitization for consistent storage.

### 2. Database Schema Design
The schema uses a relational model to handle complex production dependencies:
- **Personnel**: `CrewMember` linked to multiple `emails`, `phones`, `addresses`, `socials`, and `skills`.
- **Projects**: `Project` entity with `projectDates` (phases), `documents` (Nextcloud links), and `tags`.
- **Requirements**: `ProjectNeed` for tracking physical assets and logistics per project.
- **Bookings**: `Position` (role definition) linked to `Booking` (crew allocation) with status states (`PENCIL`, `CONFIRMED`, `CANCELLED`).
- **Configuration**: `SystemSetting` for persistent key-value pairs (e.g., Nextcloud credentials) and global `Category`/`Skill` entities for deduplication.

### 3. Frontend Architecture
- **Tabbed Modal Pattern**: Large entities (Crew, Projects) use a modular modal with sub-navigation to manage complex data without losing context.
- **Smart Components**:
  - `LocationInput`: Uses OpenStreetMap Nominatim for address search.
  - `AutocompleteInput`: Provides dynamic suggestions based on database history.
- **Styling**: Atomic Tailwind CSS with a focus on "Production Technical" aesthetic (high contrast, uppercase labels, status glowing effects).

## Integration Patterns
- **Nextcloud Proxying**: The client never talks to Nextcloud directly. The backend proxies all file operations, providing a layer of security and automation (e.g., auto-creating folders when the first file is uploaded).
- **Location Context**: Projects and Needs are linked to geographic points, enabling deep links to Google Maps and weather forecasting.
