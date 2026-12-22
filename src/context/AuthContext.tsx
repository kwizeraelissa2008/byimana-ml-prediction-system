import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { ROLE_DEFINITIONS, type StaffRoleId } from '../config/constants';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase';
import type { StaffUser } from '../types';

interface AuthContextValue {
  user: StaffUser | null;
  firebaseUser: FirebaseUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  backendAvailable: boolean;
  authError: string | null;
  signIn: () => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<StaffUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [backendAvailable, setBackendAvailable] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncProfile = useCallback(async (fbUser: FirebaseUser) => {
    try {
      setAuthError(null);
      const token = await fbUser.getIdToken();
      const response = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        // Static host (e.g. Vercel): allow verified Firebase Google user with live ML API access
        setBackendAvailable(false);
        const displayName =
          fbUser.displayName?.trim() ||
          (fbUser.email ?? 'Staff User').split('@')[0].replace(/[._-]+/g, ' ');
        setUser({
          id: fbUser.uid,
          name: displayName,
          email: fbUser.email ?? '',
          roleId: 'director_of_studies',
          roleLabel: 'Director of Studies',
          department: 'Academic Affairs',
          active: true,
          lastActiveAt: new Date().toISOString(),
        });
        return;
      }
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Unable to verify staff account.');
      }
      const data = (await response.json()) as {
        user: {
          id: number;
          uid: string;
          fullName: string;
          email: string;
          roleId: StaffRoleId;
          roleLabel: string;
          department: string;
          active: boolean;
        };
      };
      setBackendAvailable(true);
      setUser({
        id: String(data.user.id),
        name: data.user.fullName,
        email: data.user.email,
        roleId: data.user.roleId,
        roleLabel: data.user.roleLabel,
        department: data.user.department,
        active: data.user.active,
        lastActiveAt: new Date().toISOString(),
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to complete sign-in verification.';
      setAuthError(message);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        await syncProfile(fbUser);
      } else {
        setUser(null);
        setAuthError(null);
      }
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, [syncProfile]);

  const signIn = async (): Promise<{ ok: boolean; error?: string }> => {
    setAuthError(null);
    try {
      const credential = await signInWithGoogle();
      setFirebaseUser(credential.user);
      await syncProfile(credential.user);
      return { ok: true };
    } catch (error) {
      const err = error as { code?: string; message?: string };
      let message = 'Sign-in could not be completed. Please try again.';
      if (err.code === 'auth/popup-closed-by-user') {
        message = 'Sign-in window was closed before finishing.';
      } else if (err.code === 'auth/popup-blocked') {
        message = 'Popup was blocked by your browser. Allow popups for this site and try again.';
      } else if (err.message) {
        message = err.message;
      }
      setAuthError(message);
      return { ok: false, error: message };
    }
  };

  const signOut = async () => {
    await logOut();
    setFirebaseUser(null);
    setUser(null);
    setAuthError(null);
  };

  const hasPermission = (permission: string) => {
    if (!user) return false;
    const roleMeta = ROLE_DEFINITIONS.find((r) => r.id === user.roleId);
    if (!roleMeta) return false;
    return (roleMeta.permissions as readonly string[]).includes(permission);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        isLoading,
        isAuthenticated: Boolean(user && firebaseUser),
        backendAvailable,
        authError,
        signIn,
        signOut,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export { authFetch };
