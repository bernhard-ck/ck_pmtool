# CK Productions - Project Genesis & Technical Summary

## 1. Project Overview
**CK Productions ERP** is a full-stack application designed to modernize production management. It integrates crew database management, project tracking, production logistics (Needs), financial budgeting, sales/invoicing pipeline, and automated file storage (Nextcloud).

## 2. Evolution & Milestones

### Phase 1-5 (Initial Development)
- **Foundation**: React/Tailwind frontend, Node/Express backend, PostgreSQL/Prisma database.
- **Crew Database**: Advanced profiling, contact management, and searchable allocation.
- **Logistics**: Production "Needs" tracking, Nextcloud integration for project files.
- **Auth**: Keycloak OIDC integration with role-based access control.

### Phase 6: Financials & Secure RBAC (April 20, 2026)
- **Financial Architecture**: Introduced **Rate Cards** for crew members (multiple named cards).
- **Smart Budgeting**: Automated booking calculations based on distance, daily rates, and expenses.
- **Server-Side Masking**: Tiered data visibility ensuring sensitive financial data is never exposed to unauthorized roles.

### Phase 7: Sales, Invoicing & Multi-Tiered Budgeting (April 22, 2026 - Current)
- **Dual-Layer Budgeting**: Implemented separate **Internal Estimates** (Admin only) vs. **Working Budgets** (Producers).
- **Expense Tracking**: New module for recording actual non-personnel costs (equipment rentals, etc.) attached to specific budget lines.
- **Commercial Integration**: Added Client (Company) linking and independent **Sales Budgets** at the project level.
- **Sales Module**: Created a dedicated **Sales & Invoicing** page for tracking accounts receivable.
    - Support for multiple **Purchase Orders (POs)** per project at the invoice level.
    - Tracking for **Partial Invoicing** (e.g. advance payments) with statuses (Ready, Sent, Paid, Hold).
- **UI UX Stability**: Implemented smart dropdown positioning and system-wide safety guards for asynchronous data loading.


### Phase 8: Inventory & Assets Management (September 2026)
- **Asset Hierarchy**: Introduced an infinite-depth nesting system for physical assets (e.g. Cables inside a Flightcase inside a Pallet).
- **Logistics Calculator**: Real-time aggregation of total volume (m³) and weight (kg) for assets checked out to specific projects or personnel.
- **Check-in/Check-out Engine**: 
  - Advanced workflows for bulk items vs. unique serialized items.
  - Granular post-rental status updates (Returned, Missing, Broken, Consumed) handling partial check-ins.
- **Barcode & Tagging**: Full UI/UX for barcode scanning and generating printable asset tags formatted for standard A4 and Dymo printers.

## 3. Technical Insights & Architecture Patterns

### A. Tiered Role-Based Access Control (RBAC)
- **Pattern**: Middleware-driven masking with explicit object mapping.
- **Insight**: By returning fresh, mapped objects from the API (rather than spreading Prisma objects), we prevent accidental circular reference leaks and ensure 100% control over which fields reach specific users (e.g., masking crew ratings and financial estimates).

### B. Financial Aggregation Engine
- **Pattern**: Real-time cross-entity aggregation.
- **Insight**: The system automatically combines personnel costs (from project bookings) with direct expenses to provide live variance tracking against both internal and working budgets.

### C. Input Safety & Localization
- **Pattern**: Localized numeric entry via `EuropeanNumberInput`.
- **Insight**: Allowing users to enter data using their native decimal separator (comma) while processing it as valid floats in the background improves data accuracy 
---
*Created: April 18, 2026 | Last Updated: September 23, 2026*
