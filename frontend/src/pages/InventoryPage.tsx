import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAppStore } from "../store/useAppStore";
import type { BloodGroup, ComponentCode } from "../types";

export default function InventoryPage() {
  const token = useAppStore((s) => s.token);
  const [units, setUnits] = useState<Record<string, unknown>[]>([]);
  const [watchdogMsg, setWatchdogMsg] = useState("");
  const [component, setComponent] = useState<ComponentCode>("RDP");
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>("B+");
  const [segmentNo, setSegmentNo] = useState("SEG-2026-001");
  const [ttiConfirmed, setTtiConfirmed] = useState(true);
  const [formMsg, setFormMsg] = useState("");

  const load = async () => {
    if (!token) return;
    const res = await api.getMyInventory(token);
    setUnits(res.units);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [token]);

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg("");
    try {
      await api.registerUnit(token, {
        component,
        bloodGroup,
        segmentNo,
        ttiStatus: ttiConfirmed ? "NON_REACTIVE" : "PENDING",
      });
      setFormMsg("Unit registered successfully.");
      await load();
    } catch (err) {
      setFormMsg((err as Error).message);
    }
  };

  const handleWatchdog = async () => {
    const res = await api.triggerWatchdog(token);
    setWatchdogMsg(JSON.stringify(res));
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold">My Inventory & Expiry Radar</h2>
        <button onClick={handleWatchdog} className="bg-slate-800 text-white px-3 py-2 rounded-lg text-sm">
          Run Watchdog Sweep
        </button>
      </div>

      <form onSubmit={handleAddUnit} className="bg-white p-4 rounded-xl shadow flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-slate-600">Component</label>
          <select value={component} onChange={(e) => setComponent(e.target.value as ComponentCode)} className="border rounded px-2 py-1.5 text-sm">
            <option value="RDP">RDP</option>
            <option value="SDP">SDP</option>
            <option value="PRBC_SAGM">PRBC_SAGM</option>
            <option value="PRBC_CPDA1">PRBC_CPDA1</option>
            <option value="FFP_FROZEN">FFP_FROZEN</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">Blood Group</label>
          <select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value as BloodGroup)} className="border rounded px-2 py-1.5 text-sm">
            {["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"].map((bg) => (
              <option key={bg} value={bg}>{bg}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">Segment No</label>
          <input value={segmentNo} onChange={(e) => setSegmentNo(e.target.value)} className="border rounded px-2 py-1.5 text-sm" required />
        </div>
        <label className="flex items-center gap-1.5 text-xs font-medium pb-2">
          <input type="checkbox" checked={ttiConfirmed} onChange={(e) => setTtiConfirmed(e.target.checked)} />
          TTI Non-Reactive
        </label>
        <button type="submit" className="bg-rose-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium">
          Add Unit
        </button>
      </form>

      {formMsg && <div className="text-sm bg-slate-100 p-2 rounded">{formMsg}</div>}
      {watchdogMsg && <pre className="text-xs bg-slate-900 text-emerald-300 p-3 rounded-lg">{watchdogMsg}</pre>}

      <div className="bg-white rounded-xl shadow overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-left">
            <tr>
              <th className="p-3">Unit ID</th>
              <th className="p-3">Component</th>
              <th className="p-3">Group</th>
              <th className="p-3">Hours Left</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {units.map((u) => (
              <tr key={String(u.unitId)} className="border-t">
                <td className="p-3 font-mono text-xs">{String(u.unitId)}</td>
                <td className="p-3">{String(u.component)}</td>
                <td className="p-3 font-semibold">{String(u.bloodGroup)}</td>
                <td className="p-3">{String(u.hoursRemaining)}h</td>
                <td className="p-3">{String(u.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
