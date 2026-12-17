import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiJson } from '../api/client';
import { useToast } from './ToastContext';
import { normalizeRole, ROLES } from '../utils/roles';

const GUEST_USER = {
  email: 'guest@nexuslink.network',
  role: ROLES.GUEST,
  name: 'Guest Visitor'
};

const AuthContext = createContext(null);

function canonicalVerification(value) {
  return String(value || 'NOT_SUBMITTED').toUpperCase();
}

function buildSessionUser(user, fallbackName = '') {
  return {
    id: user.id || user._id,
    email: user.email,
    role: normalizeRole(user.role),
    name: user.name || fallbackName || user.email?.split('@')[0] || '',
    phone: user.phone || '',
    company_name: user.company_name || '',
    upi_id: user.upi_id || '',
    verification_status: canonicalVerification(user.verification_status),
    verification_notes: user.verification_notes || '',
    verification_channels: user.verification_channels || [],
    verification_screenshots: user.verification_screenshots || [],
    review_note: user.review_note || '',
    country: user.country || 'Global',
    community_types: user.community_types || [],
    status: user.status || 'ACTIVE'
  };
}

export function AuthProvider({ children }) {
  const { showToast } = useToast();
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem('nexuslink_current_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return { ...parsed, role: normalizeRole(parsed.role) };
      } catch {
        return GUEST_USER;
      }
    }
    return GUEST_USER;
  });

  const [authModal, setAuthModal] = useState({
    open: false,
    mode: 'signin',
    defaultRole: ROLES.BRAND
  });

  const [theme, setThemeState] = useState(() => localStorage.getItem('nexuslink_theme') || 'light');

  useEffect(() => {
    if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('nexuslink_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      showToast(`Switched to ${next === 'dark' ? 'Dark' : 'Light'} theme`);
      return next;
    });
  }, [showToast]);

  const openAuthModal = useCallback((mode = 'signin', defaultRole = ROLES.BRAND) => {
    setAuthModal({ open: true, mode, defaultRole: normalizeRole(defaultRole) });
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModal((prev) => ({ ...prev, open: false }));
  }, []);

  const signOut = useCallback(
    (onNavigate) => {
      localStorage.removeItem('nexuslink_token');
      localStorage.removeItem('nexuslink_current_user');
      setCurrentUser(GUEST_USER);
      if (onNavigate) onNavigate('landing');
      showToast('Signed out successfully');
    },
    [showToast]
  );

  const submitAuth = useCallback(
    async ({ mode, email, password, role, name, niches, phone, upiId, companyName }) => {
      const trimmedEmail = String(email || '').trim().toLowerCase();
      const displayName = String(name || '').trim() || trimmedEmail.split('@')[0];
      const communityTypes = niches
        ? String(niches)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      try {
        const data =
          mode === 'signup'
            ? await apiJson('/api/auth/register', {
                method: 'POST',
                body: {
                  email: trimmedEmail,
                  password,
                  role: normalizeRole(role),
                  name: displayName,
                  phone: phone || '',
                  upi_id: upiId || '',
                  company_name: companyName || '',
                  community_types: communityTypes
                }
              })
            : await apiJson('/api/auth/login', {
                method: 'POST',
                body: { email: trimmedEmail, password }
              });

        if (data.token) localStorage.setItem('nexuslink_token', data.token);

        let nextUser = GUEST_USER;
        if (data.user) {
          nextUser = buildSessionUser(data.user, displayName);
          localStorage.setItem('nexuslink_current_user', JSON.stringify(nextUser));
          setCurrentUser(nextUser);
        }

        closeAuthModal();
        if (mode === 'signup' && nextUser.role === ROLES.PROMOTER) {
          showToast('Account created. Submit your verification proof to unlock campaigns.');
        } else {
          showToast(`Signed in successfully as ${nextUser.role.toLowerCase()}`);
        }
        return nextUser;
      } catch (err) {
        showToast(err.message || 'Authentication failed. Please check your details and try again.');
        return null;
      }
    },
    [closeAuthModal, showToast]
  );

  const updateCurrentUser = useCallback((userObj) => {
    if (!userObj) return;
    const nextUser = buildSessionUser(userObj);
    localStorage.setItem('nexuslink_current_user', JSON.stringify(nextUser));
    setCurrentUser(nextUser);
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('nexuslink_token');
    if (!token) return null;
    try {
      const data = await apiJson('/api/auth/me');
      if (data.user) {
        updateCurrentUser(data.user);
        return data.user;
      }
    } catch {
      // Transient network failures are ignored; the stored session stays usable.
    }
    return null;
  }, [updateCurrentUser]);

  const updateProfile = useCallback(
    async (payload) => {
      try {
        const data = await apiJson('/api/auth/profile', { method: 'PATCH', body: payload });
        if (data.user) updateCurrentUser(data.user);
        showToast('Profile updated successfully');
        return data.user;
      } catch (err) {
        showToast(err.message || 'Could not update your profile.');
        return null;
      }
    },
    [showToast, updateCurrentUser]
  );

  // Validate the stored token once on load so role and verification status stay
  // fresh after an admin review without requiring a manual refresh.
  useEffect(() => {
    if (localStorage.getItem('nexuslink_token')) {
      refreshProfile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isAuthenticated: currentUser.role !== ROLES.GUEST,
        setCurrentUser,
        updateCurrentUser,
        refreshProfile,
        updateProfile,
        authModal,
        openAuthModal,
        closeAuthModal,
        submitAuth,
        signOut,
        theme,
        toggleTheme
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
