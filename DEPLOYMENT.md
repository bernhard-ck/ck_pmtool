# Test Deployment Instructions

This document provides instructions to deploy the CK Productions PM Tool on a test server.

## 🏗 System Architecture
- **Frontend**: Port 5173
- **Backend**: Port 3005
- **Database**: PostgreSQL (Default 5432)
- **Auth**: Keycloak (Default 8080)

---

## 1. Prerequisites
Ensure the following are installed on your server:
- **Node.js** (v20 or higher)
- **npm** (v10 or higher)
- **PostgreSQL** (v15 or higher)
- **Keycloak** (Running and accessible)

---

## 2. Environment Configuration

### Backend Setup
1. Navigate to the `backend` folder:
   ```bash
   cd backend
   ```
2. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```
3. Edit `.env` and update the following:
   - `PORT=3005`
   - `DATABASE_URL`: Set your PostgreSQL connection string.
   - `KEYCLOAK_URL`: URL to your Keycloak server.

### Frontend Setup
1. Navigate to the `frontend` folder:
   ```bash
   cd frontend
   ```
2. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```
3. Edit `.env` and update the following:
   - `VITE_API_URL`: Set this to `http://<your-server-ip>:3005` (or `http://localhost:3005` if testing locally).
   - `VITE_KEYCLOAK_URL`: URL to your Keycloak server.

---

## 3. Database Initialization
From the `backend` directory, run:
```bash
npm install
npx prisma migrate deploy
```
*Note: `migrate deploy` is safer for existing databases than `migrate dev`.*

---

## 4. Building and Running

### Running Backend
In the `backend` directory:
```bash
# Build the TypeScript code
npm run build

# Start the server
npm run start
```

### Running Frontend
In the `frontend` directory:
```bash
# Install dependencies
npm install

# Build the production assets
npm run build

# To test the build locally using Vite preview:
npm run preview -- --port 5173 --host
```
*For actual production deployment, serve the `dist` folder using Nginx or Apache.*

---

## 🚦 Troubleshooting
- **CORS Issues**: Ensure the backend `.env` allows the frontend origin if you add a CORS whitelist later. Currently, it uses `cors()`.
- **Port Conflict**: If port 3005 or 5173 is busy, verify no other processes are using them:
  ```bash
  lsof -i :3005
  lsof -i :5173
  ```
- **Keycloak**: Ensure the `ck-pm-frontend` client is configured in Keycloak with correct Redirect URIs (`http://<your-server-ip>:5173/*`).
