import { Droplet, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  HashRouter,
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const bgLayerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let rafId = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !bgLayerRef.current) return;
      const x = e.clientX;
      const y = e.clientY;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (!bgLayerRef.current) return;
        bgLayerRef.current.style.setProperty("--mx", `${x}px`);
        bgLayerRef.current.style.setProperty("--my", `${y}px`);
      });
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  return (
    <div className="relative min-h-screen p-3 sm:p-6 md:p-10 flex flex-col overflow-x-hidden">
      {/* Subtle ambient glow orbs + mouse-tracking spotlight on the outer pink frame */}
      <div
        ref={bgLayerRef}
        className="pointer-events-none fixed inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            background:
              "radial-gradient(520px circle at var(--mx, 50%) var(--my, 50%), rgba(255, 255, 255, 0.36), rgba(194, 31, 36, 0.08) 42%, transparent 72%)",
          }}
        />
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-white/25 blur-3xl animate-float-gentle" />
        <div
          className="absolute -bottom-28 -right-24 w-[28rem] h-[28rem] rounded-full bg-crimson-600/10 blur-3xl animate-float-gentle"
          style={{ animationDelay: "3s" }}
        />
      </div>

      <div className="relative z-10 hemo-canvas flex-1 w-full rounded-[24px] border border-white/75 shadow-soft flex flex-col overflow-hidden animate-phase-in">
        {/* Minimalist Responsive Top Bar */}
      <header className="w-full border-b border-[#E6E0D8]/60">
        <div className="px-4 sm:px-6 lg:px-9 py-4 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <span className="w-7 h-7 rounded-lg bg-ink-900 text-white flex items-center justify-center group-hover:bg-crimson-600 group-hover:scale-105 transition-all duration-300">
              <Droplet className="w-3.5 h-3.5 fill-current" />
            </span>
            <span className="font-semibold tracking-tight text-ink-900 text-[15px]">
              HemoRelay
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1.5">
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

          {/* Right Controls + Mobile Menu Toggle */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {bankName && (
              <span className="hidden md:inline-block text-xs font-mono text-ink-500 mr-1 max-w-[190px] truncate">
                {bankName}
              </span>
            )}

            <Link
              to="/login"
              onClick={bankName ? logout : undefined}
              className="px-3 sm:px-4 py-1.5 rounded-lg bg-white hover:bg-[#FAF8F5] shadow-sm text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-900 transition-colors whitespace-nowrap"
            >
              {bankName ? "Switch Bank" : "Sign In"}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2 rounded-lg bg-white/80 hover:bg-white border border-[#E2DBD2] text-ink-900 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Collapsible Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E6E0D8]/60 px-4 sm:px-6 py-3 space-y-2 bg-[#F5F2EE]/80 animate-phase-in">
            {bankName && (
              <div className="md:hidden text-xs font-mono text-ink-500 pb-1 border-b border-[#E6E0D8]/60 truncate">
                Active: {bankName}
              </div>
            )}
            <nav className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `px-3.5 py-2.5 rounded-lg text-[11px] font-medium uppercase tracking-[0.12em] transition-all ${
                      isActive
                        ? "bg-[#E2DDD6] text-ink-900"
                        : "bg-white/70 text-ink-500 hover:text-ink-900 hover:bg-white"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
        )}
      </header>

      <main
        key={location.pathname}
        className="flex-1 px-4 sm:px-6 lg:px-9 pb-6 pt-4 flex flex-col animate-phase-in"
      >
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/match" element={<MatchPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/transfers" element={<TransfersPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <InitialWelcomeGuard>
        <AppShell />
      </InitialWelcomeGuard>
    </HashRouter>
  );
}
