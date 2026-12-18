'use client';

import { ClerkProvider, useAuth, useClerk } from '@clerk/nextjs';
import { createContext, useCallback, useContext } from 'react';
import { usePathname } from 'next/navigation';
import { apiFetch } from '../lib/api/client';
import { clerkEnabled } from '../lib/authMode';

const TokenGetterContext = createContext(null);
const SignOutContext = createContext(null);
const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

function TokenGetterBridge({ children }) {
  const { getToken, isLoaded } = useAuth();
  const { signOut } = useClerk();
  const pathname = usePathname();
  if (!isLoaded && ['/admin', '/club-portal', '/dhanda/portal'].some((route) => pathname === route || pathname.startsWith(`${route}/`))) {
    return <p role="status">Loading portal session…</p>;
  }
  return <SignOutContext.Provider value={signOut}><TokenGetterContext.Provider value={getToken}>{children}</TokenGetterContext.Provider></SignOutContext.Provider>;
}

export function usePortalSignOut() {
  const clerkSignOut = useContext(SignOutContext);
  return useCallback(async () => {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      if (!response.ok) throw new Error('Could not end the portal session. Please try again.');
      if (clerkSignOut) await clerkSignOut({ redirectUrl: '/login' });
      localStorage.removeItem('afterclass_auth_user');
      localStorage.removeItem('afterclass_auth_token');
      window.location.replace('/login');
    } catch (error) {
      window.alert(error.message || 'Could not sign out. Please try again.');
    }
  }, [clerkSignOut]);
}

export function AppProviders({ children }) {
  if (!clerkEnabled) return <TokenGetterContext.Provider value={null}>{children}</TokenGetterContext.Provider>;
  return <ClerkProvider publishableKey={publishableKey}><TokenGetterBridge>{children}</TokenGetterBridge></ClerkProvider>;
}

export function useApiFetch() {
  const getToken = useContext(TokenGetterContext);
  return useCallback(async (path, options = {}) => {
    if (path.startsWith('http')) return fetch(path, options);
    return apiFetch(path, options, getToken);
  }, [getToken]);
}
