Edit  database-schema.md → Accepted (+33, -22)

        1   # Database Schema Reference
        2
        3 - *Last Updated: 2026-04-19 (Session 3)*
        3 + *Last Updated: 2026-04-20 (Session Summary)*
        4
        5  This document provides a detailed overview of the PostgreSQL database schema managed by
           Prisma.
        6
        8
        9   ### `CrewType`
       10   Defines the employment relationship of a crew member.
       11 - - `INTERNAL` (Renamed from EMPLOYEE)
       11 + - `INTERNAL`
       12   - `FREELANCER`
       13   - `PARTNER_STAFF`
       14
      ══════════════════════════════════════════════════════════════════════════════════════════════════
       27   - `SUPPLIER`
       28   - `BOTH`
       29
       30 + ### `RateType`
       31 + Financial configuration for a booking:
       32 + - `RATE_CARD`: Use a standardized price from a linked rate card.
       33 + - `CUSTOM_DAY`: Manually specified rate per day.
       34 + - `CUSTOM_TOTAL`: Flat fee for the entire booking period.
       35 +
       36   ---
       37
       38   ## Models
      ══════════════════════════════════════════════════════════════════════════════════════════════════
       45   - `displayName`: Custom formatted name.
       46   - `type`: `CrewType` enum.
       47   - `archived`: Soft-delete flag.
       48 + - `rating`: Internal performance rating (0-5 stars).
       49  - **Logistical Specs**: `passportNumber`, `idNumber`, `licensePlate`, `driversLicense`
           (String[]), `dietary`, `clothingSize`.
       43 - - **Relations**: Linked to emails, phones, addresses, socials, websites, categories, skills,
          documents (internal), and companies.
      ══════════════════════════════════════════════════════════════════════════════════════════════════
       50 + - **Relations**: Linked to emails, phones, addresses, socials, websites, categories, skills,
          documents (internal), companies, and **RateCards**.
       51
       52 + #### `RateCard` (Financials)
       53 + Standardized pricing sets for crew members.
       54 + - `title`: Name of the card (e.g. "Commercial 2026").
       55 + - `rate8hr`, `rate10hr`, `rate12hr`: Daily base rates.
       56 + - `travelDayRate`, `buyoutRate`: Special fees.
       57 + - `mileageRate`: Reimbursable cost per kilometer.
       58 + - `validFrom`, `validUntil`: Validity window.
       59 +
       60   #### `CrewEmail`, `CrewPhone`, `CrewAddress`, `CrewSocial`, `CrewWebsite`
       61   Labeled contact methods and online presence links.
       62
      ══════════════════════════════════════════════════════════════════════════════════════════════════
       71   Database of business partners.
       72   - `name`: Business entity name.
       73   - `type`: `CompanyType` (Client/Supplier/Both).
       74 + - `rating`: Performance rating (0-5 stars).
       75   - `taxId`: International tax identifier.
       76   - `taxIdRegion`: (EU, US, TH, BR).
       77   - `notes`: Internal corporate intelligence.
       62 - - **Relations**: Many-to-many link to `CrewMember` (for grouping talent by
          representation/employer).
      ══════════════════════════════════════════════════════════════════════════════════════════════════
       78 + - **Relations**: Many-to-many link to `CrewMember`.
       79
       80   #### `CompanyContact`
       81   Specific administrative contacts (e.g., Billing, Management).
      ══════════════════════════════════════════════════════════════════════════════════════════════════
       93
       94   #### `ProjectLink`
       95   External resource tracking.
       80 - - `url`: Destination link.
       81 - - `title`: Page title (auto-fetched if null).
       82 - - `sticky`: Pinned status.
      ══════════════════════════════════════════════════════════════════════════════════════════════════
       96
       84 - #### `ProjectExport`
       85 - Versioned snapshots of project requirements.
       86 - - `filename`: System generated name.
       87 - - `type`: (PDF, CSV).
       88 - - `version`: Sequential version number per project/type.
       89 -
      ══════════════════════════════════════════════════════════════════════════════════════════════════
       97   #### `Position` (Job Roles)
       98   - `role`: Skill-mapped role name.
       99   - `quantity`: Number of people needed for this role.
      100   - `startDate`, `endDate`: Role-specific engagement window.
      101
       95 - #### `Booking` (Allocation)
      ══════════════════════════════════════════════════════════════════════════════════════════════════
      102 + #### `Booking` (Allocation & Budgeting)
      103   - `status`: `BookingStatus` enum.
      104   - `startDate`, `endDate`: Actual confirmed booking window.
      105 + - **Financials**:
      106 +     - `rateType`: `RateType` enum.
      107 +     - `rateCardId`: Link to applied `RateCard`.
      108 +     - `selectedRate`: Label of the specific rate used (e.g., "rate10hr").
      109 +     - `customRate`: Manual fee override.
      110 +     - `totalKm`: Distance traveled.
      111 +     - `mileageExpenses`: Overridden rate per KM (defaults to rate card value).
      112 +     - `mealExpenses`, `otherExpenses`: Additional daily/period costs.
      113   - **Relations**: Links one `CrewMember` to one `Position`.
      114
      115   #### `ProjectNeed` (Logistics)
      101 - - `name`: Item needed (e.g., "Truck").
      102 - - `quantity`: Amount required (default 1).
      ══════════════════════════════════════════════════════════════════════════════════════════════════
      116 + - `name`: Item needed.
      117 + - `quantity`: Amount required.
      118   - `category`: Primary grouping.
      104 - - `subCategory`: Finer categorization.
      105 - - `fromDate`, `untilDate`: Requirement window.
      ══════════════════════════════════════════════════════════════════════════════════════════════════
      119
      120   #### `ProjectDebrief` (Intelligence)
      121   - `content`: Observation text.
      109 - - `category`: (general, technical, production, others).
      110 - - `sentiment`: (positive, negative, improvement, thanks, neutral).
      111 - - `resolved`, `important`: Operational status flags.
      ══════════════════════════════════════════════════════════════════════════════════════════════════
      122 + - `sentiment`: (positive, negative, improvement, neutral).
      123
      124   ---
      125
      126   ### 4. System & Files
      127
      128   #### Documents (Project)
      118 - Project documents are **not** stored in the local database. They are fetched in real-time
          from Nextcloud.
      ══════════════════════════════════════════════════════════════════════════════════════════════════
      129 + Project documents are fetched in real-time from Nextcloud.
      130
      131   #### `CrewDocument`
      132   Storage links for personnel-specific files (e.g., IDs, contracts).


✦ I am updating the docs/api.md file to include the new position management endpoints, the extended crew and
  project endpoints, and the role-based masking logic for financial data.

  ✓  ReadFile  docs/api.md

✦ I am updating the docs/api.md file to include the new position management endpoints, the extended booking
  and crew endpoints with advanced financial support, and the role-based data masking logic.

  ✓  Edit  api.md → Accepted (+24, -22)

       1   # CK Productions API Documentation
       2
       3 - *Last Updated: 2026-04-19 (Session 3)*
       3 + *Last Updated: 2026-04-20 (Session Summary)*
       4
       5   ## Base URL
       6   `http://localhost:3001`
       7
       8 - ## Authentication
       8 + ## Authentication & RBAC
       9   All endpoints (except `/health`) require an OpenID Connect (Keycloak) Bearer Token in the
           `Authorization` header.
      10   - **Header**: `Authorization: Bearer <token>`
      11 - - **Dev Bypass**: When `USE_DEV_AUTH=true` in `.env`, any request without a token is treated
         as an Admin (or as configured).
      11 + - **Role-Based Access Control (RBAC)**: Sensitive data (Financials and HR records) is masked
         based on the user's role.
      12 +     - **Authorized Roles**: `Admin`, `Accountant`, `Producer`.
      13 +     - **Protected Data**: Rate cards, individual performance ratings, passport/ID numbers,
         internal notes, and project budget totals.
      14
      15   ## Crew Members
      16   - **GET** `/api/crew`: Returns all crew members.
      17     - Query Params: `search`, `type`, `category`, `skill`, `license`, `archived` (true/false).
      16 - - **POST** `/api/crew`: Creates a new crew member.
      17 - - **PUT** `/api/crew/:id`: Updates an existing crew member. Supports partial updates.
      18 +   - *RBAC*: Automatically masks sensitive fields if the user is unauthorized.
      19 + - **GET** `/api/crew/:id`: Returns a single crew member with full masked profile.
      20 + - **POST** `/api/crew`: Creates a new crew member. Supports nested `rateCards`.
      21 + - **PUT** `/api/crew/:id`: Updates an existing crew member. Supports partial updates and
         `rateCards`.
      22   - **DELETE** `/api/crew/:id`: Deletes a crew member and related sub-entities.
      23
      24   ## Companies
      30
      31   ## Projects
      32   - **GET** `/api/projects`: Returns all projects with fill rates and status.
      29 - - **GET** `/api/projects/:id`: Returns full project details (positions, dates, needs, links,
         exports, debriefs).
      33 +   - *RBAC*: Masking applied to all nested booking financials.
      34 + - **GET** `/api/projects/:id`: Returns full project details.
      35   - **POST** `/api/projects`: Creates a new project.
      36   - **PUT** `/api/projects/:id`: Updates a project.
      37   - **DELETE** `/api/projects/:id`: Deletes a project and all associated data.
      38
      34 - ## Project Links (NEW)
      39 + ## Positions & Bookings (UPDATED)
      40 + - **POST** `/api/projects/:projectId/positions`: Adds a job position.
      41 + - **PATCH** `/api/positions/:id`: Updates position details (role, quantity, dates). (NEW)
      42 + - **DELETE** `/api/positions/:id`: Removes a position and its bookings. (NEW)
      43 + - **POST** `/api/positions/:positionId/book`: Allocates a crew member.
      44 +     - *Logic*: Auto-assigns the default rate card if available.
      45 + - **PATCH** `/api/bookings/:id`: Updates a booking. Supports status, notes, dates, and
         **Financial Configuration** (rateType, rateCardId, selectedRate, customRate, totalKm,
         expenses).
      46 + - **DELETE** `/api/bookings/:id`: Removes a booking.
      47 +
      48 + ## Project Links
      49   - **POST** `/api/projects/:id/links`: Adds an external resource.
      36 -   - Body: `{ url, title, sticky }`
      37 -   - *Logic*: If `title` is empty, the backend fetches the page's HTML `<title>` tag.
      ══════════════════════════════════════════════════════════════════════════════════════════════════
      50   - **PUT** `/api/links/:id`: Updates link details.
      51   - **DELETE** `/api/links/:id`: Removes a link.
      52
      41 - ## Project Exports (NEW)
      42 - - **POST** `/api/projects/:id/exports`: Generates a professional export.
      43 -   - Body: `{ type: "PDF" | "CSV" }`
      44 -   - *Note*: PDF generation uses `pdfkit-table`. Files are versioned.
      45 - - **GET** `/api/exports/:id/download`: Streams a previously generated file from the server.
      ══════════════════════════════════════════════════════════════════════════════════════════════════
      53 + ## Project Exports
      54 + - **POST** `/api/projects/:id/exports`: Generates a professional export (PDF/CSV).
      55 + - **GET** `/api/exports/:id/download`: Streams a generated file.
      56
      57   ## Production Requirements (Needs)
      58   - **POST** `/api/projects/:id/needs`: Adds a requirement.
      ══════════════════════════════════════════════════════════════════════════════════════════════════
      69   - **GET** `/api/projects/:id/documents/download`: Streams a file from Nextcloud.
      70   - **POST** `/api/projects/:id/documents`: Uploads a file to Nextcloud.
      71
      62 - ## Positions & Bookings (UPDATED)
      63 - - **POST** `/api/projects/:projectId/positions`: Adds a job position.
      64 -   - Body: `{ role, quantity, startDate, endDate }`
      65 -   - *Note*: `role` is auto-upserted into the global skills taxonomy.
      66 - - **POST** `/api/positions/:positionId/book`: Allocates a crew member.
      67 - - **PATCH** `/api/bookings/:id`: Updates a booking status (7-stage flow).
      68 - - **DELETE** `/api/bookings/:id`: Removes a booking.
      69 -
      72   ## Settings & Lists
      73   - **GET** `/api/settings/categories`, `/api/settings/skills`, `/api/settings/phases`.
      74   - **GET** `/api/settings/needs/suggestions`.


✦ I am updating the docs/project-summary.md file to reflect the new advanced financial tracking, RBAC
  security, and localization features implemented today.

  ✓  ReadFile  docs/project-summary.md

✦ I am updating the docs/project-summary.md file to incorporate the latest advancements in crew financials,
  advanced crewing operations, and localized standard data entry, ensuring the technical overview reflects
  the current state of the application.

  ✓  Edit  project-summary.md → Accepted (+33, -33)

       1   # CK Productions - Project Genesis & Technical Summary
       2
       3   ## 1. Project Overview
       4 - **CK Productions ERP** is a full-stack application designed to modernize production
         management. It integrates crew database management, project tracking, production logistics
         (Needs), and automated file storage (Nextcloud).
       4 + **CK Productions ERP** is a full-stack application designed to modernize production
         management. It integrates crew database management, project tracking, production logistics
         (Needs), financial budgeting, and automated file storage (Nextcloud).
       5
       6   ## 2. Evolution & Milestones
       7
       8   ### Phase 1: Foundation (April 17, 2026)
       9   - **Tech Stack**: React (Vite) + Tailwind CSS, Node.js + Express, PostgreSQL 17 + Prisma 7.
      10 - - **Database**: Initial schema established with models for `CrewMember`, `Project`,
         `Position`, and `Booking`.
      11 - - **Infrastructure**: Dockerized PostgreSQL environment for consistent development.
      10 + - **Infrastructure**: Initial schema and Dockerized environment.
      11
      12   ### Phase 2: Advanced Crew Database (April 17-18, 2026)
      14 - - **Profiling**: Implemented detailed crew profiles including pronouns, homebase tracking,
         multiple contact methods, and technical/logistical specs (driver's licenses, specialized
         equipment).
      15 - - **Internationalization**: Integrated Belgian-default phone validation while supporting
         international formats.
      13 + - **Profiling**: Detailed crew specs, homebase tracking, and internationalized phone
         validation.
      14
      15   ### Phase 3: Project Management & Nextcloud (April 18, 2026)
      18 - - **Integrated Storage**: Automated Nextcloud folder creation via WebDAV.
      19 - - **Automated Workflow**: Folder structure:
         `[Root]/ck-projectmanagement/projects/[ProjectName]`.
      20 - - **Tabbed Interface**: Developed a modular project detail modal (Overview, Crewing,
         Documents, Needs, Assets, Schedule).
      16 + - **Integrated Storage**: Automated Nextcloud logic via WebDAV.
      17 + - **Modular UI**: Tabbed project details (Crewing, Documents, Needs, Assets).
      18
      19   ### Phase 4: Production Requirements (Needs) (April 18, 2026)
      23 - - **Logistics Logic**: Categorized requirements system with "Learn-as-you-go" suggestions.
      24 - - **Smart Date Adjustment**: Implemented single-day shifting (+/-) for production dates.
      20 + - **Logistics**: Categorized requirements and smart date shifting.
      21
      26 - ### Phase 5: Auth, Exports & Advanced Crewing (April 19, 2026 - Current)
      27 - - **Identity & RBAC**: Integrated Keycloak OIDC with 6 distinct roles (Admin, Producer,
         External Producer, Assistant, Accountant, Crew).
      28 - - **Secure Dev Mode**: Implemented a "Mock Auth" system for rapid local development,
         explicitly secured against production use.
      29 - - **Crewing Intelligence**: Overhauled positions with quantity tracking and strict
         skill-based allocation.
      30 - - **Document Generation**: Integrated `pdfkit-table` for professional PDF/CSV exports of
         project requirements with version history.
      31 - - **Project Links**: Added dedicated "Links" tab with smart title auto-fetching and
         collapsible media embeds (YouTube, Twitch, etc.).
      22 + ### Phase 5: Auth, Exports & Advanced Crewing (April 19, 2026)
      23 + - **Identity**: Keycloak OIDC integration with role-based navigation.
      24 + - **Reporting**: Professional PDF/CSV exports with versioning.
      25 + - **External Resources**: "Links" tab with smart title fetching and media embeds.
      26
      27 + ### Phase 6: Financials & Secure RBAC (April 20, 2026 - Current)
      28 + - **Financial Architecture**: Introduced **Rate Cards** for crew members (multiple named
         cards with 8h/10h/12h/travel/mileage rates).
      29 + - **Smart Budgeting**: Automated booking calculations based on distance (KM), daily rates,
         and manually added expenses (Meals, Other).
      30 + - **Data Protection**: Implemented **Server-Side Masking** to secure HR and financial
         records. Only Admin, Accountant, and Producer roles can access pricing and personal
         identifiers.
      31 + - **Localization**: Developed `EuropeanNumberInput` to support natural data entry using
         commas for decimals across all financial fields.
      32 + - **Scalability**: Overhauled crew allocation with a searchable, result-limited dropdown to
         handle large databases efficiently.
      33 +
      34   ## 3. Technical Insights & Architecture Patterns
      35
      36   ### A. Authentication & Security
      36 - - **Pattern**: JWT verification middleware with a dual-mode AuthProvider.
      37 - - **Insight**: Decoupling the real OIDC flow from a developer bypass ensures speed during
         testing without compromising the production security posture.
      37 + - **Pattern**: JWT verification middleware with server-side masking.
      38 + - **Insight**: Masking data at the API layer (rather than just hiding it in the UI) ensures
         that unauthorized users cannot inspect sensitive JSON payloads in the browser console.
      39
      39 - ### B. Scalable Crewing Logic
      40 - - **Pattern**: Filtering talent allocation based on many-to-many skill relations.
      41 - - **Insight**: Auto-syncing position roles into global skills ensures the database grows
         organically with the production team's terminology.
      40 + ### B. Financial Calculation Engine
      41 + - **Pattern**: Centralized calculation helpers (`calculateBookingTotal`) shared across views.
      42 + - **Insight**: Real-time aggregation at the booking, position, and project levels provides
         producers with immediate budgetary feedback during the crewing phase.
      43
      43 - ### C. File Export & Versioning
      44 - - **Pattern**: Server-side generation using streams (`pdfkit`) combined with database
         tracking for version history.
      45 - - **Insight**: Storing previous exports ensures "snapshot" integrity when production
         requirements change over time.
      44 + ### C. Scalable Allocation
      45 + - **Pattern**: Searchable components with limited initial result sets.
      46 + - **Insight**: Filtering large datasets before rendering prevents UI lag and improves focus
         on the most qualified personnel.
      47
      48   ## 4. Current Architecture State
      49
      50   ### Backend
      50 - - **Prisma Schema**: Expanded with `ProjectLink`, `ProjectExport`, and updated `Position`
         models.
      51 - - **Security**: All API routes (except `/health`) are protected by JWT verification.
      51 + - **Prisma Schema**: Expanded with `RateCard` and updated `Booking` models.
      52 + - **Middleware**: Dynamic masking applied to `/api/crew` and `/api/projects` endpoints based
         on user roles.
      53
      54   ### Frontend
      54 - - **Auth Layer**: Global `AuthProvider` handles token injection for all Axios calls.
      55 - - **RBAC**: Sidebar and navigation items are dynamically filtered based on Keycloak roles.
      55 + - **State Management**: Localized string-to-float conversion ensures "input safety" during
         data entry of European-formatted numbers.
      56 + - **RBAC**: Tab visibility and field-level rendering are strictly controlled via the
         `useAuth` hook.
      57
      58   ## 5. Future Roadmap
      58 - 1. **Assets Module**: Version tracking for media files.
      59 - 2. **Global Schedule**: Multi-project calendar view.
      60 - 3. **Conflict Detection**: Automated alerts for crew double-bookings.
      61 - 4. **Email Integration**: Automated "Availability Requested" notifications to crew.
      59 + 1. **Automated Contracting**: PDF contract generation using rate card data.
      60 + 2. **Conflict Detection**: Automated alerts for crew double-bookings.
      61 + 3. **Email Integration**: Automated notifications for booking status changes.
      62
      63   ---
      64 - *Created: April 18, 2026 | Last Updated: Session 3 (April 19, 2026)*
      64 + *Created: April 18, 2026 | Last Updated: Session Summary (April 20, 2026)*
