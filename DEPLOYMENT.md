# Deployment Guide

This document provides instructions for deploying the CK Productions PM Tool using Docker Compose and Caddy.

## 🏗 System Architecture
- **Frontend**: `https://stag.pm.ck.productions` (Container port 5173)
- **Backend**: `https://api.pm.ck.productions` (Container port 3005)
- **Database**: External PostgreSQL (via `postgres-stack_postgres_net`)
- **Proxy**: Caddy (via `caddy_shared`)

---

## 1. Prerequisites
- Docker and Docker Compose installed.
- Access to existing `postgres-stack_postgres_net` and `caddy_shared` networks.
- Keycloak server (v26 recommended).

---

## 2. Environment Configuration

### Root `.env` (Optional)
The `docker-compose.yml` can read from a `.env` file in the root, or you can export variables manually.

**Required Variables:**
```bash
# Database
DATABASE_URL=postgresql://user:password@postgres:5432/ck_productions?schema=public

# Keycloak
KEYCLOAK_URL=https://auth.ck.productions
KEYCLOAK_REALM=ck-productions
KEYCLOAK_CLIENT_ID=ck_projectmanagement_dev

# Frontend
VITE_API_URL=https://api.pm.ck.productions
```

---

## 3. Keycloak Setup (Crucial)

### Role Mapping
The application uses case-insensitive matching, but roles must be present in the token.
1. Go to your Client -> **Client Scopes** -> **dedicated**.
2. **Add Mapper** -> **User Realm Role**.
3. Set **Token Claim Name** to `roles` and ensure **Multivalued** is **On**.

### Audience Mapping
If you get 401 errors, ensure the client ID is in the token audience.
1. Go to Client -> **Client Scopes** -> **dedicated**.
2. **Add Mapper** -> **Audience**.
3. Set **Included Client Audience** to your client ID (e.g., `ck_projectmanagement_dev`).

---

## 4. Docker Deployment

1. **Pull latest code**:
   ```bash
   git pull origin main
   ```

2. **Deploy the stack**:
   ```bash
   docker-compose up --build -d
   ```

3. **Verify running containers**:
   ```bash
   docker ps | grep ck-pm
   ```

---

## 5. Caddy Configuration

Add the following to your `Caddyfile`:

```caddy
# Frontend
stag.pm.ck.productions {
  reverse_proxy ck-pm-frontend:5173 {
    header_up X-Forwarded-Proto {scheme}
  }
}

# Backend API
api.pm.ck.productions {
  reverse_proxy ck-pm-backend:3005 {
    header_up X-Forwarded-Proto {scheme}
  }
}
```

---

## 🚦 Troubleshooting

### Check Backend Logs
To see authentication errors or database connection issues:
```bash
docker-compose logs -f backend
```

### Manual Database Migrations
If you need to force a schema update:
```bash
docker exec -it ck-pm-backend npx prisma migrate deploy
```

### Vite Host Blocking
If you change domains, update `frontend/vite.config.ts` in the `allowedHosts` array.

---

## 🛠 Manual Deployment (Legacy)
If not using Docker:
1. `backend`: `npm install && npm run build && npm run start` (Requires `.env`)
2. `frontend`: `npm install --legacy-peer-deps && npm run build && npm run preview -- --port 5173 --host`
