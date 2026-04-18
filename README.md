# CK Productions Project Management ERP

A professional, full-stack ERP application designed for CK Productions to manage crew databases, business relationships, and production project lifecycles.

## 🚀 Key Features

### 1. Advanced Crew Database
- **Deep Profiling**: Pronouns, identification (Passport/ID), logistical specs (License plate), and hospitality needs (Dietary/Size).
- **Professional Taxonomies**: Filter by global categories, skills, and driver's license types (B, C, CE, etc.).
- **Tabbed Interface**: Clean management of complex personnel data.

### 2. Project Management Hub
- **Interactive Timelines**: Automated phase detection (Current Phase) and milestone highlighting.
- **Dynamic Gantt View**: 14-day logistics visualization anchored to project start dates.
- **Project Debrief**: Post-production feedback system with sentiment icons and resolution tracking.

### 3. Corporate Management (Companies)
- **Clients & Suppliers**: Integrated database for managing B2B relationships.
- **International Readiness**: Support for EU, US, Thai, and Brazilian Tax IDs.
- **Talent Grouping**: Link crew members to companies for organization-based tracking.

### 4. Nextcloud Explorer
- **Live Feed**: Direct WebDAV integration. View, navigate, and manage files without database overhead.
- **Drop Zone**: Drag-and-drop file uploads into specific project folders.
- **Rich Media**: High-resolution image previews and programmatic downloads.

### 5. Global Data Control (Lists)
- **Centralized Taxonomies**: Manage all skills, categories, and project phases in one place.
- **Merge Tool**: Deduplicate and cleanup global values across the entire database.

---

## 🛠 Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons.
- **Backend**: Node.js, Express.js.
- **Database**: PostgreSQL 17, Prisma 7 (ORM).
- **Storage**: Nextcloud via WebDAV.
- **Infrastructure**: Docker Compose.

---

## 🚦 Getting Started

### 1. Prerequisites
- Docker & Docker Compose
- Node.js (v20+)
- npm or yarn

### 2. Environment Setup
Create a `.env` file in the `/backend` directory:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/ck_productions"
PORT=3001
```

### 3. Launching the System
1. **Start the Database**:
   ```bash
   docker-compose up -d
   ```
2. **Setup the Backend**:
   ```bash
   cd backend
   npm install
   npx prisma db push
   npm run dev
   ```
3. **Setup the Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

### 4. Configuration
Navigate to the **Settings** page in the application to configure your Nextcloud credentials and repository root.

---

## 📂 Project Documentation
Detailed documentation is available in the `/docs` folder:
- [API Reference](docs/api.md)
- [Architecture Overview](docs/architecture.md)
- [Database Schema](docs/database-schema.md)
- [Folder Structure](docs/folder-structure.md)

---
*Developed for CK Productions*
