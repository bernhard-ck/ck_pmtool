import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { AuthProvider as OIDCProvider, useAuth as useOIDCAuth } from 'react-oidc-context';
import axios from 'axios';

interface AuthContextType {
  isAuthenticated: boolean;
  user: {
    name: string;
    email: string;
    roles: string[];
  } | null;
  token: string | null;
  login: () => void;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// SECURE DEV AUTH CHECK
// Only works if Vite is in development mode AND the flag is set.
const isDevAuthEnabled = import.meta.env.DEV && import.meta.env.VITE_USE_DEV_AUTH === 'true';

// Set initial dev-token if enabled to avoid race conditions with initial fetch calls
if (isDevAuthEnabled) {
  axios.defaults.headers.common['Authorization'] = `Bearer dev-token`;
}

const MockAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const value = useMemo(() => ({
    isAuthenticated: true,
    user: {
      name: 'Dev User',
      email: 'dev@example.com',
      roles: [import.meta.env.VITE_DEV_AUTH_ROLE || 'Admin']
    },
    token: 'dev-token',
    login: () => {},
    logout: () => alert('Logout clicked in Dev Mode'),
    isLoading: false
  }), []);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

const RealAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const auth = useOIDCAuth();

  const value = useMemo(() => ({
    isAuthenticated: auth.isAuthenticated,
    user: auth.user ? {
      name: auth.user.profile.preferred_username || auth.user.profile.name || 'User',
      email: auth.user.profile.email || '',
      roles: Array.from(new Set([
        ...((auth.user.profile as any).realm_access?.roles || []),
        ...((auth.user.profile as any).roles || [])
      ]))
    } : null,
    token: auth.user?.access_token || null,
    login: () => auth.signinRedirect(),
    logout: () => auth.signoutRedirect(),
    isLoading: auth.isLoading
  }), [auth]);

  useEffect(() => {
    if (auth.user?.access_token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${auth.user.access_token}`;
    } else if (isDevAuthEnabled) {
      axios.defaults.headers.common['Authorization'] = `Bearer dev-token`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  }, [auth.user, isDevAuthEnabled]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  if (isDevAuthEnabled) {
    console.warn('[AUTH] CK PM Tool running in SECURE DEV AUTH mode. OIDC is bypassed.');
    return <MockAuthProvider>{children}</MockAuthProvider>;
  }

  const oidcConfig = {
    authority: `${import.meta.env.VITE_KEYCLOAK_URL}/realms/${import.meta.env.VITE_KEYCLOAK_REALM}`,
    client_id: import.meta.env.VITE_KEYCLOAK_CLIENT_ID,
    redirect_uri: window.location.origin,
    onSigninCallback: () => {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  };

  return (
    <OIDCProvider {...oidcConfig}>
      <RealAuthProvider>{children}</RealAuthProvider>
    </OIDCProvider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
