import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, configureApi } from "./api";
import { getToken, setToken } from "./storage";
import type { SignInInput } from "./api";
import type { User } from "./types";

type AuthState = {
  user: User | null;
  loading: boolean;
  signIn: (input: SignInInput) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (u: User) => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const signOut = useCallback(async () => {
    await setToken(null);
    configureApi({ token: null });
    setUser(null);
  }, []);

  // Restore a saved sign-in on launch.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await getToken();
      configureApi({ token, onUnauthorized: () => void signOut() });
      if (token) {
        try {
          const { user } = await api.me();
          if (!cancelled) setUser(user);
        } catch {
          // Expired or invalid token, or server unreachable: show the sign-in screen.
        }
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [signOut]);

  const signIn = useCallback(async (input: SignInInput) => {
    const { token, user } = await api.login(input);
    await setToken(token);
    configureApi({ token });
    setUser(user);
  }, []);

  const value = useMemo(() => ({ user, loading, signIn, signOut, setUser }), [user, loading, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
