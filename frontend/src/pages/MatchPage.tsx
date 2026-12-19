import { AlertTriangle, Clock, MapPin, Search, ShieldAlert, X } from "lucide-react";
import { useState } from "react";
import { api, ApiConflictError } from "../api/client";
import AmbientCellFlow from "../components/AmbientCellFlow";
import { BloodBagSvg } from "../components/BloodBagButton";
import { COMPONENT_SPECS } from "../constants/components";
import { useAppStore } from "../store/useAppStore";
import type { BloodGroup, ComponentCode, MatchCandidate } from "../types";

const BLOOD_GROUPS: BloodGroup[] = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];
const ALL_COMPONENTS: ComponentCode[] = [
  "RDP",
  "SDP",
  "PRBC_SAGM",
  "PRBC_CPDA1",
  "FFP_FROZEN",
  "FFP_THAWED",
];

function expiryBadgeClass(hours: number) {
  if (hours < 6) return "bg-rose-50 text-crimson-700 border-rose-200";
  if (hours < 12) return "bg-amber-50 text-amber-800 border-amber-200";
  return "bg-emerald-50 text-emerald-700 border-emerald-200";
}

function expiryUrgencyLabel(hours: number) {
  if (hours < 6) return "CRITICAL · EXPIRING SOON";
  if (hours < 12) return "URGENT <12H RESCUE";
  return "VIABLE WINDOW";
}

export default function MatchPage() {
  const token = useAppStore((s) => s.token);
  const component = useAppStore((s) => s.selectedComponent);
  const setComponent = useAppStore((s) => s.setSelectedComponent);
  const bloodGroup = useAppStore((s) => s.selectedBloodGroup);
  const setBloodGroup = useAppStore((s) => s.setSelectedBloodGroup);

  const [unitsNeeded, setUnitsNeeded] = useState<number>(1);
  const [maxTransitMinutes, setMaxTransitMinutes] = useState<number>(
    component === "RDP" || component === "SDP" ? 180 : 240
  );
  const [includeCompatible, setIncludeCompatible] = useState<boolean>(true);
  const [candidates, setCandidates] = useState<MatchCandidate[]>([]);
  const [fallbacks, setFallbacks] = useState<MatchCandidate[] | null>(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const activeSpec = COMPONENT_SPECS[component];
  const topCandidate = candidates[0] ?? null;
  const topHours = topCandidate?.hoursRemaining;
  const isUrgentExpiring = topHours !== undefined && topHours < 12;

  const handleComponentChange = (next: ComponentCode) => {
    setComponent(next);
    setMaxTransitMinutes(next === "RDP" || next === "SDP" ? 180 : 240);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    setFallbacks(null);
    setLoading(true);
    try {
      const res = await api.searchMatch(token, {
        component,
        bloodGroup,
        unitsNeeded,
        maxTransitMinutes,
        includeCompatible,
      });
      setCandidates(res.candidates);
      setStatusMsg(
        `Evaluated ${res.evaluatedCount} units (${res.rejectedUnsafeExpiry} excluded for unsafe <2h expiry margin).`
      );
    } catch (err) {
      setErrorMsg((err as Error).message || "Sign in with a bank JWT to query FEFO matches.");
    } finally {
      setLoading(false);
    }
  };

  const handleClaim = async (c: MatchCandidate) => {
    setErrorMsg("");
    try {
      await api.claimUnits(
        token,
        [{ unitId: c.unitId, version: c.version }],
        `Urgent ${c.component} ${c.bloodGroup}`
      );
      setStatusMsg(`Reserved unit ${c.unitId} from ${c.bankName} (15-minute atomic lease active).`);
      setFallbacks(null);
    } catch (err) {
      if (err instanceof ApiConflictError) {
        setFallbacks(err.fallbackCandidates);
      } else {
        setErrorMsg((err as Error).message);
      }
    }
  };

  return (
    <div className="relative space-y-6 py-2 animate-phase-in">
      <div>
        <div className="text-xs font-mono uppercase tracking-[0.18em] text-ink-400">
          EXPIRY-FIRST MATCHER (FEFO) // 2H CLINICAL SAFETY BUFFER
        </div>
        <h1 className="mt-1.5 text-3xl font-light tracking-tight text-ink-900">
          Shortage Matcher
        </h1>
      </div>

      {/* Side-by-Side Split: Big Floating Bottle + Flowing Cells (Left) | Clean Search Form (Right) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
        {/* Left: Big Floating Bottle + Flowing Cells of Selected Bottle + Prominent Shelf Life & Expiry */}
        <div className="relative md:col-span-5 bg-surface/95 border border-[#E5DFD7] rounded-3xl p-5 sm:p-6 shadow-card flex items-center gap-5 overflow-hidden">
          <AmbientCellFlow component={component} />

          <div className="relative z-10 shrink-0 animate-bag-float drop-shadow-[0_22px_24px_rgba(95,22,24,0.2)]">
            <BloodBagSvg
              component={component}
              bloodGroup={bloodGroup}
              className="w-28 h-42 sm:w-32 sm:h-48"
              active
              animateFlow
            />
          </div>

          <div className="relative z-10 min-w-0 space-y-3">
            <div>
              <div className="text-xs font-mono uppercase tracking-[0.14em] text-ink-500">
                {component} · {activeSpec.tempRangeLabel}
              </div>
              <div className="text-lg font-semibold text-ink-900 leading-snug">
                {activeSpec.clinicalName}
              </div>
            </div>

            <div>
              <div className="text-xs font-mono uppercase tracking-[0.12em] text-ink-500">
                Shelf Life
              </div>
              <div className="text-2xl sm:text-[26px] font-semibold tracking-tight text-ink-900 leading-tight">
                {activeSpec.shelfLifeLabel.replace(" Shelf Life", "")}
              </div>
            </div>

            <div
              className={`rounded-2xl border px-3.5 py-2.5 backdrop-blur-sm ${
                topHours !== undefined
                  ? expiryBadgeClass(topHours)
                  : component === "RDP" || component === "SDP" || component === "FFP_THAWED"
                  ? "bg-rose-50/90 text-crimson-700 border-rose-200"
                  : "bg-white/90 text-ink-700 border-[#E5DFD7]"
              }`}
            >
              <div className="text-xs font-mono uppercase tracking-[0.12em]">
                {topHours !== undefined
                  ? expiryUrgencyLabel(topHours)
                  : "EXPIRY RESCUE WINDOW"}
              </div>
              <div className="mt-0.5 text-xl sm:text-2xl font-bold tracking-tight tabular-nums leading-tight">
                {topHours !== undefined
                  ? `${topHours}h Remaining`
                  : component === "RDP" || component === "SDP"
                  ? "120h Max · <12h Alert"
                  : component === "FFP_THAWED"
                  ? "24h Critical Window"
                  : activeSpec.shelfLifeLabel.replace(" Shelf Life", "")}
              </div>
              {isUrgentExpiring && (
                <div className="text-xs font-semibold mt-0.5">
                  Prioritized for immediate FEFO transfer
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Clean Component / Blood-Group Search Bar */}
        <form
          onSubmit={handleSearch}
          className="md:col-span-7 bg-surface/95 border border-[#E5DFD7] rounded-3xl p-5 sm:p-6 shadow-card flex flex-col justify-between gap-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase tracking-[0.12em] text-ink-500 mb-1.5">
                Component
              </label>
              <select
                value={component}
                onChange={(e) => handleComponentChange(e.target.value as ComponentCode)}
                className="w-full bg-white border border-[#E2DBD2] rounded-xl px-3.5 py-2.5 text-sm font-medium text-ink-900 outline-none focus:border-crimson-600"
              >
                {ALL_COMPONENTS.map((code) => (
                  <option key={code} value={code}>
                    {code} — {COMPONENT_SPECS[code].clinicalName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-[0.12em] text-ink-500 mb-1.5">
                Recipient Blood Group
              </label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                className="w-full bg-white border border-[#E2DBD2] rounded-xl px-3.5 py-2.5 text-sm font-medium text-ink-900 outline-none focus:border-crimson-600"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-[0.12em] text-ink-500 mb-1.5">
                Units Needed
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={unitsNeeded}
                onChange={(e) => setUnitsNeeded(Math.max(1, Number(e.target.value)))}
                className="w-full bg-white border border-[#E2DBD2] rounded-xl px-3.5 py-2.5 text-sm font-mono text-ink-900 outline-none focus:border-crimson-600"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-[0.12em] text-ink-500 mb-1.5">
                Max Transit (min)
              </label>
              <input
                type="number"
                min={10}
                max={360}
                value={maxTransitMinutes}
                onChange={(e) => setMaxTransitMinutes(Number(e.target.value))}
                className="w-full bg-white border border-[#E2DBD2] rounded-xl px-3.5 py-2.5 text-sm font-mono text-ink-900 outline-none focus:border-crimson-600"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-ink-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeCompatible}
                onChange={(e) => setIncludeCompatible(e.target.checked)}
                className="rounded border-[#D5CEC5] text-crimson-600 focus:ring-crimson-600"
              />
              Include ABO/Rh compatible secondary matches
            </label>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-crimson-600 hover:bg-crimson-700 disabled:opacity-60 text-white text-xs font-semibold tracking-wide transition-colors shadow-sm"
            >
              <Search className="w-3.5 h-3.5" />
              {loading ? "Searching..." : "Search FEFO Matches"}
            </button>
          </div>
        </form>
      </div>

      {statusMsg && (
        <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 px-4 py-3 text-sm text-emerald-900">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-900">
          <ShieldAlert className="w-4 h-4 text-crimson-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Ranked Candidate Cards */}
      <div className="space-y-3">
        {candidates.length === 0 ? (
          <div className="bg-surface/80 border border-[#E5DFD7] rounded-3xl py-9 text-center text-sm text-ink-500">
            Select component and recipient blood group, then click <strong>Search FEFO Matches</strong> to rank viable units.
          </div>
        ) : (
          candidates.map((c, idx) => {
            const expiryPct = Math.round((c.scoreBreakdown?.expiry ?? 0) * 100);
            const transitPct = Math.round((c.scoreBreakdown?.transit ?? 0) * 100);
            const compatPct = Math.round((c.scoreBreakdown?.compat ?? 0) * 100);
            const urgent = c.hoursRemaining < 12;

            return (
              <div
                key={c.unitId}
                style={{ animationDelay: `${Math.min(idx * 60, 300)}ms` }}
                className="bg-surface/95 border border-[#E5DFD7] rounded-2xl p-4 sm:p-5 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-soft animate-phase-in"
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <BloodBagSvg component={c.component} bloodGroup={c.bloodGroup} className="w-12 h-18 shrink-0" animateFlow={true} />

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-base font-semibold text-ink-900">{c.bankName}</span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-bold tabular-nums ${
                          urgent ? "text-base sm:text-lg" : "text-sm"
                        } ${expiryBadgeClass(c.hoursRemaining)}`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        {c.hoursRemaining}h left{c.hoursRemaining < 6 ? " · EXPIRING" : ""}
                      </span>
                      <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-[#EFECE7] text-ink-700">
                        {c.matchType}
                      </span>
                      <span className="inline-flex items-center gap-1 text-sm text-ink-500">
                        <MapPin className="w-3.5 h-3.5" />
                        {c.distanceKm} km · {c.estimatedTransitMins} min
                      </span>
                    </div>

                    {/* FEFO Score Breakdown Bars */}
                    <div className="grid grid-cols-3 gap-3 max-w-md pt-0.5">
                      <div>
                        <div className="flex justify-between text-xs font-mono text-ink-500 mb-1">
                          <span>Expiry (50%)</span>
                          <span>{expiryPct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#E5DFD7] overflow-hidden">
                          <div className="h-full bg-crimson-600 rounded-full animate-bar-grow transition-all duration-500" style={{ width: `${expiryPct}%` }} />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-xs font-mono text-ink-500 mb-1">
                          <span>Transit (30%)</span>
                          <span>{transitPct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#E5DFD7] overflow-hidden">
                          <div className="h-full bg-ink-900 rounded-full animate-bar-grow transition-all duration-500" style={{ width: `${transitPct}%` }} />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-xs font-mono text-ink-500 mb-1">
                          <span>Compat (20%)</span>
                          <span>{compatPct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#E5DFD7] overflow-hidden">
                          <div className="h-full bg-emerald-600 rounded-full animate-bar-grow transition-all duration-500" style={{ width: `${compatPct}%` }} />
                        </div>
                      </div>
                    </div>

                    {c.warning && (
                      <div className="inline-flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-lg">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        {c.warning}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                  <div className="text-right">
                    <div className="text-xs font-mono uppercase text-ink-400">FEFO Score</div>
                    <div className="text-xl font-semibold tabular-nums text-ink-900">{c.score}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleClaim(c)}
                    className="px-4 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-xs font-semibold tracking-wide transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95 shadow-sm"
                  >
                    1-Click Claim
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 409 Conflict Fallback Modal */}
      {fallbacks && (
        <div className="fixed inset-0 z-50 bg-ink-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#FAF8F5] border border-amber-300 rounded-3xl p-6 shadow-soft space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-semibold text-amber-950">
                    409 Conflict — Unit Already Claimed
                  </h3>
                  <p className="text-sm text-amber-800 mt-0.5">
                    Select a next-best FEFO fallback candidate below to claim in one click:
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFallbacks(null)}
                aria-label="Close conflict modal"
                className="w-8 h-8 rounded-full bg-white border border-[#E2DBD2] flex items-center justify-center text-ink-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {fallbacks.map((fb) => (
                <div
                  key={fb.unitId}
                  className="flex items-center justify-between gap-3 bg-white border border-amber-200 rounded-2xl p-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-ink-900 truncate">{fb.bankName}</div>
                    <div className="text-xs text-ink-500">
                      {fb.hoursRemaining}h left · {fb.estimatedTransitMins} min · FEFO {fb.score}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleClaim(fb)}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0"
                  >
                    Claim Fallback
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
