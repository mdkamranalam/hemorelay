import { useState } from "react";
import { api, ApiConflictError } from "../api/client";
import { useAppStore } from "../store/useAppStore";
import type { BloodGroup, ComponentCode, MatchCandidate } from "../types";

export default function MatchPage() {
  const token = useAppStore((s) => s.token);
  const [component, setComponent] = useState<ComponentCode>("RDP");
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>("B+");
  const [candidates, setCandidates] = useState<MatchCandidate[]>([]);
  const [fallbacks, setFallbacks] = useState<MatchCandidate[] | null>(null);
  const [statusMsg, setStatusMsg] = useState("");

  const handleSearch = async () => {
    setStatusMsg("");
    setFallbacks(null);
    const res = await api.searchMatch(token, {
      component,
      bloodGroup,
      unitsNeeded: 1,
      maxTransitMinutes: 180,
      includeCompatible: true,
    });
    setCandidates(res.candidates);
    setStatusMsg(`Evaluated ${res.evaluatedCount} units (${res.rejectedUnsafeExpiry} rejected for unsafe expiry margin).`);
  };

  const handleClaim = async (c: MatchCandidate) => {
    try {
      await api.claimUnits(token, [{ unitId: c.unitId, version: c.version }], `Urgent ${c.component} ${c.bloodGroup}`);
      setStatusMsg(`Reserved unit ${c.unitId} from ${c.bankName} (15-minute lease).`);
      setFallbacks(null);
    } catch (err) {
      if (err instanceof ApiConflictError) {
        setFallbacks(err.fallbackCandidates);
      } else {
        setStatusMsg((err as Error).message);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 rounded-xl shadow flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-slate-600">Component</label>
          <select value={component} onChange={(e) => setComponent(e.target.value as ComponentCode)} className="border rounded px-3 py-2 text-sm">
            <option value="RDP">RDP (Platelets)</option>
            <option value="SDP">SDP (Apheresis)</option>
            <option value="PRBC_SAGM">PRBC (SAGM)</option>
            <option value="PRBC_CPDA1">PRBC (CPDA-1)</option>
            <option value="FFP_FROZEN">FFP (Frozen)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">Recipient Blood Group</label>
          <select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value as BloodGroup)} className="border rounded px-3 py-2 text-sm">
            {["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"].map((bg) => (
              <option key={bg} value={bg}>{bg}</option>
            ))}
          </select>
        </div>
        <button onClick={handleSearch} className="bg-rose-600 text-white px-4 py-2 rounded-lg text-sm font-medium">
          Search FEFO Matches
        </button>
      </div>

      {statusMsg && <div className="text-sm text-slate-700 bg-slate-100 p-3 rounded-lg">{statusMsg}</div>}

      {fallbacks && (
        <div className="bg-amber-50 border border-amber-300 p-4 rounded-xl space-y-2">
          <h3 className="font-semibold text-amber-900">409 Conflict — Unit Already Claimed</h3>
          <p className="text-xs text-amber-800">Select a fallback candidate below:</p>
          {fallbacks.map((fb) => (
            <div key={fb.unitId} className="flex justify-between items-center bg-white p-2 rounded border">
              <span className="text-sm">{fb.bankName} — {fb.hoursRemaining}h left</span>
              <button onClick={() => handleClaim(fb)} className="bg-amber-600 text-white text-xs px-3 py-1 rounded">
                Claim Fallback
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-3">
        {candidates.map((c) => (
          <div key={c.unitId} className="bg-white p-4 rounded-xl shadow flex justify-between items-center">
            <div>
              <div className="font-semibold">{c.bankName} <span className="text-xs text-slate-500">({c.distanceKm} km · {c.estimatedTransitMins} min)</span></div>
              <div className="text-sm text-slate-600">{c.component} · {c.bloodGroup} · {c.hoursRemaining}h remaining · FEFO Score: <strong>{c.score}</strong></div>
              {c.warning && <div className="text-xs text-amber-700 mt-1">{c.warning}</div>}
            </div>
            <button onClick={() => handleClaim(c)} className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-lg text-sm">
              1-Click Claim
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
