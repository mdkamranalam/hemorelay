import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "../store/useAppStore";

const DEMO_BANKS = [
  { bankId: "bank_sassoon_pune", bankName: "Sassoon General Hospital Pune" },
  { bankId: "bank_jankalyan_pune", bankName: "Jankalyan Blood Centre Pune" },
  { bankId: "bank_tmh_parel_mumbai", bankName: "Tata Memorial Hospital Mumbai" },
];

export default function LoginPage() {
  const [token, setToken] = useState("");
  const [bankId, setBankId] = useState(DEMO_BANKS[0].bankId);
  const setSession = useAppStore((s) => s.setSession);
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const selected = DEMO_BANKS.find((b) => b.bankId === bankId);
    setSession(token.trim(), bankId, selected?.bankName || bankId);
    navigate("/match");
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={handleSubmit} className="w-full max-w-md bg-white rounded-xl shadow p-6 space-y-4">
        <h1 className="text-2xl font-bold text-rose-700">HemoRelay Bank Sign-In</h1>
        <p className="text-sm text-slate-600">Sign in with your Cognito JWT or select a demo blood bank.</p>
        <div>
          <label className="block text-sm font-medium mb-1">Blood Bank</label>
          <select
            value={bankId}
            onChange={(e) => setBankId(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm"
          >
            {DEMO_BANKS.map((b) => (
              <option key={b.bankId} value={b.bankId}>
                {b.bankName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Cognito ID Token</label>
          <textarea
            value={token}
            onChange={(e) => setToken(e.target.value)}
            rows={3}
            placeholder="Paste Cognito Bearer JWT..."
            className="w-full border rounded-lg px-3 py-2 text-xs font-mono"
          />
        </div>
        <button type="submit" className="w-full bg-rose-600 hover:bg-rose-700 text-white font-medium py-2 rounded-lg">
          Enter HemoRelay
        </button>
      </form>
    </div>
  );
}
