import { createContext, useContext, useEffect, useMemo, useState } from "react";
import axiosClient from "../api/axiosClient";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem("spf_token"));
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const loadCurrentUser = async () => {
    if (!localStorage.getItem("spf_token")) {
      setUser(null);
      setAuthLoading(false);
      return;
    }

    try {
      const response = await axiosClient.get("/auth/me");
      setUser(response.data.user);
    } catch (error) {
      localStorage.removeItem("spf_token");
      setToken(null);
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    loadCurrentUser();
  }, []);

  const login = async (email, password) => {
    const response = await axiosClient.post("/auth/login", { email, password });
    localStorage.setItem("spf_token", response.data.token);
    setToken(response.data.token);
    setUser(response.data.user);
    return response.data;
  };

  const register = async (email, password) => {
    const response = await axiosClient.post("/auth/register", { email, password });
    localStorage.setItem("spf_token", response.data.token);
    setToken(response.data.token);
    setUser(response.data.user);
    return response.data;
  };

  const logout = () => {
    localStorage.removeItem("spf_token");
    setToken(null);
    setUser(null);
  };

  const isAdmin = (user?.role || "User") === "Admin";
  const hasRole = (requiredRole) => {
    if (!requiredRole) return Boolean(token);
    return (user?.role || "User") === requiredRole;
  };

  const value = useMemo(
    () => ({
      token,
      user,
      isAdmin,
      authLoading,
      login,
      register,
      hasRole,
      logout,
    }),
    [token, user, isAdmin, authLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
