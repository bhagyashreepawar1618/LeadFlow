"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  authApi,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from "../services/api";
import type { AdminUser } from "../types";

interface AuthContextType {
  token: string | null;
  admin: AdminUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (token: string, admin: AdminUser) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const existingToken = getStoredToken();
    if (!existingToken) {
      setLoading(false);
      return;
    }

    setToken(existingToken);

    authApi
      .me()
      .then((res) => {
        if (res?.data) {
          setAdmin(res.data);
        }
      })
      .catch(() => {
        clearStoredToken();
        setToken(null);
        setAdmin(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearStoredToken();
      setToken(null);
      setAdmin(null);
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === "prowider_token") {
        setToken(event.newValue);
        if (!event.newValue) setAdmin(null);
      }
    };

    window.addEventListener("auth:unauthorized", handleUnauthorized);
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const login = (newToken: string, adminUser: AdminUser) => {
    setStoredToken(newToken);
    setToken(newToken);
    setAdmin(adminUser);
  };

  const logout = async () => {
    await authApi.logout().catch(() => {});
    setToken(null);
    setAdmin(null);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        admin,
        isAuthenticated: Boolean(token),
        loading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
