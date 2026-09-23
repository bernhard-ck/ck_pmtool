# Database Schema Reference

*Last Updated: 2026-04-30 (Post-Deployment Fixes)*

This document provides a detailed overview of the PostgreSQL database schema managed by Prisma.

## Enums

### `CrewType`
Defines the employment relationship of a crew member.
- `INTERNAL`: Full-time or fixed-contract internal staff.
- `FREELANCER`: External independent contractors.
- `PARTNER_STAFF`: Personnel from partner production companies.

### `BookingStatus`
7-stage recruitment workflow:
- `PROPOSED`: Internal candidate suggestion.
- `AVAILABILITY_REQUESTED`: Outreach sent to crew member.
- `PENCILED`: Soft-booking (first option).
- `CONFIRMED`: Contractually/verbally locked.
- `DECLINED`: Candidate unavailable.
- `CANCELLED_BY_CREW`: Withdrawal after interest.
- `CANCELLED_BY_PRODUCER`: Role removed or candidate swapped.

### `CompanyType`
- `CLIENT`: Entity paying for production.
- `SUPPLIER`: Vendor providing equipment/services.
- `BOTH`: Partner entities.

### `RateType`
Financial configuration for a booking:
- `RATE_CARD`: Use a standardized price from a linked rate card.
- `CUSTOM_DAY`: Manually specified rate per day.
- `CUSTOM_TOTAL`: Flat fee for the entire booking period.

### `InvoiceStatus` (Logical)
Managed as string values:
- `IN_PROGRESS`: Drafting or pending details.
- `READY`: Verified and ready for issue.
- `SENT`: Issued to client.
- `PAID`: Funds received.
- `HOLD`: Invoicing paused due to dispute or delay.

---

## Models

### 1. Personnel (Crew)

#### `CrewMember`
The central profile for all personnel.
- `id`: Unique identifier (Int, PK).
- `firstName`, `middleName`, `lastName`: Legal name components.
- `displayName`: Custom formatted name (defaults to First + Last).
- `pronouns`: Gender identity markers.
- `birthday`: PII for travel/legal booking.
- `type`: `CrewType` enum.
- `archived`: Soft-delete flag.
- `rating`: Internal performance rating (0-5 stars).
- **Logistical Specs**: 
    - `passportNumber`, `idNumber`: Travel and legal identification (Strictly Masked).
    - `licensePlate`: Access control for production sites (Visible to all users).
    - `driversLicense`: Array of categories (B, BE, C, etc.) (Visible to all users).
    - `dietary`: Allergies and preferences (Visible to all users).
    - `clothingSize`: Uniform sizing (S, M, L, etc.) (Visible to all users).
- **Relations**: Linked to emails, phones, addresses, socials, websites, categories (Crew Groups), skills (Specialized Skills), documents (internal), companies, and **RateCards**.

#### `RateCard` (Financials)
Standardized pricing sets for crew members.
- `title`: Name of the card (e.g. "Commercial 2026").
- `rate8hr`, `rate10hr`, `rate12hr`: Daily base rates.
- `travelDayRate`, `buyoutRate`: Special fees.
- `mileageRate`: Reimbursable cost per kilometer (Default rate).
- `validFrom`, `validUntil`: Validity window.

#### `CrewEmail`, `CrewPhone`, `CrewAddress`, `CrewSocial`, `CrewWebsite`
Labeled contact methods (`label`: Work, Home, Mobile, etc.) and online presence links.

#### `Category` (Crew Group), `Skill` (Specialized Skill)
Global taxonomies managed in the **Lists** module. `Skill` names are auto-upserted from `Position` roles.

---

### 2. Corporate (Companies)

#### `Company`
Database of business partners.
- `name`: Business entity name.
- `type`: `CompanyType` (Client/Supplier/Both).
- `rating`: Performance rating (0-5 stars).
- `addressStreet`, `addressCity`, `addressZip`, `addressCountry`: HQ Location.
- `phone`, `email`, `website`: Corporate contact.
- `instagram`, `linkedin`: Social presence.
- `taxId`: International tax identifier.
- `taxIdRegion`: (EU, US, TH, BR).
- `notes`: Internal corporate intelligence.
- **Relations**: Many-to-many link to `CrewMember` (representation/employment grouping) and **Projects** (as the client).

#### `CompanyContact`
Specific administrative contacts (e.g., Billing, Management).
- `name`, `role`, `email`, `phone`.

---

### 3. Task Management (System Tasks)

#### `User`
Synced from Keycloak tokens to enable task assignment within the system.
- `keycloakId`: Unique OIDC sub identifier.
- `username`, `email`, `firstName`, `lastName`: Profile data.
- `roles`: Cached RBAC roles.

#### `Task`
Actionable items that can be linked to multiple projects.
- `title`, `description`: Task details.
- `startDate`, `deadline`: Temporal bounds (controls Timeline rendering).
- `importance`: Low, Medium, High, Critical.
- `status`: To Do, In Progress, Review, Done, Archived.
- `archived`: Logical boolean flag.
- **Relations**: Linked to `User` (Creator & Assignee), `Project` (Many-to-Many), `TaskCategory`, `TaskChecklistItem`, and `TaskHistory`.

#### `TaskChecklistItem`
Sub-tasks managed via inline editing.
- `content`: Description of the sub-task.
- `isDone`: Completion status.

#### `TaskHistory`
Audit log for critical state changes.
- `changeType`: e.g. "STATUS_CHANGE", "ASSIGNMENT_CHANGE", "TASK_CREATED".
- `oldValue`, `newValue`: Stringified representation of the change.

#### `Notification`
In-app alerts.
- `title`, `message`, `type` (e.g. "TASK_ASSIGNED").
- `isRead`: Boolean toggle.

---

### 4. Projects & Logistics

#### `Project`
Main production entity.
- `name`: Unique production title.
- `description`: Scope of work.
- `status`: (Lead, In Progress, Completed, etc.).
- `location`: Primary shoot location.
- `startDate`, `endDate`: Operational window.
- `tags`: Categorization tags.
- `clientId`: Link to a `Company` (Client).
- `salesBudget`: Manual commercial target budget for invoicing.
- **Relations**: Linked to positions, dates (phases), needs, links, exports, debriefs, tasks, **budgetLines**, **expenses**, and **invoices**.

#### `ProjectBudgetLine`
Multi-tiered categorization for financial planning.
- `category`: Financial group (e.g. "Equipment", "Logistics").
- `name`: Line item name (e.g. "Camera Rental").
- `estimatedCost`: Internal total estimated cost (Admin/Accountant only).
- `workCost`: Working budget allocated to production (Producers).
- `isHidden`: Toggle to hide line item from non-admin roles.
- **Relations**: Links multiple **Expenses** and **Positions** to a budget category.

#### `ProjectExpense`
Actual non-personnel costs incurred.
- `vendor`: Supplier name.
- `description`: Detail of purchase.
- `amount`: Financial value.
- `date`: Date of expense.
- `budgetLineId`: Link to a `ProjectBudgetLine` for variance tracking.

#### `Invoice`
Tracking for client billing and purchase orders.
- `amount`: Value to be billed.
- `status`: (In Progress, Ready, Sent, Paid, Hold).
- `poNumber`: Unique Purchase Order identifier for this specific invoice.
- `description`: Label (e.g. "50% Advance Payment").
- `date`: Intended or actual invoice date.

#### `ProjectLink`
External resource tracking.
- `url`: Destination link.
- `title`: Page title (auto-fetched from metadata if null).
- `sticky`: Boolean flag to pin to top.

#### `ProjectExport`
Versioned snapshots of project requirements.
- `filename`: System generated name.
- `type`: (PDF, CSV).
- `version`: Sequential version number per project/type.

#### `Position` (Job Roles)
- `role`: Skill-mapped role name.
- `quantity`: Number of people needed for this role.
- `startDate`, `endDate`: Role-specific engagement window (may differ from project).
- `budgetLineId`: Optional link to a `ProjectBudgetLine` to aggregate personnel costs.

#### `Booking` (Allocation & Budgeting)
- `status`: `BookingStatus` enum.
- `startDate`, `endDate`: Actual confirmed booking window.
- **Financials**:
    - `rateType`: `RateType` enum.
    - `rateCardId`: Link to applied `RateCard`.
    - `selectedRate`: Label of the specific rate used (e.g., "rate10hr").
    - `customRate`: Manual fee override.
    - `totalKm`: Distance traveled.
    - `mileageExpenses`: Overridden rate per KM (defaults to rate card value).
    - `mealExpenses`, `otherExpenses`: Additional daily/period costs.
- **Relations**: Links one `CrewMember` to one `Position`.

#### `ProjectNeed` (Logistics)
- `name`: Item needed (e.g., "Truck").
- `quantity`: Amount required.
- `category`: Primary grouping (e.g., "Transport").
- `subCategory`: Finer categorization.
- `fromDate`, `untilDate`: Specific window the item is needed.

#### `ProjectDebrief` (Intelligence)
- `content`: Observation text.
- `category`: (general, technical, production, others).
- `sentiment`: (positive, negative, improvement, neutral).
- `resolved`, `important`: Operational status flags.

---

### 5. System & Files

#### Documents (Project)
Project documents are **not** stored in the local database. They are fetched in real-time from Nextcloud via WebDAV.

#### `CrewDocument`
Storage links for personnel-specific files (e.g., IDs, contracts).


---

### 6. Inventory & Assets

#### `Asset`
The core model for tracking physical equipment and consumables. Supports infinite nesting via parent-child relations.
- `id`: Unique identifier (Int, PK).
- `name`, `description`: General info.
- `serialNumber`, `barcode`: Physical identification tracking.
- `category`: Grouping label (e.g. "Camera", "Lighting").
- `status`: Current physical state (`AVAILABLE`, `IN_USE`, `BROKEN`, `MISSING`).
- `isCase`: Boolean flag for container assets (e.g. Flightcases) that hold other assets.
- `isConsumable`: Boolean flag for items that are depleted upon use (e.g. Gaff tape).
- `quantity`: Available stock count (for bulk items).
- **Logistics Data**:
  - `weight`: Weight in kilograms (Float).
  - `dimLength`, `dimWidth`, `dimHeight`: Dimensions in centimeters (Float).
- **Relations**: 
  - `parentId`, `children`: Self-relation for infinite nesting trees.
  - `locationId`: Physical warehouse location (`AssetLocation`).
  - `projectId`: Currently assigned project.
  - `assigneeId`: Currently assigned crew member (`User`).

#### `AssetLocation`
Warehouse zones or shelves.
- `name`, `description`: Location details.

#### `AssetLog`
Immutable audit trail for asset life cycles.
- `action`: Activity type (`CHECK_OUT`, `CHECK_IN`, `STATUS_CHANGE`, `CONSUME`).
- `notes`: User-provided damage reports or context.
- `createdAt`: Timestamp of event.
- **Relations**: Linked to `Asset`, `User` (who performed action), and `Project`.

#### `SystemSetting`
Global key-value pairs (e.g., `NEXTCLOUD_URL`, `OIDC_ISSUER`).