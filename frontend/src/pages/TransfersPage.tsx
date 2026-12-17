import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAppStore } from "../store/useAppStore";

export default function TransfersPage() {
  const token = useAppStore((s) => s.token);
  const [incoming, setIncoming] = useState<Record<string, unknown>[]>([]);
  const [outgoing, setOutgoing] = useState<Record<string, unknown>[]>([]);
  const [msg, setMsg] = useState("");

  const load = async () => {
    if (!token) return;
    const res = await api.getMyTransfers(token);
    setIncoming(res.incoming);
    setOutgoing(res.outgoing);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [token]);

  const handleDispatch = async (id: string) => {
    const temp = Number(prompt("Enter dispatch cold-box temperature (°C):", "22.0"));
    if (Number.isNaN(temp)) return;
    try {
      await api.dispatchTransfer(token, id, temp);
      setMsg(`Dispatched ${id} at ${temp}°C`);
      await load();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  const handleReceive = async (id: string) => {
    const temp = Number(prompt("Enter arrival temperature (°C):", "22.2"));
    if (Number.isNaN(temp)) return;
    try {
      await api.receiveTransfer(token, id, temp);
      setMsg(`Received ${id} at ${temp}°C — NBTC S3 Receipt archived.`);
      await load();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  const handleViewReceipt = async (id: string) => {
    const res = await api.getReceiptUrl(token, id);
    window.open(res.presignedUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold">Transfers & S3 Audit Receipts</h2>
      {msg && <div className="text-sm bg-slate-100 p-3 rounded-lg">{msg}</div>}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded-xl shadow space-y-2">
          <h3 className="font-semibold">Incoming Claims</h3>
          {incoming.map((t) => (
            <div key={String(t.transferId)} className="border p-3 rounded-lg flex justify-between items-center text-sm">
              <div>
                <div className="font-mono text-xs">{String(t.transferId)}</div>
                <div>{String(t.component)} · {String(t.bloodGroup)} · <strong>{String(t.status)}</strong></div>
              </div>
              {t.status === "IN_TRANSIT" && (
                <button onClick={() => handleReceive(String(t.transferId))} className="bg-emerald-600 text-white px-3 py-1 rounded text-xs">Confirm Receipt</button>
              )}
              {t.status === "RECEIVED" && (
                <button onClick={() => handleViewReceipt(String(t.transferId))} className="bg-slate-800 text-white px-3 py-1 rounded text-xs">S3 Receipt</button>
              )}
            </div>
          ))}
        </div>
        <div className="bg-white p-4 rounded-xl shadow space-y-2">
          <h3 className="font-semibold">Outgoing Dispatches</h3>
          {outgoing.map((t) => (
            <div key={String(t.transferId)} className="border p-3 rounded-lg flex justify-between items-center text-sm">
              <div>
                <div className="font-mono text-xs">{String(t.transferId)}</div>
                <div>{String(t.component)} · {String(t.bloodGroup)} · <strong>{String(t.status)}</strong></div>
              </div>
              {t.status === "RESERVED" && (
                <button onClick={() => handleDispatch(String(t.transferId))} className="bg-rose-600 text-white px-3 py-1 rounded text-xs">Dispatch</button>
              )}
              {t.status === "RECEIVED" && (
                <button onClick={() => handleViewReceipt(String(t.transferId))} className="bg-slate-800 text-white px-3 py-1 rounded text-xs">S3 Receipt</button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
