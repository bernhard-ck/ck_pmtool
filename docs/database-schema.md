# Database Schema Reference

*Last Updated: 2026-04-18*

This document provides a detailed overview of the PostgreSQL database schema managed by Prisma.

## Enums

### `CrewType`
Defines the employment relationship of a crew member.
- `EMPLOYEE`
- `FREELANCER`
- `PARTNER_STAFF`

### `BookingStatus`
- `AVAILABLE`
- `PENCIL`
- `CONFIRMED`
- `CANCELLED`

### `CompanyType`
- `CLIENT`
- `SUPPLIER`
- `BOTH`

---

## Models

### 1. Personnel (Crew)

#### `CrewMember`
The central profile for all personnel.
- `id`: Unique identifier (Int, PK).
- `displayName`: Custom formatted name.
- `type`: `CrewType` enum.
- `archived`: Soft-delete flag.
- **Relations**: Linked to emails, phones, addresses, socials, websites, categories, skills, documents (internal), and companies.

#### `CrewEmail`, `CrewPhone`, `CrewAddress`, `CrewSocial`, `CrewWebsite`
Labeled contact methods and online presence links.

#### `Category`, `Skill`
Global taxonomies using many-to-many relationships. Managed in the **Lists** module.

---

### 2. Corporate (Companies)

#### `Company`
Database of business partners.
- `name`: Business entity name.
- `type`: `CompanyType` (Client/Supplier/Both).
- `taxId`: International tax identifier.
- `taxIdRegion`: (EU, US, TH, BR).
- `notes`: Internal corporate intelligence.
- **Relations**: Many-to-many link to `CrewMember` (for grouping talent by representation/employer).

#### `CompanyContact`
Specific administrative contacts (e.g., Billing, Management).

---

### 3. Projects & Logistics

#### `Project`
Main production entity.
- `name`, `description`, `status`, `location`.
- `startDate`, `endDate`: Operational window.
- `tags`: Categorization tags.
- **Relations**: Linked to positions, dates (phases), needs, and debriefs.

#### `ProjectDate` (Timeline Phases)
- `label`: Phase name (e.g., "Shoot", "Rehearsal").
- `startDate`, `endDate`: Phase-specific timing.

#### `ProjectNeed` (Logistics)
- `name`: Item needed (e.g., "Truck").
- `quantity`: Amount required (default 1).
- `category`: Primary grouping.
- `subCategory`: Finer categorization (e.g., "Small Car" under "Transport").

#### `ProjectDebrief` (Intelligence)
- `content`: Observation text.
- `category`: (general, technical, production, others).
- `sentiment`: (positive, negative, improvement, thanks, neutral).
- `resolved`, `important`: Operational status flags.

---

### 4. System & Files

#### Documents (Project)
Project documents are **not** stored in the local database. They are fetched in real-time from Nextcloud.

#### `CrewDocument`
Storage links for personnel-specific files (e.g., IDs, contracts).

#### `SystemSetting`
Global key-value pairs (e.g., `NEXTCLOUD_URL`).
