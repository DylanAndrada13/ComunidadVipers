import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { backendReady, call } from '../lib/client';
import type { Profile, Team } from '../types';

interface SignUpInput {
  email: string;
  password: string;
  captainName: string;
  teamName: string;
  description: string;
}

interface SignUpResult {
  needsConfirmation: boolean;
}

/** Usuario de la sesión (sin datos sensibles). */
export interface SessionUser {
  id: string;
  email: string;
}

interface AuthContextValue {
  /** Objeto presente cuando hay sesión iniciada. */
  session: { user: SessionUser } | null;
  user: SessionUser | null;
  profile: Profile | null;
  team: Team | null;
  loading: boolean;
  isAdmin: boolean;
  /** true cuando la API y la base de datos están disponibles (false = modo demo). */
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  ensureTeam: (teamName?: string, description?: string) => Promise<Team>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface MeResponse {
  user: Profile | null;
  team: Team | null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [team, setTeam] = useState<Team | null>(null);
  const [loading, setLoading] = useState(true);
  const [isConfigured, setConfigured] = useState(false);

  const loadAccount = useCallback(async () => {
    try {
      const me = await call<MeResponse>('me');
      setProfile(me.user);
      setTeam(me.team);
    } catch (error) {
      console.error('No se pudo cargar la cuenta:', error);
      setProfile(null);
      setTeam(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const ready = await backendReady();
      if (!mounted) return;
      setConfigured(ready);
      if (ready) await loadAccount();
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [loadAccount]);

  const refresh = useCallback(async () => {
    if (!isConfigured) return;
    await loadAccount();
  }, [isConfigured, loadAccount]);

  const ensureTeam = useCallback(async (teamName?: string, description?: string) => {
    const nextTeam = await call<Team>('ensureTeam', {
      teamName: teamName ?? null,
      description: description ?? null,
    });
    setTeam(nextTeam);
    return nextTeam;
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      await call('signIn', { email: email.trim(), password });
      setLoading(true);
      await loadAccount();
      setLoading(false);
    },
    [loadAccount],
  );

  const signUp = useCallback(
    async ({ email, password, captainName, teamName, description }: SignUpInput) => {
      await call('signUp', {
        email: email.trim(),
        password,
        captainName: captainName.trim(),
        teamName: teamName.trim(),
        description: description.trim(),
      });
      setLoading(true);
      await loadAccount();
      setLoading(false);
      return { needsConfirmation: false };
    },
    [loadAccount],
  );

  const signOut = useCallback(async () => {
    await call('signOut');
    setProfile(null);
    setTeam(null);
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const user = profile ? { id: profile.id, email: profile.email } : null;
    return {
      session: user ? { user } : null,
      user,
      profile,
      team,
      loading,
      isAdmin: profile?.role === 'admin',
      isConfigured,
      signIn,
      signUp,
      signOut,
      refresh,
      ensureTeam,
    };
  }, [profile, team, loading, isConfigured, signIn, signUp, signOut, refresh, ensureTeam]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider.');
  return context;
}
