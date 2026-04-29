# CK Productions API Documentation

*Last Updated: 2026-04-29 (Session Summary)*

## Base URL
`http://localhost:3001`

## Authentication & RBAC
All endpoints (except `/health`) require an OpenID Connect (Keycloak) Bearer Token in the `Authorization` header.
- **Header**: `Authorization: Bearer <token>`
- **Role-Based Access Control (RBAC)**: Sensitive data is masked based on the user's role.
    - **Authorized Roles**: `Admin`, `Accountant`, `Producer`, `External Producer`.
    - **Tiered Masking**:
        - `Admin`/`Accountant`: Full access to all financials (Estimates, Work Budgets, Invoices).
        - `Producer`/`External Producer`: Access to Work Budgets and Actual Expenses. Estimates and hidden lines are masked.
        - `Crew`/`Assistant`: Financial data and sensitive HR fields (passport numbers, etc.) are completely removed. Logistics (License plates) and Hospitality (dietary, sizing) are visible.
        - **Tasks**: Filtered per user. Admins see all; Producers see owned/assigned/project tasks; External Producers see only owned/assigned.

## Users
- **GET** `/api/users`: Returns all synchronized users (id, username, email, firstName, lastName, roles) for task assignment. Synced automatically via middleware.

## Tasks & Notifications
- **GET** `/api/tasks`: Returns tasks filtered by RBAC and query parameters (`status`, `assigneeId`, `projectId`, etc.). Includes multi-select array filtering.
- **GET** `/api/tasks/export`: Exports the currently filtered task list as a `CSV` or `PDF`.
- **POST** `/api/tasks`: Creates a new task and associated checklists.
- **GET** `/api/tasks/:id`: Fetches complete task details, including audit history.
- **PUT** `/api/tasks/:id`: Updates task details, checklists, and triggers history/notification events.
- **POST** `/api/tasks/:id/duplicate`: Creates a copy of an existing task.
- **DELETE** `/api/tasks/:id`: Removes a task.
- **GET** `/api/notifications`: Fetches the current user's unread task assignment alerts.
- **PUT** `/api/notifications/:id/read`: Marks a specific notification as read.

## Projects
- **GET** `/api/projects`: Returns all projects. Includes masked `budgetLines`, `expenses`, `invoices`, and `client`.
- **GET** `/api/projects/:id`: Returns full project details with deep nested relations.
- **POST** `/api/projects`: Creates a new project. Supports `clientId` and `salesBudget`.
- **PUT** `/api/projects/:id`: Updates a project.
- **DELETE** `/api/projects/:id`: Deletes a project and all associated data.

## Project Budget Lines
- **POST** `/api/projects/:id/budget-lines`: Creates a new budget line item.
    - *RBAC*: `estimatedCost` and `isHidden` can only be set by Admin/Accountant.
- **PUT** `/api/budget-lines/:id`: Updates a budget line.
- **DELETE** `/api/budget-lines/:id`: Removes a budget line.

## Project Expenses
- **POST** `/api/projects/:id/expenses`: Records an actual non-personnel expense.
- **PUT** `/api/expenses/:id`: Updates an expense record.
- **DELETE** `/api/expenses/:id`: Removes an expense record.

## Project Invoices & POs
- **POST** `/api/projects/:id/invoices`: Records a new invoice/billing entry. Supports `poNumber`, `amount`, and `status`.
- **PUT** `/api/invoices/:id`: Updates an invoice record or status.
- **DELETE** `/api/invoices/:id`: Removes an invoice record.

## Positions & Bookings
- **POST** `/api/projects/:projectId/positions`: Adds a job position. Supports `budgetLineId` for cost allocation.
- **PATCH** `/api/positions/:id`: Updates position details.
- **DELETE** `/api/positions/:id`: Removes a position and its bookings.
- **POST** `/api/positions/:positionId/book`: Allocates a crew member.
- **PATCH** `/api/bookings/:id`: Updates a booking (Status, Financials).
- **DELETE** `/api/bookings/:id`: Removes a booking.

## Documents & Nextcloud
- **GET** `/api/projects/:id/documents`: Lists live directory contents from Nextcloud.
- **GET** `/api/projects/:id/documents/download`: Streams a file from Nextcloud.
- **POST** `/api/projects/:id/documents`: Uploads a file to Nextcloud.

## Settings & Global Lists
- **GET** `/api/settings/categories`, `/api/settings/skills`, `/api/settings/phases`.
- Taxonomies are auto-synchronized during crewing operations.

## Health Check
- **GET** `/health`: Public system status check.
