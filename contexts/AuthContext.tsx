"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

// Constants for inactivity timeout (in milliseconds)
const INACTIVITY_TIMEOUT = 60 * 60 * 1000; // 60 minutes
const WARNING_TIME = 5 * 60 * 1000; // 5 minutes before logout

// Key localStorage untuk menyimpan waktu aktivitas terakhir.
// Dengan ini, timeout tetap berlaku walaupun tab/browser ditutup.
const LAST_ACTIVITY_KEY = "unimus_last_activity";
// Batas penulisan ke localStorage agar tidak ditulis setiap mousemove
const WRITE_THROTTLE = 15 * 1000; // 15 seconds

function readLastActivity(): number | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(LAST_ACTIVITY_KEY);
  const value = raw ? Number(raw) : NaN;
  return Number.isFinite(value) ? value : null;
}

function writeLastActivity(timestamp: number) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LAST_ACTIVITY_KEY, String(timestamp));
}

function clearLastActivity() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(LAST_ACTIVITY_KEY);
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
  showWarning: boolean;
  remainingTime: number;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [showWarning, setShowWarning] = useState(false);
  const [remainingTime, setRemainingTime] = useState(INACTIVITY_TIMEOUT);

  const router = useRouter();
  const lastActivityRef = useRef<number>(Date.now());
  const lastWriteRef = useRef<number>(0);
  const warningShownRef = useRef<boolean>(false);
  const checkIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Reset activity timestamp (memori + localStorage)
  const resetActivity = useCallback(() => {
    const now = Date.now();
    lastActivityRef.current = now;
    if (now - lastWriteRef.current > WRITE_THROTTLE) {
      writeLastActivity(now);
      lastWriteRef.current = now;
    }
    warningShownRef.current = false;
    setShowWarning(false);
    setRemainingTime(INACTIVITY_TIMEOUT);
  }, []);

  // Auto logout function
  const handleAutoLogout = useCallback(async () => {
    if (checkIntervalRef.current) {
      clearInterval(checkIntervalRef.current);
      checkIntervalRef.current = null;
    }

    clearLastActivity();
    await supabase.auth.signOut();
    setUser(null);
    setShowWarning(false);
    router.push("/login?timeout=true");
  }, [router]);

  // Check for inactivity
  const checkInactivity = useCallback(() => {
    if (!user) return;

    const now = Date.now();
    const timeSinceActivity = now - lastActivityRef.current;
    const remaining = INACTIVITY_TIMEOUT - timeSinceActivity;

    setRemainingTime(remaining);

    // Show warning when 5 minutes left
    if (
      remaining <= WARNING_TIME &&
      remaining > 0 &&
      !warningShownRef.current
    ) {
      warningShownRef.current = true;
      setShowWarning(true);
    }

    // Auto logout when timeout reached
    if (remaining <= 0) {
      handleAutoLogout();
    }
  }, [user, handleAutoLogout]);

  // Setup activity listeners
  useEffect(() => {
    if (!user) return;

    // Activity events to track
    const events = [
      "mousedown",
      "mousemove",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];

    const handleActivity = () => {
      if (user) {
        resetActivity();
      }
    };

    // Add event listeners
    events.forEach((event) => {
      document.addEventListener(event, handleActivity, { passive: true });
    });

    // Start checking interval
    checkIntervalRef.current = setInterval(checkInactivity, 1000);

    return () => {
      events.forEach((event) => {
        document.removeEventListener(event, handleActivity);
      });
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
      }
    };
  }, [user, resetActivity, checkInactivity]);

  // Initial session check + cek timeout dari localStorage
  useEffect(() => {
    const getSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session) {
        const lastActivity = readLastActivity();

        // Sesi masih ada tapi sudah tidak aktif lebih dari batas: logout
        if (
          lastActivity !== null &&
          Date.now() - lastActivity > INACTIVITY_TIMEOUT
        ) {
          clearLastActivity();
          await supabase.auth.signOut();
          setUser(null);
          setLoading(false);
          router.push("/login?timeout=true");
          return;
        }

        // Sesi valid: membuka halaman dihitung sebagai aktivitas
        const now = Date.now();
        lastActivityRef.current = now;
        lastWriteRef.current = now;
        writeLastActivity(now);
      }

      setUser(session?.user ?? null);
      setLoading(false);
    };

    getSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Login baru (tidak ada catatan aktivitas) dicatat sebagai aktivitas.
      // Catatan lama yang masih ada tidak ditimpa di sini, agar
      // sesi lama tidak bisa memperpanjang dirinya sendiri.
      if (event === "SIGNED_IN" && session && readLastActivity() === null) {
        const now = Date.now();
        lastActivityRef.current = now;
        lastWriteRef.current = now;
        writeLastActivity(now);
      }

      if (event === "SIGNED_OUT") {
        clearLastActivity();
      }

      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [router]);

  const signOut = async () => {
    if (checkIntervalRef.current) {
      clearInterval(checkIntervalRef.current);
      checkIntervalRef.current = null;
    }
    clearLastActivity();
    await supabase.auth.signOut();
    setUser(null);
    setShowWarning(false);
    router.push("/login");
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, signOut, showWarning, remainingTime }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
