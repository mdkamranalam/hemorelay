import { FileCheck2, Printer, Thermometer, X } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../api/client";
import { COMPONENT_SPECS } from "../constants/components";
import { useAppStore } from "../store/useAppStore";
import type { ComponentCode } from "../types";

interface TempModalState {
  mode: "dispatch" | "receive";
  transferId: string;
  component: ComponentCode;
}

interface ReceiptModalState {
  transferId: string;
  auditS3Key: string;
  integritySha256: string;
  presignedUrl: string;
  expiresInSeconds: number;
}

function formatCountdown(leaseExpiresAt?: unknown, nowSec?: number) {
  const exp = Number(leaseExpiresAt ?? 0);
  if (!exp || !nowSec) return null;
  const rem = Math.max(0, exp - nowSec);
  const mins = Math.floor(rem / 60);
  const secs = rem % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function TransfersPage() {
  const token = useAppStore((s) => s.token);
  const bankName = useAppStore((s) => s.bankName);
  const [activeTab, setActiveTab] = useState<"incoming" | "outgoing">("incoming");
  const [incoming, setIncoming] = useState<Record<string, unknown>[]>([]);
  const [outgoing, setOutgoing] = useState<Record<string, unknown>[]>([]);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [msg, setMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [tempModal, setTempModal] = useState<TempModalState | null>(null);
  const [tempInput, setTempInput] = useState("22.0");
  const [submitting, setSubmitting] = useState(false);

  const [receiptModal, setReceiptModal] = useState<ReceiptModalState | null>(null);

  // Live 15-min lease timer tick
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const load = async () => {
    if (!token) return;
    setErrorMsg("");
    const res = await api.getMyTransfers(token);
    setIncoming(res.incoming);
    setOutgoing(res.outgoing);
  };

  useEffect(() => {
    load().catch((err) => setErrorMsg((err as Error).message));
  }, [token]);

  const openTempModal = (mode: "dispatch" | "receive", t: Record<string, unknown>) => {
    const comp = (String(t.component) as ComponentCode) || "RDP";
    const spec = COMPONENT_SPECS[comp] ?? COMPONENT_SPECS.RDP;
    const mid = ((spec.dispatchMinC + spec.dispatchMaxC) / 2).toFixed(1);
    setTempInput(mid);
    setTempModal({ mode, transferId: String(t.transferId), component: comp });
  };

  const tempSpec = tempModal ? COMPONENT_SPECS[tempModal.component] : null;
  const parsedTemp = Number(tempInput);
  const tempValid =
    tempSpec && !Number.isNaN(parsedTemp)
      ? parsedTemp >= tempSpec.dispatchMinC && parsedTemp <= tempSpec.dispatchMaxC
      : true;

  const submitTempModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempModal || !tempValid) return;
    setSubmitting(true);
    setErrorMsg("");
    setMsg("");
    try {
      if (tempModal.mode === "dispatch") {
        await api.dispatchTransfer(token, tempModal.transferId, parsedTemp);
        setMsg(`Dispatched ${tempModal.transferId} at ${parsedTemp}°C.`);
      } else {
        await api.receiveTransfer(token, tempModal.transferId, parsedTemp);
        setMsg(`Received ${tempModal.transferId} at ${parsedTemp}°C — NBTC S3 receipt archived.`);
      }
      setTempModal(null);
      await load();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (transferId: string) => {
    setErrorMsg("");
    setMsg("");
    try {
      await api.cancelTransfer(token, transferId);
      setMsg(`Released RESERVED lease for ${transferId} back to AVAILABLE.`);
      await load();
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const handleOpenReceipt = async (transferId: string) => {
    setErrorMsg("");
    try {
      const res = await api.getReceiptUrl(token, transferId);
      setReceiptModal(res);
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const activeList = activeTab === "incoming" ? incoming : outgoing;

  return (
    <div className="space-y-6 py-2">
      <div>
        <div className="text-xs font-mono uppercase tracking-[0.18em] text-ink-400">
          {bankName ? `${bankName} // ` : ""}NBTC FORM A/B &amp; S3 AUDIT VAULT
        </div>
        <h1 className="mt-1.5 text-3xl font-light tracking-tight text-ink-900">
          Transfers &amp; S3 Audit Receipts
        </h1>
      </div>

      {/* Incoming Claims / Outgoing Dispatches Tabs per Section 8 */}
      <div className="inline-flex items-center gap-1.5 bg-[#EAE5DF]/80 p-1 rounded-xl border border-[#DFD8CF]">
        <button
          type="button"
          onClick={() => setActiveTab("incoming")}
          className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === "incoming" ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-900"
          }`}
        >
          Incoming Claims ({incoming.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("outgoing")}
          className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === "outgoing" ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-900"
          }`}
        >
          Outgoing Dispatches ({outgoing.length})
        </button>
      </div>

      {msg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-900">
          {msg}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-900">
          {errorMsg}
        </div>
      )}

      <div className="bg-surface/95 border border-[#E5DFD7] rounded-3xl p-5 shadow-card space-y-3">
        {activeList.length === 0 ? (
          <div className="py-10 text-center text-sm text-ink-500">
            {token
              ? `No ${activeTab === "incoming" ? "incoming claims" : "outgoing dispatches"} found.`
              : "Sign in with a bank workspace & Cognito JWT to manage transfers."}
          </div>
        ) : (
          activeList.map((t) => {
            const id = String(t.transferId);
            const status = String(t.status || "RESERVED");
            const leaseTimer = status === "RESERVED" ? formatCountdown(t.leaseExpiresAt, nowSec) : null;

            return (
              <div
                key={id}
                className="bg-white border border-[#E5DFD7] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm animate-phase-in"
              >
                <div className="space-y-1">
                  <div className="font-mono text-xs text-ink-400">{id}</div>
                  <div className="flex flex-wrap items-center gap-2 text-base font-semibold text-ink-900">
                    <span>
                      {String(t.component)} · {String(t.bloodGroup)}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EFECE7] text-xs font-mono text-ink-700">
                      {status}
                    </span>
                    {leaseTimer && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-mono text-amber-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        Lease: {leaseTimer}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeTab === "incoming" && status === "IN_TRANSIT" && (
                    <button
                      type="button"
                      onClick={() => openTempModal("receive", t)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      Confirm Receipt
                    </button>
                  )}

                  {activeTab === "outgoing" && status === "RESERVED" && (
                    <button
                      type="button"
                      onClick={() => openTempModal("dispatch", t)}
                      className="px-3.5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-xs font-semibold"
                    >
                      Dispatch
                    </button>
                  )}

                  {status === "RESERVED" && (
                    <button
                      type="button"
                      onClick={() => handleCancel(id)}
                      className="px-3.5 py-2 rounded-xl bg-white border border-[#E2DBD2] hover:border-rose-300 text-ink-700 text-xs font-semibold"
                    >
                      Cancel Lease
                    </button>
                  )}

                  {status === "RECEIVED" && (
                    <button
                      type="button"
                      onClick={() => handleOpenReceipt(id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-ink-900 hover:bg-ink-700 text-white text-xs font-semibold"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      S3 Receipt
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Dispatch / Arrival Cold-Chain Temperature Modal with Inline Range Validation */}
      {tempModal && tempSpec && (
        <div className="fixed inset-0 z-50 bg-ink-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={submitTempModal}
            className="w-full max-w-md bg-[#FAF8F5] border border-[#E2DBD2] rounded-3xl p-6 shadow-soft space-y-4 animate-zoom-bag"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-ink-400">
                  COLD-CHAIN VALIDATION
                </div>
                <h3 className="text-lg font-medium text-ink-900">
                  {tempModal.mode === "dispatch" ? "Dispatch Temperature" : "Arrival Temperature"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTempModal(null)}
                aria-label="Close temperature modal"
                className="w-8 h-8 rounded-full bg-white border border-[#E2DBD2] flex items-center justify-center text-ink-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-white border border-[#E5DFD7] p-3 text-xs flex items-center justify-between">
              <span className="text-ink-600">Valid {tempSpec.clinicalName} range:</span>
              <span className="font-mono font-semibold text-crimson-700">{tempSpec.tempRangeLabel}</span>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-ink-500 mb-1.5">
                <Thermometer className="w-3.5 h-3.5" />
                Measured Temperature (°C)
              </label>
              <input
                type="number"
                step="0.1"
                value={tempInput}
                onChange={(e) => setTempInput(e.target.value)}
                className={`w-full bg-white border outline-none rounded-xl px-4 py-2.5 text-base font-mono ${
                  tempValid ? "border-[#E2DBD2] focus:border-crimson-600" : "border-crimson-600 text-crimson-700"
                }`}
                required
              />
              {!tempValid && (
                <p className="mt-1.5 text-xs text-crimson-700">
                  Out of safe cold-chain range ({tempSpec.tempRangeLabel}). Transfer blocked by guardrail.
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTempModal(null)}
                className="px-4 py-2 rounded-xl bg-white border border-[#E2DBD2] text-xs font-semibold text-ink-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !tempValid}
                className="px-5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {submitting
                  ? "Submitting..."
                  : tempModal.mode === "dispatch"
                  ? "Dispatch"
                  : "Confirm Receipt"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable NBTC Form A/B S3 Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-ink-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#FAF8F5] border border-[#E2DBD2] rounded-3xl p-6 shadow-soft space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-ink-400">
                  NBTC FORM A/B // IMMUTABLE S3 AUDIT RECEIPT
                </div>
                <h3 className="text-lg font-medium text-ink-900">
                  Transfer {receiptModal.transferId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                aria-label="Close receipt modal"
                className="w-8 h-8 rounded-full bg-white border border-[#E2DBD2] flex items-center justify-center text-ink-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white border border-[#E5DFD7] rounded-2xl p-4 space-y-2.5 text-xs">
              <div>
                <div className="text-[10px] font-mono uppercase text-ink-400">S3 Object Key</div>
                <div className="font-mono text-ink-900 break-all">{receiptModal.auditS3Key}</div>
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase text-ink-400">SHA-256 Integrity Hash</div>
                <div className="font-mono text-emerald-700 break-all">{receiptModal.integritySha256}</div>
              </div>
              <div className="text-[11px] text-ink-500">
                SigV4 presigned URL valid for {Math.round(receiptModal.expiresInSeconds / 60)} minutes.
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#E2DBD2] text-xs font-semibold text-ink-900"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Form A/B
              </button>
              <a
                href={receiptModal.presignedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-ink-900 hover:bg-crimson-600 text-white text-xs font-semibold"
              >
                Open S3 JSON
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
