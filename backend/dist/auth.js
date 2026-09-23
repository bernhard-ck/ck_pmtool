"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireRole = exports.requireAuth = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const jwks_rsa_1 = __importDefault(require("jwks-rsa"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const client = (0, jwks_rsa_1.default)({
    jwksUri: `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}/protocol/openid-connect/certs`
});
function getKey(header, callback) {
    client.getSigningKey(header.kid, function (err, key) {
        if (err) {
            callback(err);
        }
        else {
            const signingKey = key?.getPublicKey();
            callback(null, signingKey);
        }
    });
}
const requireAuth = (req, res, next) => {
    // SECURE DEV AUTH BYPASS
    // Strictly requires NODE_ENV to NOT be 'production' AND the specific flag to be enabled.
    const isDevAuthEnabled = process.env.NODE_ENV !== 'production' && process.env.USE_DEV_AUTH === 'true';
    if (isDevAuthEnabled) {
        console.log(`[AUTH] Secure Dev Auth Bypass active. Injecting role: ${process.env.DEV_AUTH_ROLE}`);
        req.user = {
            sub: 'dev-user-id',
            preferred_username: 'dev-user',
            email: 'dev@example.com',
            given_name: 'Dev',
            family_name: 'User',
            roles: [process.env.DEV_AUTH_ROLE || 'Admin']
        };
        return next();
    }
    const authHeader = req.headers.authorization;
    const queryToken = req.query.token;
    if (!authHeader && !queryToken) {
        return res.status(401).json({ error: 'Missing authorization header or token' });
    }
    let token;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
    }
    else if (queryToken) {
        token = queryToken;
    }
    else {
        return res.status(401).json({ error: 'Invalid authorization format' });
    }
    console.log(`[AUTH] Verifying token (Source: ${queryToken ? 'Query' : 'Header'})...`);
    const keycloakUrl = process.env.KEYCLOAK_URL?.replace(/\/$/, '');
    const expectedIssuer = `${keycloakUrl}/realms/${process.env.KEYCLOAK_REALM}`;
    const expectedAudience = process.env.KEYCLOAK_CLIENT_ID;
    jsonwebtoken_1.default.verify(token, getKey, {
        issuer: expectedIssuer
    }, (err, decoded) => {
        if (err) {
            console.error('[AUTH] Token verification failed:', err.message);
            return res.status(401).json({ error: 'Invalid token' });
        }
        // Manual audience check: allow the configured client_id OR 'account'
        const aud = Array.isArray(decoded.aud) ? decoded.aud : [decoded.aud];
        const isAuthorizedAudience = aud.includes(expectedAudience) || aud.includes('account');
        if (!isAuthorizedAudience) {
            console.error('[AUTH] Audience mismatch:', decoded.aud, 'expected:', expectedAudience);
            return res.status(401).json({ error: 'Invalid audience' });
        }
        // Keycloak typically puts roles in realm_access.roles, but we check both common locations
        const roles = Array.from(new Set([
            ...(decoded.realm_access?.roles || []),
            ...(decoded.roles || [])
        ]));
        console.log(`[AUTH] Token verified for: ${decoded.preferred_username}. Roles: [${roles.join(', ')}]`);
        req.user = {
            sub: decoded.sub,
            preferred_username: decoded.preferred_username,
            email: decoded.email,
            given_name: decoded.given_name,
            family_name: decoded.family_name,
            roles: roles
        };
        next();
    });
};
exports.requireAuth = requireAuth;
const requireRole = (allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const userRoles = req.user.roles.map(r => r.toLowerCase());
        const allowed = allowedRoles.map(r => r.toLowerCase());
        const hasRole = userRoles.some(role => allowed.includes(role));
        if (!hasRole) {
            console.warn(`[AUTH] User ${req.user.preferred_username} lacks required roles: ${allowedRoles.join(', ')}`);
            return res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
        }
        next();
    };
};
exports.requireRole = requireRole;
