# Session Summary - April 22, 2026

## 1. Accomplishments
*   **Sales & Invoicing Module**: Implemented a dedicated "Sales" page with a centralized project billing overview, accessible only to Admin and Accountant roles.
*   **Multi-Tiered Budgeting**: Introduced dual-layer budgeting (Internal Estimates vs. Working Budgets) with line-item "hidden" flags for restricted roles.
*   **Actual Expense Tracking**: Enabled recording of non-personnel costs (vendors, equipment) and their aggregation into budget line variances.
*   **Purchase Order Management**: Moved PO tracking from the project level to individual invoices, allowing multiple POs per project.
*   **Enhanced Sales Controls**: Added inline target budget editing and multi-column sorting (Budget, To be Invoiced, Invoiced, Paid) to the Sales overview.
*   **UX Stabilizations**: Implemented smart dropdown positioning (upwards/downwards based on space) and system-wide safety guards to prevent UI crashes on partial data loads.
*   **Pricing Display Fixes**: Corrected logic that hid pricing for crew without rate cards even when custom rates were applied.

## 2. Technical Changes
*   **Database Schema**:
    *   Added `ProjectBudgetLine`, `ProjectExpense`, and `Invoice` models.
    *   Linked `Position` to `ProjectBudgetLine` for crew cost aggregation.
    *   Moved `poNumber` from `Project` to `Invoice`.
    *   Added `salesBudget` and `clientId` to `Project`.
*   **Backend API**:
    *   Implemented fresh-object masking for all sensitive entities (Crew, Company, Booking, BudgetLine, Expense, Invoice) to prevent circular reference serialization errors.
    *   Added CRUD routes for Budget Lines, Expenses, and Invoices.
    *   Added detailed logging to the project details route for better observability.
*   **Frontend**:
    *   Created `SalesOverview.tsx` component.
    *   Updated `ProjectDashboard.tsx` and `BookingOverview.tsx` with smart dropdown positioning and extensive null-safety guards.
    *   Synchronized `hasSensitiveAccess` to include the `External Producer` role.

## 3. Documentation & Environment
*   **README**: Updated with current Phase 7 features and tech stack.
*   **API Docs**: Expanded with new financial and invoicing endpoints while preserving Nextcloud references.
*   **Database Schema**: Fully synchronized with the latest migration.
*   **Git Integrity**: Explicitly updated `.gitignore` to exclude `.env` but include `.env.example` across the codebase.

## 4. Next Steps
*   **Contract Generation**: Implement automated PDF contract generation using rate card and project data.
*   **Availability Requests**: Add automated email triggers based on booking status changes.
*   **Advanced Dashboards**: Create visual financial reports for multi-project performance tracking.
