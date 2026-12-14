"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { auth, googleProvider, isFirebaseConfigured } from "@/lib/firebase";
import { getUserProfile, upsertUserProfile } from "@/lib/firestore-service";
import { isAdminEmail } from "@/lib/utils";
import type { UserProfile } from "@/types";

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isConfigured: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  user: null,
  profile: null,
  loading: true,
  isAdmin: false,
  isConfigured: false,
  signInWithGoogle: async () => {},
  signOut: async () => {},
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  const loadOrCreateProfile = useCallback(async (fbUser: User) => {
    const adminByEnv = isAdminEmail(fbUser.email);
    const now = Date.now();
    try {
      const existing = await getUserProfile(fbUser.uid);
      if (existing) {
        const resolvedRole = adminByEnv ? "admin" : existing.role;
        const needsSync =
          resolvedRole !== existing.role ||
          (fbUser.displayName && fbUser.displayName !== existing.displayName) ||
          (fbUser.photoURL && fbUser.photoURL !== existing.photoURL);

        if (needsSync) {
          const nextProfile: UserProfile = {
            ...existing,
            displayName: fbUser.displayName || existing.displayName || "Học viên",
            photoURL: fbUser.photoURL || existing.photoURL,
            role: resolvedRole,
            updatedAt: now,
          };
          await upsertUserProfile(nextProfile);
          setProfile(nextProfile);
        } else {
          setProfile(existing);
        }
      } else {
        const created: UserProfile = {
          uid: fbUser.uid,
          email: fbUser.email || "",
          displayName: fbUser.displayName || "Học viên",
          photoURL: fbUser.photoURL || undefined,
          role: adminByEnv ? "admin" : "student",
          createdAt: now,
          updatedAt: now,
        };
        await upsertUserProfile(created);
        setProfile(created);
      }
    } catch (err) {
      console.error("Failed to sync user profile:", err);
      setProfile({
        uid: fbUser.uid,
        email: fbUser.email || "",
        displayName: fbUser.displayName || "Học viên",
        photoURL: fbUser.photoURL || undefined,
        role: adminByEnv ? "admin" : "student",
        createdAt: now,
        updatedAt: now,
      });
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    // Failsafe: never allow the global auth loading screen to hang indefinitely
    const failsafeTimer = setTimeout(() => {
      setLoading(false);
    }, 2500);

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      clearTimeout(failsafeTimer);
      setUser(fbUser);

      if (fbUser) {
        const now = Date.now();
        // Set instant optimistic profile immediately so student never waits on Firestore
        setProfile((prev) =>
          prev && prev.uid === fbUser.uid
            ? prev
            : {
                uid: fbUser.uid,
                email: fbUser.email || "",
                displayName: fbUser.displayName || "Học viên",
                photoURL: fbUser.photoURL || undefined,
                role: isAdminEmail(fbUser.email) ? "admin" : "student",
                createdAt: now,
                updatedAt: now,
              }
        );
        // Unblock UI immediately, then sync full Firestore profile in background
        setLoading(false);
        void loadOrCreateProfile(fbUser);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      clearTimeout(failsafeTimer);
      unsub();
    };
  }, [loadOrCreateProfile]);

  const signInWithGoogle = async () => {
    if (!auth) {
      throw new Error("Firebase chưa được cấu hình trong .env.local");
    }
    const res = await signInWithPopup(auth, googleProvider);
    if (res.user) {
      // Non-blocking profile sync so redirect after Google login is instant
      void loadOrCreateProfile(res.user);
    }
  };

  const signOut = async () => {
    if (!auth) return;
    await firebaseSignOut(auth);
    setUser(null);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (user) {
      await loadOrCreateProfile(user);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAdmin: profile?.role === "admin",
        isConfigured: isFirebaseConfigured,
        signInWithGoogle,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
