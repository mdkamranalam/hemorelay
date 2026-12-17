import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAppStore } from "../store/useAppStore";

export default function InventoryPage() {
  const token = useAppStore((s) => s.token);
  const [units, setUnits] = useState<Record<string, unknown>[]>([]);
  const [watchdogMsg, setWatchdogMsg] = useState("");

  const load = async () => {
    if (!token) return;
    const res = await api.getMyInventory(token);
    setUnits(res.units);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [token]);

  const handleWatchdog = async () => {
    const res = await api.triggerWatchdog(token);
    setWatchdogMsg(JSON.stringify(res));
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold">My Inventory & Expiry Radar</h2>
        <button onClick={handleWatchdog} className="bg-slate-800 text-white px-3 py-2 rounded-lg text-sm">
          Run Watchdog Sweep
        </button>
      </div>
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
