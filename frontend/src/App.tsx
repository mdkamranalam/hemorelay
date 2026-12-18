import { ArrowDown, ArrowUp, Droplet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import InventoryPage from "./pages/InventoryPage";
import LoginPage from "./pages/LoginPage";
import MatchPage from "./pages/MatchPage";
import TransfersPage from "./pages/TransfersPage";
import WelcomePage from "./pages/WelcomePage";
import { useAppStore } from "./store/useAppStore";

const NAV_ITEMS = [
  { to: "/", label: "Welcome", end: true },
  { to: "/match", label: "Shortage Matcher", end: false },
  { to: "/inventory", label: "My Inventory", end: false },
  { to: "/transfers", label: "Transfers & Audit", end: false },
];

const PAGE_LABELS: Record<string, string> = {
  "/": "Welcome",
  "/match": "Shortage Matcher",
  "/inventory": "My Inventory",
  "/transfers": "Transfers & Audit",
  "/login": "Bank Sign-In",
};

let handledInitialBoot = false;

function InitialWelcomeGuard({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [ready, setReady] = useState(() => handledInitialBoot || location.pathname === "/");

  useEffect(() => {
    if (!handledInitialBoot) {
      handledInitialBoot = true;
      if (location.pathname !== "/") {
        navigate("/", { replace: true });
      }
      setReady(true);
    } else if (!ready) {
      setReady(true);
    }
  }, [location.pathname, navigate, ready]);

  if (!ready) return null;
  return <>{children}</>;
}

function AppShell() {
  const { bankName, logout } = useAppStore();
  const location = useLocation();
  const navigate = useNavigate();
  const wheelAccRef = useRef(0);
  const wheelLockRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);

  const currentIdx = NAV_ITEMS.findIndex((item) => item.to === location.pathname);
  const prevPage =
    currentIdx > 0
      ? NAV_ITEMS[currentIdx - 1]
      : location.pathname === "/login"
      ? NAV_ITEMS[0]
      : null;
  const nextPage =
    currentIdx >= 0 && currentIdx < NAV_ITEMS.length - 1
      ? NAV_ITEMS[currentIdx + 1]
      : null;

  const goPage = (to: string) => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    navigate(to);
  };

  // Unified smooth wheel + touch navigation across every page
  useEffect(() => {
    wheelLockRef.current = Date.now();
    wheelAccRef.current = 0;

    const onWheel = (e: WheelEvent) => {
      // Do not hijack scroll inside open modals or drawers
      if (document.querySelector(".fixed.inset-0")) return;

      const now = Date.now();
      if (now - wheelLockRef.current < 360) {
        wheelAccRef.current = 0;
        return;
      }

      const atTop = window.scrollY <= 4;
      const atBottom =
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;

      if (e.deltaY > 0 && atBottom && nextPage) {
        wheelAccRef.current += e.deltaY;
        if (wheelAccRef.current >= 24) {
          wheelLockRef.current = now;
          wheelAccRef.current = 0;
          goPage(nextPage.to);
        }
      } else if (e.deltaY < 0 && atTop && prevPage) {
        wheelAccRef.current += e.deltaY;
        if (wheelAccRef.current <= -24) {
          wheelLockRef.current = now;
          wheelAccRef.current = 0;
          goPage(prevPage.to);
        }
      } else {
        wheelAccRef.current = 0;
      }
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    return () => window.removeEventListener("wheel", onWheel);
  }, [location.pathname, nextPage, prevPage]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartYRef.current === null || document.querySelector(".fixed.inset-0")) return;
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
    const diff = touchStartYRef.current - endY;
    const atTop = window.scrollY <= 4;
    const atBottom =
      window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;

    if (diff > 32 && atBottom && nextPage) {
      goPage(nextPage.to);
    } else if (diff < -32 && atTop && prevPage) {
      goPage(prevPage.to);
    }
    touchStartYRef.current = null;
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="min-h-screen p-2 sm:p-5 md:p-7 flex items-center justify-center"
    >
      <div className="hemo-canvas w-full max-w-[1140px] min-h-[650px] rounded-[24px] border border-white/75 shadow-soft flex flex-col overflow-hidden">
        {/* Minimalist Borderless Top Bar */}
        <header className="px-6 sm:px-9 pt-5 pb-3 flex flex-wrap items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 group">
            <span className="w-7 h-7 rounded-lg bg-ink-900 text-white flex items-center justify-center group-hover:bg-crimson-600 transition-colors">
              <Droplet className="w-3.5 h-3.5 fill-current" />
            </span>
            <span className="font-semibold tracking-tight text-ink-900 text-[15px]">
              HemoRelay
            </span>
          </Link>

          <nav className="flex flex-wrap items-center gap-1.5">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3.5 py-1.5 rounded-md text-[11px] font-medium uppercase tracking-[0.12em] transition-all ${
                    isActive
                      ? "bg-[#E2DDD6] text-ink-900"
                      : "bg-[#EAE5DF]/70 text-ink-500 hover:text-ink-900 hover:bg-[#E5E0D9]"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            {bankName && (
              <span className="hidden lg:inline-block text-xs font-mono text-ink-500 mr-1 max-w-[190px] truncate">
                {bankName}
              </span>
            )}

            <Link
              to="/login"
              onClick={bankName ? logout : undefined}
              className="px-4 py-1.5 rounded-lg bg-white hover:bg-[#FAF8F5] shadow-sm text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-900 transition-colors"
            >
              {bankName ? "Switch Bank" : "Sign In"}
            </Link>
          </div>
        </header>

        <main key={location.pathname} className="flex-1 px-6 sm:px-9 pb-3 pt-2 flex flex-col animate-phase-in">
          <Routes>
            <Route path="/" element={<WelcomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/match" element={<MatchPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/transfers" element={<TransfersPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        {/* Smooth Bidirectional Scroll Bar across every page */}
        <footer className="px-6 sm:px-9 py-3 border-t border-[#E6E0D8]/60 flex items-center justify-between gap-3 text-xs font-mono text-ink-500">
          <div className="min-w-[140px]">
            {prevPage ? (
              <button
                type="button"
                onClick={() => goPage(prevPage.to)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 hover:bg-white border border-[#E2DBD2] text-ink-700 hover:text-ink-900 transition-all duration-300"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                {prevPage.label}
              </button>
            ) : (
              <span className="text-ink-400">01 / {PAGE_LABELS[location.pathname] ?? "HemoRelay"}</span>
            )}
          </div>

          <span className="hidden sm:inline text-xs text-ink-400 tracking-wider uppercase">
            Scroll up or down to navigate
          </span>

          <div className="min-w-[140px] flex justify-end">
            {nextPage && (
              <button
                type="button"
                onClick={() => goPage(nextPage.to)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 hover:bg-white border border-[#E2DBD2] text-ink-700 hover:text-ink-900 transition-all duration-300"
              >
                {nextPage.label}
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <InitialWelcomeGuard>
        <AppShell />
      </InitialWelcomeGuard>
    </BrowserRouter>
  );
}
