# CK Productions Project Management ERP

A professional, full-stack ERP application designed for CK Productions to manage crew databases, business relationships, production financials, and sales lifecycles.

## 🚀 Key Features

### 1. Advanced Crew Database
- **Deep Profiling**: Pronouns, identification (Passport/ID), logistical specs (License plate), and hospitality needs (Dietary/Size).
- **Professional Taxonomies**: Filter by global categories, skills, and driver's license types (B, C, CE, etc.).
- **Rate Cards**: Multi-tiered pricing sets (8h/10h/12h/Travel/Mileage) per crew member.

### 2. Multi-Tiered Financials & Budgeting
- **Internal vs. Working Budgets**: Separate "Internal Estimates" (Admin) from "Working Budgets" (Producers).
- **Automated Calculations**: Real-time crew cost aggregation based on project bookings, travel distance, and expenses.
- **Expense Tracking**: Module for recording actual non-personnel costs attached to specific budget lines.

### 3. Sales & Invoicing Pipeline
- **Centralized Billing**: Track project invoicing status from "In Progress" to "Paid".
- **Purchase Orders**: Support for multiple unique PO numbers per project attached to individual invoices.
- **Partial Invoicing**: Manage advance payments and progress billing with automated percentage-of-budget tracking.

### 4. Corporate Management (Companies)
- **Clients & Suppliers**: Integrated database for managing B2B relationships.
- **Talent Grouping**: Link crew members to companies for organization-based tracking.

### 5. Nextcloud Explorer
- **Live Feed**: Direct WebDAV integration. View, navigate, and manage files without database overhead.
- **Drop Zone**: Drag-and-drop file uploads into specific project folders.

### 6. Role-Based Access Control (RBAC)
- **Data Protection**: Tiered visibility for sensitive financials and PII. Only Admin, Accountant, and Producer roles can access pricing and personal identifiers.
- **Server-Side Masking**: API-level data stripping ensures unauthorized users cannot access restricted information.

---

## 🛠 Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons.
- **Backend**: Node.js, Express.js.
- **Database**: PostgreSQL 17, Prisma 7 (ORM).
- **Storage**: Nextcloud via WebDAV.
- **Auth**: Keycloak OIDC.

---

## 🚦 Getting Started

### 1. Prerequisites
- Docker & Docker Compose
- Node.js (v20+)
- npm

### 2. Launching the System
1. **Infrastructure**: `docker-compose up -d`
2. **Backend**: `cd backend && npm install && npx prisma migrate dev && npm run dev`
3. **Frontend**: `cd frontend && npm install && npm run dev`

---

## 📂 Project Documentation
Detailed documentation is available in the `/docs` folder:
- [API Reference](docs/api.md)
- [Database Schema](docs/database-schema.md)
- [Project Summary](docs/project-summary.md)

---
*Developed for CK Productions*
