# Database Schema Reference

This document provides a detailed overview of the PostgreSQL database schema managed by Prisma.

## Enums

### `CrewType`
Defines the employment relationship of a crew member.
- `EMPLOYEE`
- `FREELANCER`
- `PARTNER_STAFF`

### `BookingStatus`
Defines the state of a crew allocation to a project position.
- `AVAILABLE`
- `PENCIL`
- `CONFIRMED`
- `CANCELLED`

---

## Models

### 1. Personnel (Crew)

#### `CrewMember`
The central profile for all personnel.
- `id`: Unique identifier (Int, PK).
- `firstName`, `middleName`, `lastName`: Name components.
- `displayName`: How the name appears in lists (defaults to "First Last").
- `pronouns`: Identity preference.
- `birthday`: Date of birth.
- `type`: `CrewType` enum.
- `archived`: Soft-delete flag.
- `note`: Internal admin notes.
- `passportNumber`, `idNumber`: Travel/Identification data.
- `licensePlate`, `driversLicense`: Logistical/Technical specs.
- `dietary`, `clothingSize`: Personal specs for catering and uniform.
- **Relations**: Linked to emails, phones, addresses, socials, websites, categories, skills, bookings, and documents.

#### `CrewEmail`, `CrewPhone`, `CrewAddress`
Labeled contact methods for crew members.
- `label`: e.g., "Work", "Home", "Office".
- `isHomebase`: (Address only) Flag for calculating travel distances.

#### `CrewSocial`, `CrewWebsite`
Online presence links (Instagram, LinkedIn, Portfolio, etc.).

#### `Category`, `Skill`
Taxonomies for filtering personnel. These use many-to-many relationships with `CrewMember`.

---

### 2. Projects & Production

#### `Project`
The main entity for production tracking.
- `id`: Unique identifier (Int, PK).
- `name`: Production title.
- `description`: Scope of work.
- `status`: e.g., "Lead", "Planning", "In Progress", "Completed".
- `location`: Primary venue or city.
- `startDate`, `endDate`: Overall operational window.
- `tags`: Array of strings for flexible categorization.
- `archived`: Soft-delete flag.

#### `ProjectDate` (Timeline Phases)
Specific date ranges within a project (e.g., "Build", "Rehearsal", "Shoot").
- `label`: Name of the phase.
- `startDate`, `endDate`: Specific timing.

#### `ProjectNeed` (Logistics)
Tracking physical requirements for the production.
- `name`: Requirement identifier (e.g., "Chairs").
- `quantity`: Number of items required (Int, default 1).
- `category`: Grouping (e.g., "Infrastructure", "Catering").
- `location`: Specific delivery point.
- `fromDate`, `untilDate`: Timing of the requirement.

---

### 3. Crewing & Bookings

#### `Position`
A specific role slot within a project (e.g., "Camera Operator").
- `role`: The job title.
- `projectId`: Parent project link.

#### `Booking`
The intersection of a `Position` and a `CrewMember`.
- `status`: `BookingStatus` (Pencil/Confirmed).
- `startDate`, `endDate`: Individual booking dates (can differ from project dates).
- `notes`: Specific instructions for this crew member.

---

### 4. System & Files

#### `Document` (Project) / `CrewDocument`
Storage links for files.
- `name`: File name.
- `url`: Path to the file on Nextcloud.

#### `Link`
External URLs associated with a project.

#### `SystemSetting`
Global key-value pairs.
- `key`: Identifier (e.g., `NEXTCLOUD_URL`).
- `value`: Config value.
