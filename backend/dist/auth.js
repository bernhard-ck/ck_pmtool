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
            roles: [process.env.DEV_AUTH_ROLE || 'Admin']
        };
        return next();
    }
    const authHeader = req.headers.authorization;
    console.log(`[AUTH] Checking Authorization header: ${authHeader ? 'Present' : 'Missing'}`);
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing or invalid authorization header' });
    }
    const token = authHeader.split(' ')[1];
    console.log(`[AUTH] Verifying token...`);
    jsonwebtoken_1.default.verify(token, getKey, {
        audience: process.env.KEYCLOAK_CLIENT_ID,
        issuer: `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}`
    }, (err, decoded) => {
        if (err) {
            console.error('[AUTH] Token verification failed:', err.message);
            return res.status(401).json({ error: 'Invalid token' });
        }
        // Keycloak typically puts roles in realm_access.roles
        const roles = decoded.realm_access?.roles || [];
        req.user = {
            sub: decoded.sub,
            preferred_username: decoded.preferred_username,
            email: decoded.email,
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
        const hasRole = req.user.roles.some(role => allowedRoles.includes(role));
        if (!hasRole) {
            console.warn(`[AUTH] User ${req.user.preferred_username} lacks required roles: ${allowedRoles.join(', ')}`);
            return res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
        }
        next();
    };
};
exports.requireRole = requireRole;
