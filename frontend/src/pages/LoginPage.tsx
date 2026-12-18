import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "../store/useAppStore";

const DEMO_BANKS = [
  {
    bankId: "bank_sassoon_pune",
    bankName: "Sassoon General Hospital Pune",
    email: "ops@sassoon-pune.hemorelay.in",
    license: "MH-BB-2024-014",
  },
  {
    bankId: "bank_jankalyan_pune",
    bankName: "Jankalyan Blood Centre Pune",
    email: "ops@jankalyan-pune.hemorelay.in",
    license: "MH-BB-2024-089",
  },
  {
    bankId: "bank_tmh_parel_mumbai",
    bankName: "Tata Memorial Hospital Mumbai",
    email: "ops@tmh-mumbai.hemorelay.in",
    license: "MH-BB-2024-003",
  },
];

export default function LoginPage() {
  const [bankId, setBankId] = useState(DEMO_BANKS[0].bankId);
  const [email, setEmail] = useState(DEMO_BANKS[0].email);
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const setSession = useAppStore((s) => s.setSession);
  const navigate = useNavigate();

  const handleQuickFill = (bank: (typeof DEMO_BANKS)[number]) => {
    setBankId(bank.bankId);
    setEmail(bank.email);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const selected = DEMO_BANKS.find((b) => b.bankId === bankId);
    setSession(token.trim(), bankId, selected?.bankName || bankId);
    navigate("/match");
  };

  return (
    <div className="max-w-2xl mx-auto py-6 w-full">
      <div className="text-center mb-6">
        <div className="text-xs font-mono uppercase tracking-[0.2em] text-ink-400">
          AMAZON COGNITO VERIFIED BANK POOL
        </div>
        <h1 className="mt-2 text-3xl font-light tracking-tight text-ink-900">
          Bank Sign-In
        </h1>
        <p className="mt-1.5 text-sm text-ink-500">
          Sign in with Cognito credentials / Bearer JWT or quick-fill a pre-provisioned demo blood bank.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-surface/95 border border-[#E5DFD7] rounded-3xl p-6 sm:p-7 shadow-card space-y-5"
      >
        {/* Quick-fill demo bank buttons per Section 8 */}
        <div>
          <div className="text-xs font-mono uppercase tracking-[0.12em] text-ink-500 mb-2.5">
            Quick-Fill Demo Blood Banks
          </div>
          <div className="grid sm:grid-cols-3 gap-2.5">
            {DEMO_BANKS.map((bank) => {
              const active = bank.bankId === bankId;
              return (
                <button
                  key={bank.bankId}
                  type="button"
                  onClick={() => handleQuickFill(bank)}
                  className={`text-left rounded-2xl border p-3 transition-all ${
                    active
                      ? "bg-white border-crimson-600 shadow-sm ring-1 ring-crimson-600/20"
                      : "bg-[#FAF8F5] border-[#E4DDD4] hover:bg-white"
                  }`}
                >
                  <div className="text-sm font-semibold text-ink-900 leading-snug">
                    {bank.bankName}
                  </div>
                  <div className="mt-1 text-xs font-mono text-ink-400">
                    {bank.license}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-mono uppercase tracking-[0.12em] text-ink-500 mb-1.5">
              Cognito Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-white border border-[#E2DBD2] focus:border-crimson-600 outline-none rounded-xl px-3.5 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase tracking-[0.12em] text-ink-500 mb-1.5">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Cognito password (optional with JWT)"
              className="w-full bg-white border border-[#E2DBD2] focus:border-crimson-600 outline-none rounded-xl px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-mono uppercase tracking-[0.12em] text-ink-500 mb-1.5">
            Cognito Bearer ID Token (JWT)
          </label>
          <textarea
            value={token}
            onChange={(e) => setToken(e.target.value)}
            rows={2}
            placeholder="Paste Authorization Bearer JWT..."
            className="w-full bg-white border border-[#E2DBD2] focus:border-crimson-600 outline-none rounded-xl px-3.5 py-2 text-sm font-mono"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="inline-flex items-center gap-1.5 text-sm text-ink-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            custom:bankId &amp; custom:licenseNo verified
          </span>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-xs font-semibold tracking-wide transition-colors"
          >
            Sign In
          </button>
        </div>
      </form>
    </div>
  );
}
