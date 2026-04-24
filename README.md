# CK Productions Project Management ERP

A professional, full-stack ERP application designed for CK Productions to manage crew databases, business relationships, production financials, and sales lifecycles.

## 🚀 Key Features

### 1. Advanced Crew Database
- **Deep Profiling**: Pronouns, identification (Passport/ID), logistical specs (License plate), and hospitality needs (Dietary/Size).
- **Professional Taxonomies**: Filter by global categories, skills, and driver's license types.
- **Rate Cards**: Multi-tiered pricing sets (8h/10h/12h/Travel/Mileage) per crew member.

### 2. Multi-Tiered Financials & Budgeting
- **Internal vs. Working Budgets**: Separate "Internal Estimates" (Admin) from "Working Budgets" (Producers).
- **Automated Calculations**: Real-time crew cost aggregation based on project bookings.
- **Expense Tracking**: Record non-personnel costs attached to specific budget lines.

### 3. Sales & Invoicing Pipeline
- **Centralized Billing**: Track project invoicing status from "In Progress" to "Paid".
- **Purchase Orders**: Support for unique PO numbers per project invoice.

### 4. Corporate Management (Companies)
- **Clients & Suppliers**: Integrated database for managing B2B relationships.
- **Talent Grouping**: Link crew members to companies for organization-based tracking.

### 5. Nextcloud Explorer
- **Live Feed**: Direct WebDAV integration to manage project files.
- **Drop Zone**: Drag-and-drop file uploads into specific project folders.

### 6. Role-Based Access Control (RBAC)
- **Data Protection**: Case-insensitive role matching (Admin, Producer, Accountant, etc.) via Keycloak.
- **Server-Side Masking**: API-level security for sensitive financial data and PII.

---

## 🛠 Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons.
- **Backend**: Node.js 24, Express.js, TypeScript.
- **Database**: PostgreSQL 15+, Prisma 7 (ORM).
- **Storage**: Nextcloud via WebDAV.
- **Auth**: Keycloak OIDC (v26 compatible).
- **Deployment**: Docker, Docker Compose, Caddy.

---

## 🚦 Quick Start (Docker)

1. **Pull and Deploy**:
   ```bash
   git pull origin main
   docker-compose up --build -d
   ```
2. **Access**:
   - Frontend: `http://localhost:5173`
   - Backend: `http://localhost:3005`

For detailed server deployment instructions, see **[DEPLOYMENT.md](./DEPLOYMENT.md)**.

---

## 📂 Project Documentation
Detailed documentation is available in the `/docs` folder:
- [API Reference](docs/api.md)
- [Database Schema](docs/database-schema.md)
- [Project Summary](docs/project-summary.md)

---
*Developed for CK Productions*
