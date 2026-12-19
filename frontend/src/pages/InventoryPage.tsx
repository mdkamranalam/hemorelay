import { Plus, RefreshCw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../api/client";
import MetricCard from "../components/MetricCard";
import { COMPONENT_SPECS } from "../constants/components";
import { useAppStore } from "../store/useAppStore";
import type { BloodGroup, ComponentCode } from "../types";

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

export default function InventoryPage() {
  const token = useAppStore((s) => s.token);
  const bankName = useAppStore((s) => s.bankName);
  const [units, setUnits] = useState<Record<string, unknown>[]>([]);
  const [kpis, setKpis] = useState({
    availableCount: 0,
    critical12hCount: 0,
    reservedCount: 0,
    rescuedCount: 0,
  });
  const [watchdogMsg, setWatchdogMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Add Unit Drawer state (enforces TTI non-reactive checkbox per Section 8)
  const [newComponent, setNewComponent] = useState<ComponentCode>("RDP");
  const [newGroup, setNewGroup] = useState<BloodGroup>("B+");
  const [segmentNo, setSegmentNo] = useState("SEG-2026-88412");
  const [storageTempC, setStorageTempC] = useState("22.0");
  const [ttiConfirmed, setTtiConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!token) return;
    setErrorMsg("");
    const [invRes, bankRes] = await Promise.all([
      api.getMyInventory(token),
      api.getMyBank(token),
    ]);
    setUnits(invRes.units);
    if (bankRes?.kpis) setKpis(bankRes.kpis);
  };

  useEffect(() => {
    load().catch((err) => setErrorMsg((err as Error).message));
  }, [token]);

  const handleWatchdog = async () => {
    try {
      setErrorMsg("");
      const res = await api.triggerWatchdog(token);
      setWatchdogMsg(JSON.stringify(res, null, 2));
      await load();
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ttiConfirmed) return;
    setSaving(true);
    setErrorMsg("");
    try {
      await api.registerUnit(token, {
        component: newComponent,
        bloodGroup: newGroup,
        segmentNo,
        ttiStatus: "NON_REACTIVE",
        storageTempC: Number(storageTempC),
      });
      setDrawerOpen(false);
      setTtiConfirmed(false);
      await load();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 py-2">
      {/* Header Row — strictly Add Unit & Run Watchdog Sweep buttons per Section 8 */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-mono uppercase tracking-[0.18em] text-ink-400">
            {bankName ? `${bankName} // ` : ""}COLD-CHAIN INVENTORY RADAR
          </div>
          <h1 className="mt-1.5 text-3xl font-light tracking-tight text-ink-900">
            My Inventory &amp; Expiry Radar
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const spec = COMPONENT_SPECS[newComponent];
              setStorageTempC(String(((spec.dispatchMinC + spec.dispatchMaxC) / 2).toFixed(1)));
              setDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-xs font-semibold tracking-wide transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Unit
          </button>
          <button
            type="button"
            onClick={handleWatchdog}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-ink-900 hover:bg-ink-700 text-white text-xs font-semibold tracking-wide transition-colors shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Run Watchdog Sweep
          </button>
        </div>
      </div>

      {/* 4-Card KPI Strip per Section 8 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Available"
          value={kpis.availableCount}
          unit="units"
          progress={Math.min(100, kpis.availableCount * 10 || 12)}
          sublabel="ACTIVE STOCK"
          footer="Ready for FEFO matching"
        />
        <MetricCard
          title="Critical <12h"
          value={kpis.critical12hCount}
          unit="units"
          progress={Math.min(100, kpis.critical12hCount * 25 || 8)}
          sublabel="SNS ESCALATION TIER"
          footer="Imminent expiry rescue"
          highlight={kpis.critical12hCount > 0}
        />
        <MetricCard
          title="Reserved Leases"
          value={kpis.reservedCount}
          unit="locked"
          progress={Math.min(100, kpis.reservedCount * 25 || 8)}
          sublabel="15-MIN ATOMIC HOLD"
          footer="DynamoDB TransactWrite"
        />
        <MetricCard
          title="Rescued"
          value={kpis.rescuedCount}
          unit="units"
          kind="ecg"
          sublabel="COMPLETED TRANSFERS"
          footer="S3 NBTC audited"
        />
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-900">
          {errorMsg}
        </div>
      )}

      {watchdogMsg && (
        <pre className="text-xs font-mono bg-ink-900 text-emerald-300 p-4 rounded-2xl overflow-x-auto shadow-card animate-phase-in">
          {watchdogMsg}
        </pre>
      )}

      {/* Inventory Table */}
      <div className="bg-surface/95 border border-[#E5DFD7] rounded-3xl shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#EFEBE5] text-left text-xs font-mono uppercase tracking-[0.12em] text-ink-500">
              <tr>
                <th className="py-3.5 px-4">Unit ID</th>
                <th className="py-3.5 px-4">Component</th>
                <th className="py-3.5 px-4">Group</th>
                <th className="py-3.5 px-4">Hours Left</th>
                <th className="py-3.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE4DC]">
              {units.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-ink-500">
                    {token
                      ? "No blood units registered yet. Click Add Unit to register one."
                      : "Sign in with a bank workspace & Cognito JWT to inspect live inventory."}
                  </td>
                </tr>
              ) : (
                units.map((u, idx) => {
                  const comp = String(u.component || "");
                  const hrs = Number(u.hoursRemaining ?? 0);
                  return (
                    <tr
                      key={String(u.unitId)}
                      style={{ animationDelay: `${Math.min(idx * 45, 250)}ms` }}
                      className="hover:bg-white/80 transition-colors duration-200 animate-row-in"
                    >
                      <td className="py-3 px-4 font-mono text-sm text-ink-900">{String(u.unitId)}</td>
                      <td className="py-3 px-4 text-sm font-medium text-ink-700">{comp}</td>
                      <td className="py-3 px-4 font-semibold text-sm text-ink-900">{String(u.bloodGroup)}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-sm font-semibold ${expiryBadgeClass(
                            hrs
                          )}`}
                        >
                          {hrs < 12 && (
                            <span className="w-1.5 h-1.5 rounded-full bg-crimson-600 animate-pulse" />
                          )}
                          {hrs}h
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-ink-700">
                        <span className="inline-flex items-center gap-1.5">
                          {String(u.status) === "AVAILABLE" && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          )}
                          {String(u.status)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Unit Drawer (enforcing mandatory TTI NON_REACTIVE checkbox per Section 8) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-ink-900/40 backdrop-blur-sm flex justify-end">
          <form
            onSubmit={handleAddUnit}
            className="w-full max-w-md bg-[#FAF8F5] border-l border-[#E2DBD2] h-full p-6 shadow-soft flex flex-col justify-between overflow-y-auto"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-mono uppercase tracking-[0.14em] text-ink-400">
                    POST /INVENTORY/UNITS
                  </div>
                  <h3 className="text-xl font-medium text-ink-900">Add Blood Unit</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close drawer"
                  className="w-8 h-8 rounded-full bg-white border border-[#E2DBD2] flex items-center justify-center text-ink-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-[0.12em] text-ink-500 mb-1.5">
                  Component Code
                </label>
                <select
                  value={newComponent}
                  onChange={(e) => {
                    const code = e.target.value as ComponentCode;
                    setNewComponent(code);
                    const spec = COMPONENT_SPECS[code];
                    setStorageTempC(String(((spec.dispatchMinC + spec.dispatchMaxC) / 2).toFixed(1)));
                  }}
                  className="w-full bg-white border border-[#E2DBD2] rounded-xl px-3 py-2 text-sm"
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
                  ABO / Rh Blood Group
                </label>
                <select
                  value={newGroup}
                  onChange={(e) => setNewGroup(e.target.value as BloodGroup)}
                  className="w-full bg-white border border-[#E2DBD2] rounded-xl px-3 py-2 text-sm"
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
                  Segment Number
                </label>
                <input
                  type="text"
                  value={segmentNo}
                  onChange={(e) => setSegmentNo(e.target.value)}
                  className="w-full bg-white border border-[#E2DBD2] rounded-xl px-3 py-2 text-sm font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-[0.12em] text-ink-500 mb-1.5">
                  Storage Temp (°C) — Valid: {COMPONENT_SPECS[newComponent].tempRangeLabel}
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={storageTempC}
                  onChange={(e) => setStorageTempC(e.target.value)}
                  className="w-full bg-white border border-[#E2DBD2] rounded-xl px-3 py-2 text-sm font-mono"
                  required
                />
              </div>

              {/* Mandatory TTI Non-Reactive Checkbox per Section 8 */}
              <label className="flex items-start gap-2.5 bg-white border border-[#E2DBD2] rounded-2xl p-3.5 text-sm text-ink-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ttiConfirmed}
                  onChange={(e) => setTtiConfirmed(e.target.checked)}
                  className="mt-0.5 rounded border-[#D5CEC5] text-crimson-600 focus:ring-crimson-600"
                  required
                />
                <span>
                  I confirm this unit is <strong>TTI NON-REACTIVE</strong> (HIV, HBV, HCV, Syphilis, Malaria screened).
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={saving || !ttiConfirmed}
              className="mt-6 w-full py-2.5 rounded-xl bg-crimson-600 hover:bg-crimson-700 disabled:opacity-50 text-white text-xs font-semibold tracking-wide transition-colors"
            >
              {saving ? "Registering..." : "Register Unit"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}