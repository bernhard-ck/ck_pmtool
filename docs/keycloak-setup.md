# Keycloak Setup Guide for CK Productions PM Tool

This guide explains how to configure Keycloak to work with the PM Tool.

## 1. Create a Realm
1.  Log in to your Keycloak Admin Console.
2.  Click the dropdown in the top-left corner and select **Create realm**.
3.  Set **Realm name** to `ck-productions`.
4.  Click **Create**.

## 2. Create Roles
1.  Navigate to **Realm roles** in the sidebar.
2.  Click **Create role**.
3.  Create the following roles one by one:
    -   `Admin`
    -   `Producer`
    -   `External Producer`
    -   `Production Assistant`
    -   `Accountant`
    -   `Crew`

## 3. Create a Client
1.  Navigate to **Clients** in the sidebar.
2.  Click **Create client**.
3.  Set **Client type** to `OpenID Connect`.
4.  Set **Client ID** to `ck-pm-frontend`.
5.  Click **Next**.
6.  Ensure **Standard flow** is enabled.
7.  Ensure **Client authentication** is set to **Off** (Public Client) if using standard React SPA flow. If you prefer a confidential client, set it to **On**, but you will need to handle client secrets in the frontend (not recommended for SPAs without a BFF).
8.  Click **Next**.
9.  Set **Valid redirect URIs** to:
    -   `http://localhost:5173/*` (for development)
    -   `https://your-production-domain.com/*` (for production)
10. Set **Web origins** to:
    -   `http://localhost:5173`
    -   `+` (to allow all valid redirect URIs)
11. Click **Save**.

## 4. Map Roles to Tokens
By default, realm roles should be included in the `realm_access.roles` claim. 

1.  Navigate to **Client scopes** -> **roles** (realm scope).
2.  Ensure it is assigned to the client as a **Default** or **Optional** scope.
3.  In the PM Tool, the backend will look for roles in `realm_access.roles`.

## 5. Environment Configuration
Update your `.env` files in both `frontend/` and `backend/`.

### Backend (`backend/.env`)
```env
# Keycloak Config
KEYCLOAK_URL=http://localhost:8080
KEYCLOAK_REALM=ck-productions
KEYCLOAK_CLIENT_ID=ck-pm-frontend

# Secure Dev Auth (Only works if NODE_ENV is NOT production)
USE_DEV_AUTH=true
DEV_AUTH_ROLE=Admin
```

### Frontend (`frontend/.env`)
```env
# Keycloak Config
VITE_KEYCLOAK_URL=http://localhost:8080
VITE_KEYCLOAK_REALM=ck-productions
VITE_KEYCLOAK_CLIENT_ID=ck-pm-frontend

# Secure Dev Auth (Only works in Vite DEV mode)
VITE_USE_DEV_AUTH=true
VITE_DEV_AUTH_ROLE=Admin
```
