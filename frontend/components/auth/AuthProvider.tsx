"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut, type User } from "firebase/auth";
import { auth, githubProvider, googleProvider } from "@/lib/firebase";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  available: boolean; // false when Firebase isn't configured on this deployment
  signInWithGoogle: () => Promise<User>;
  signInWithGithub: () => Promise<User>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Tells the server about this sign-in once per browser session (for the admin users list)
function remember(user: User) {
  const key = "devrecap:seen:" + user.uid;
  try {
    if (sessionStorage.getItem(key)) return;
  } catch {
    return;
  }
  user
    .getIdToken()
    .then((token) => fetch("/api/me", { method: "POST", headers: { Authorization: "Bearer " + token } }))
    .then((r) => {
      if (r.ok) sessionStorage.setItem(key, "1");
    })
    .catch(() => {});
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(!!auth);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (next) => {
      setUser(next);
      setLoading(false);
      if (next) remember(next);
    });
  }, []);

  const requireAuth = () => {
    if (!auth) throw new Error("Sign-in isn't available right now. Please try again later.");
    return auth;
  };

  const value: AuthContextValue = {
    user,
    loading,
    available: !!auth,
    signInWithGoogle: async () => (await signInWithPopup(requireAuth(), googleProvider)).user,
    signInWithGithub: async () => (await signInWithPopup(requireAuth(), githubProvider)).user,
    signOut: async () => {
      if (auth) await firebaseSignOut(auth);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
