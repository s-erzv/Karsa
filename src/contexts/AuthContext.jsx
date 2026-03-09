import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Loader2 } from 'lucide-react';

/**
 * Authentication Context to manage user sessions, profiles, and company access.
 */
const AuthContext = createContext();

/**
 * Provider component for Authentication.
 * Handles session initialization, profile fetching, and access control logic.
 */
export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [activeCompanyId, setActiveCompanyId] = useState(null);
  const [notificationRefreshKey, setNotificationRefreshKey] = useState(0);

  const mountedRef = useRef(true);
  const profilePromiseRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    const safeSet = (fn) => mountedRef.current && fn();

    /**
     * Updates the current session and clears profile if no user is found.
     */
    const applySession = async (nextSession) => {
      safeSet(() => setSession(nextSession));
      if (!nextSession?.user?.id) safeSet(() => setUserProfile(null));
    };

    /**
     * Initializes the auth state from Supabase.
     */
    const initialize = async () => {
      setAuthLoading(true);
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
          console.warn('[Auth] Session initialization error:', error);
          safeSet(() => setSession(null));
        } else {
          await applySession(data?.session ?? null);
        }
      } catch (e) {
        console.error('[Auth] Failed to get session:', e);
        safeSet(() => setSession(null));
      } finally {
        if (mountedRef.current) setAuthLoading(false);
      }
    };

    initialize();

    
    const { data: listener } = supabase.auth.onAuthStateChange(
      async (_event, newSession) => {
        await applySession(newSession);
      }
    );

    return () => {
      mountedRef.current = false;
      listener?.subscription?.unsubscribe?.();
    };
  }, []);

  /**
   * Fetches the user profile along with linked company subscription status.
   */
  const fetchProfile = async (userId) => {
    const { data, error } = await supabase
      .from('profiles')
      .select(`
        id, role, company_id, full_name, 
        companies(name, logo_url, subscription_end_date, is_manually_locked, fonnte_token)
      `)
      .eq('id', userId)
      .single();

    if (error) throw error;
    return data;
  };

  
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || profilePromiseRef.current) return;

    let cancelled = false;
    profilePromiseRef.current = (async () => {
      try {
        setProfileLoading(true);
        const data = await fetchProfile(userId);

        if (!cancelled) {
          setUserProfile(data);
          setActiveCompanyId(data.company_id);
        }
      } catch (err) {
        console.warn('[Auth] Profile load failed:', err);
      } finally {
        profilePromiseRef.current = null;
        if (!cancelled) setProfileLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [session?.user?.id]);

  /**
   * Triggers a refresh for notification-related components.
   */
  const triggerNotificationRefresh = () => {
    setNotificationRefreshKey(prev => prev + 1);
  };

  /**
   * Logs out the current user and clears local state.
   */
  const signOut = async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (err) {
      console.error('[Auth] Unexpected error during signOut:', err);
    } finally {
      setSession(null);
      setUserProfile(null);
      setActiveCompanyId(null);
      profilePromiseRef.current = null;
      
      Object.keys(localStorage).forEach(key => {
        if (key.toLowerCase().includes('supabase') || key.startsWith('sb-')) {
          localStorage.removeItem(key);
        }
      });
    }
  };

  const contextValue = useMemo(() => {
    const company = userProfile?.companies;
    const expiryDate = company?.subscription_end_date ? new Date(company.subscription_end_date) : null;
    const isExpired = expiryDate ? new Date() > expiryDate : false;
    
    
    const isAccessDenied = userProfile?.role !== 'super_admin' && (company?.is_manually_locked || isExpired);

    return {
      session,
      userProfile,
      loading: authLoading || profileLoading,
      isAuthenticated: !!session,
      userId: session?.user?.id ?? null,
      userRole: userProfile?.role ?? null,
      companyId: activeCompanyId ?? userProfile?.company_id ?? null,
      companyName: company?.name ?? null,
      companyLogo: company?.logo_url ?? null,
      isAccessDenied,
      isSubscriptionExpired: isExpired,
      subscriptionEndDate: company?.subscription_end_date ?? null,
      notificationRefreshKey,
      triggerNotificationRefresh,
      refreshProfile: async () => {
        if (!session?.user?.id) return null;
        const data = await fetchProfile(session.user.id);
        if (data) {
          setUserProfile(data);
          setActiveCompanyId(data.company_id);
        }
        return data;
      },
      setActiveCompany: (id) => {
        if (userProfile?.role === 'super_admin') setActiveCompanyId(id);
      },
      signOut,
    };
  }, [session, userProfile, authLoading, profileLoading, activeCompanyId, notificationRefreshKey]);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-orange-50">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;