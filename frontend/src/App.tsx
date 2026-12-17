import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import InventoryPage from "./pages/InventoryPage";
import LoginPage from "./pages/LoginPage";
import MatchPage from "./pages/MatchPage";
import TransfersPage from "./pages/TransfersPage";
import { useAppStore } from "./store/useAppStore";

export default function App() {
  const { bankName, logout } = useAppStore();

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col">
        <header className="bg-white border-b px-6 py-3 flex justify-between items-center">
          <div className="flex items-center gap-6">
            <span className="font-bold text-rose-700 text-lg">HemoRelay</span>
            <nav className="flex gap-4 text-sm font-medium">
              <Link to="/match" className="hover:text-rose-600">Shortage Matcher</Link>
              <Link to="/inventory" className="hover:text-rose-600">My Inventory</Link>
              <Link to="/transfers" className="hover:text-rose-600">Transfers & Audit</Link>
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            {bankName && <span className="text-slate-600">{bankName}</span>}
            <Link to="/login" onClick={logout} className="text-rose-600 hover:underline">
              {bankName ? "Switch Bank" : "Sign In"}
            </Link>
          </div>
        </header>
        <main className="flex-1 max-w-5xl w-full mx-auto p-6">
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/match" element={<MatchPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/transfers" element={<TransfersPage />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
