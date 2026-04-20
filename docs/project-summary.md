# CK Productions - Project Genesis & Technical Summary

## 1. Project Overview
**CK Productions ERP** is a full-stack application designed to modernize production management. It integrates crew database management, project tracking, production logistics (Needs), financial budgeting, and automated file storage (Nextcloud).

## 2. Evolution & Milestones

### Phase 1: Foundation (April 17, 2026)
- **Tech Stack**: React (Vite) + Tailwind CSS, Node.js + Express, PostgreSQL 17 + Prisma 7.
- **Infrastructure**: Initial schema and Dockerized environment.

### Phase 2: Advanced Crew Database (April 17-18, 2026)
- **Profiling**: Detailed crew specs, homebase tracking, and internationalized phone validation.

### Phase 3: Project Management & Nextcloud (April 18, 2026)
- **Integrated Storage**: Automated Nextcloud logic via WebDAV.
- **Modular UI**: Tabbed project details (Crewing, Documents, Needs, Assets).

### Phase 4: Production Requirements (Needs) (April 18, 2026)
- **Logistics**: Categorized requirements and smart date shifting.

### Phase 5: Auth, Exports & Advanced Crewing (April 19, 2026)
- **Identity**: Keycloak OIDC integration with role-based navigation.
- **Reporting**: Professional PDF/CSV exports with versioning.
- **External Resources**: "Links" tab with smart title fetching and media embeds.

### Phase 6: Financials & Secure RBAC (April 20, 2026 - Current)
- **Financial Architecture**: Introduced **Rate Cards** for crew members (multiple named cards with 8h/10h/12h/travel/mileage rates).
- **Smart Budgeting**: Automated booking calculations based on distance (KM), daily rates, and manually added expenses (Meals, Other).
- **Data Protection**: Implemented **Server-Side Masking** to secure HR and financial records. Only Admin, Accountant, and Producer roles can access pricing and personal identifiers.
- **Localization**: Developed `EuropeanNumberInput` to support natural data entry using commas for decimals across all financial fields.
- **Scalability**: Overhauled crew allocation with a searchable, result-limited dropdown to handle large databases efficiently.

## 3. Technical Insights & Architecture Patterns

### A. Authentication & Security
- **Pattern**: JWT verification middleware with server-side masking.
- **Insight**: Masking data at the API layer (rather than just hiding it in the UI) ensures that unauthorized users cannot inspect sensitive JSON payloads in the browser console.

### B. Financial Calculation Engine
- **Pattern**: Centralized calculation helpers (`calculateBookingTotal`) shared across views.
- **Insight**: Real-time aggregation at the booking, position, and project levels provides producers with immediate budgetary feedback during the crewing phase.

### C. Scalable Allocation
- **Pattern**: Searchable components with limited initial result sets.
- **Insight**: Filtering large datasets before rendering prevents UI lag and improves focus on the most qualified personnel.

## 4. Current Architecture State

### Backend
- **Prisma Schema**: Expanded with `RateCard` and updated `Booking` models.
- **Middleware**: Dynamic masking applied to `/api/crew` and `/api/projects` endpoints based on user roles.

### Frontend
- **State Management**: Localized string-to-float conversion ensures "input safety" during data entry of European-formatted numbers.
- **RBAC**: Tab visibility and field-level rendering are strictly controlled via the `useAuth` hook.

## 5. Future Roadmap
1. **Automated Contracting**: PDF contract generation using rate card data.
2. **Conflict Detection**: Automated alerts for crew double-bookings.
3. **Email Integration**: Automated notifications for booking status changes.

---
*Created: April 18, 2026 | Last Updated: Session Summary (April 20, 2026)*
