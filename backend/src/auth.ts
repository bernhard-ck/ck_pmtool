import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import jwksClient from 'jwks-rsa';
import dotenv from 'dotenv';

dotenv.config();

const client = jwksClient({
  jwksUri: `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}/protocol/openid-connect/certs`
});

function getKey(header: any, callback: any) {
  client.getSigningKey(header.kid, function (err, key) {
    if (err) {
      callback(err);
    } else {
      const signingKey = key?.getPublicKey();
      callback(null, signingKey);
    }
  });
}

export interface AuthUser {
  sub: string;
  preferred_username: string;
  email?: string;
  given_name?: string;
  family_name?: string;
  roles: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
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
  const queryToken = req.query.token as string;
  
  if (!authHeader && !queryToken) {
    return res.status(401).json({ error: 'Missing authorization header or token' });
  }

  let token: string;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (queryToken) {
    token = queryToken;
  } else {
    return res.status(401).json({ error: 'Invalid authorization format' });
  }

  console.log(`[AUTH] Verifying token (Source: ${queryToken ? 'Query' : 'Header'})...`);

  const keycloakUrl = process.env.KEYCLOAK_URL?.replace(/\/$/, '');
  const expectedIssuer = `${keycloakUrl}/realms/${process.env.KEYCLOAK_REALM}`;
  const expectedAudience = process.env.KEYCLOAK_CLIENT_ID;

  jwt.verify(token, getKey, {
    issuer: expectedIssuer
  }, (err, decoded: any) => {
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

export const requireRole = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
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
