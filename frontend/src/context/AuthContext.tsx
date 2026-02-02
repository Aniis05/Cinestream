"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { toast } from "sonner";

interface ProfileData {
  userId: string;
  email: string;
  username: string;
  fullName: string;
  avatar: number;
  role: 'admin' | 'user';
  banned: boolean;
}

interface Notification {
  id: string;
  type: string;
  message: string;
  timestamp: string;
  data: any;
}

interface AuthContextType {
  user: any | null;
  userRole: 'user' | 'admin' | null;
  profileData: ProfileData | null;
  loading: boolean;
  notifications: Notification[];
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, name?: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUserRole: () => Promise<void>;
  refreshProfileData: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  markNotificationsRead: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<any | null>(null);
  const [userRole, setUserRole] = useState<'user' | 'admin' | null>(null);
  const [profileData, setProfileData] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const eventSourceRef = useRef<EventSource | null>(null);

  const decodeToken = (token: string) => {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload;
    } catch {
      return null;
    }
  };

  const setupSSE = (userId: string) => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }
    const eventSource = new EventSource(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/notifications/stream?userId=${userId}`);
    eventSource.onmessage = (event) => {
      try {
        const notification = JSON.parse(event.data);
        if (notification.type !== 'CONNECTED') {
          setNotifications(prev => [notification, ...prev].slice(0, 50));
          toast.info(notification.message);
        }
      } catch (error) {
        console.error('Error parsing SSE message:', error);
      }
    };
    eventSource.onerror = (error) => {
      console.error('SSE error:', error);
    };
    eventSourceRef.current = eventSource;
  };

  const closeSSE = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
  };

  // Check if user is logged in on mount
  useEffect(() => {
    const storedToken = localStorage.getItem('accessToken');
    if (storedToken) {
      setToken(storedToken);
      const decoded = decodeToken(storedToken);
      if (decoded) {
        setUser({ email: decoded.email });
        setUserRole(decoded.role);
        setProfileData({
          userId: decoded.id,
          email: decoded.email,
          username: '',
          fullName: '',
          avatar: 0,
          role: decoded.role,
          banned: false
        });
      }
      // Pass the token directly to checkAuthStatus since state update is async
      checkAuthStatus(storedToken);
    } else {
      checkAuthStatus(null);
    }
  }, []);

  // Setup SSE when user logs in
  useEffect(() => {
    if (profileData?.userId) {
      setupSSE(profileData.userId);
    } else {
      closeSSE();
    }
    return () => closeSSE();
  }, [profileData?.userId]);

  const checkAuthStatus = async (overrideToken?: string | null) => {
    const currentToken = overrideToken !== undefined ? overrideToken : localStorage.getItem('accessToken');
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (currentToken) {
        headers['Authorization'] = `Bearer ${currentToken}`;
      } else {
      }
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/user/profile`, {
        headers,
      });

      if (response.ok) {
        const data = await response.json();
        setProfileData(data);
        setUserRole(data.role);
        setUser({ email: data.email }); // Simplified user object
      } else {
        if (response.status === 401) {
          // Token is invalid, clear it
          setToken(null);
          setUser(null);
          setUserRole(null);
          setProfileData(null);
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
        } else {
          setProfileData(null);
        }
      }
    } catch (error) {
      console.error('Error checking auth status:', error);
      setProfileData(null);
      setUserRole(null);
      setUser(null);
      setToken(null);
      localStorage.removeItem('accessToken');
    } finally {
      setLoading(false);
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    try {
      const url = `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/auth/login`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) {
        let error;
        try {
          error = await response.json();
        } catch {
          error = { error: 'Login failed' };
        }
        throw new Error(error.error || 'Login failed');
      }

      const data = await response.json();
      const { accessToken, refreshToken } = data;
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      setToken(accessToken);

      const decoded = decodeToken(accessToken);
      if (decoded) {
        setUser({ email: decoded.email });
        setUserRole(decoded.role);
        setProfileData({
          userId: decoded.id,
          email: decoded.email,
          username: '',
          fullName: '',
          avatar: 0,
          role: decoded.role,
          banned: false // Default, will be updated when profile is fetched
        });
      }


      await checkAuthStatus(accessToken); // Refresh user data
    } catch (error) {
      console.error("Error signing in with email:", error);
      throw error;
    }
  };

  const registerWithEmail = async (email: string, password: string, name?: string) => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password, name }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Registration failed');
      }

      const data = await response.json();
      const { accessToken, refreshToken } = data;
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      setToken(accessToken);

      const decoded = decodeToken(accessToken);
      if (decoded) {
        setUser({ email: decoded.email });
        setUserRole(decoded.role);
        setProfileData({
          userId: decoded.id,
          email: decoded.email,
          username: '',
          fullName: '',
          avatar: 0,
          role: decoded.role,
          banned: false
        });
      }

      await checkAuthStatus(accessToken); // Refresh user data
    } catch (error) {
      console.error("Error registering with email:", error);
      throw error;
    }
  };

  const resetPassword = async (email: string) => {
    // For now, just log - password reset not implemented in auth-service
  };

  const refreshProfileData = useCallback(async () => {
    await checkAuthStatus();
  }, []);

  const refreshUserRole = async () => {
    return refreshProfileData();
  };

  const logout = async () => {
    try {
      // Optionally call logout endpoint, but since tokens are client-managed, just clear local
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      setToken(null);
      setUser(null);
      setUserRole(null);
      setProfileData(null);
      setNotifications([]);
      closeSSE();
    } catch (error) {
      console.error("Error signing out:", error);
      throw error;
    }
  };

  const getIdToken = async (): Promise<string | null> => {
    return localStorage.getItem('accessToken');
  };

  const markNotificationsRead = () => {
    setNotifications([]);
  };

  const value = {
    user,
    userRole,
    profileData,
    loading,
    notifications,
    loginWithEmail,
    registerWithEmail,
    resetPassword,
    logout,
    refreshUserRole,
    refreshProfileData,
    getIdToken,
    markNotificationsRead,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
