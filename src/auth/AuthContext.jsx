import { createContext, useContext, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile(userId) {
    if (!supabase || !userId) {
      setProfile(null);
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, employee_no, role, is_active, avatar_url")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("Gagal memuat profil:", error.message);
      return;
    }

    setProfile(data || null);
  }

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!mounted) return;

      if (error) {
        console.error("Gagal memuat session:", error.message);
      }

      const currentSession = data?.session || null;

      setSession(currentSession);

      if (currentSession?.user) {
        await loadProfile(currentSession.user.id);
      }

      if (mounted) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);

        if (!nextSession) {
          setProfile(null);
          setLoading(false);
        } else {
          setTimeout(() => {
            loadProfile(nextSession.user.id);
          }, 0);

          setLoading(false);
        }
      },
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    setSession(data.session);
    await loadProfile(data.user.id);

    return data;
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    setSession(null);
    setProfile(null);
  }

  // Pengguna hanya boleh mengubah nama dan avatar miliknya.
  async function updateProfile(updates) {
    const userId = session?.user?.id;

    if (!userId) {
      throw new Error("Sesi pengguna tidak ditemukan.");
    }

    const allowedUpdates = {};

    if (typeof updates.full_name === "string") {
      const fullName = updates.full_name.trim();

      if (!fullName) {
        throw new Error("Nama lengkap tidak boleh kosong.");
      }

      allowedUpdates.full_name = fullName;
    }

    if (typeof updates.avatar_url === "string" || updates.avatar_url === null) {
      allowedUpdates.avatar_url = updates.avatar_url;
    }

    if (Object.keys(allowedUpdates).length === 0) {
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update(allowedUpdates)
      .eq("id", userId);

    if (error) throw error;

    await loadProfile(userId);
  }

  async function refreshProfile() {
    if (session?.user?.id) {
      await loadProfile(session.user.id);
    }
  }

  const value = {
    session,
    user: session?.user || null,
    profile,
    loading,
    signIn,
    signOut,
    updateProfile,
    refreshProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
