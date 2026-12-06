"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

type BookingState = {
  open: boolean;
  serviceTitle: string;
  shopLabel: string;
};

type ShopsState = {
  open: boolean;
  serviceTitle: string;
};

type AppContextValue = {
  isDark: boolean;
  toggleTheme: () => void;
  toast: string | null;
  showToast: (message: string) => void;
  booking: BookingState;
  openBookingSheet: (serviceTitle: string, shopLabel?: string) => void;
  closeBookingSheet: () => void;
  sosOpen: boolean;
  openSosSheet: () => void;
  closeSosSheet: () => void;
  shops: ShopsState;
  openShopsSheet: (serviceTitle: string) => void;
  closeShopsSheet: () => void;
};

const AppContext = createContext<AppContextValue | null>(null);

const THEME_EVENT = "mymechanic-theme-change";

function subscribeTheme(callback: () => void): () => void {
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getThemeSnapshot(): boolean {
  return document.documentElement.classList.contains("dark");
}

function getServerThemeSnapshot(): boolean {
  return false;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [booking, setBooking] = useState<BookingState>({
    open: false,
    serviceTitle: "Engine & Oil Service",
    shopLabel: "F-9 Auto Hub • 0.8 km",
  });

  const [sosOpen, setSosOpen] = useState(false);

  const [shops, setShops] = useState<ShopsState>({
    open: false,
    serviceTitle: "Engine & Oil Service",
  });

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const toggleTheme = useCallback(() => {
    const nextDark = !document.documentElement.classList.contains("dark");
    if (nextDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    try {
      localStorage.setItem("mymechanic_theme", nextDark ? "dark" : "light");
    } catch {
      // Ignore storage failures in restricted contexts.
    }
    window.dispatchEvent(new Event(THEME_EVENT));
    showToast(nextDark ? "Dark mode enabled" : "Light mode enabled");
  }, [showToast]);

  const openBookingSheet = useCallback(
    (serviceTitle: string, shopLabel = "F-9 Auto Hub • 0.8 km") => {
      setShops((prev) => ({ ...prev, open: false }));
      setSosOpen(false);
      setBooking({ open: true, serviceTitle, shopLabel });
    },
    [],
  );

  const closeBookingSheet = useCallback(() => {
    setBooking((prev) => ({ ...prev, open: false }));
  }, []);

  const openSosSheet = useCallback(() => {
    setBooking((prev) => ({ ...prev, open: false }));
    setShops((prev) => ({ ...prev, open: false }));
    setSosOpen(true);
  }, []);

  const closeSosSheet = useCallback(() => {
    setSosOpen(false);
  }, []);

  const openShopsSheet = useCallback((serviceTitle: string) => {
    setBooking((prev) => ({ ...prev, open: false }));
    setSosOpen(false);
    setShops({ open: true, serviceTitle });
  }, []);

  const closeShopsSheet = useCallback(() => {
    setShops((prev) => ({ ...prev, open: false }));
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setBooking((prev) => ({ ...prev, open: false }));
        setSosOpen(false);
        setShops((prev) => ({ ...prev, open: false }));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <AppContext.Provider
      value={{
        isDark,
        toggleTheme,
        toast,
        showToast,
        booking,
        openBookingSheet,
        closeBookingSheet,
        sosOpen,
        openSosSheet,
        closeSosSheet,
        shops,
        openShopsSheet,
        closeShopsSheet,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used inside AppProvider");
  }
  return ctx;
}
