import type { BloodGroup, ComponentCode, MatchCandidate } from "../types";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export class ApiConflictError extends Error {
  conflictedUnitIds: string[];
  fallbackCandidates: MatchCandidate[];
  constructor(message: string, conflictedUnitIds: string[], fallbackCandidates: MatchCandidate[]) {
    super(message);
    this.conflictedUnitIds = conflictedUnitIds;
    this.fallbackCandidates = fallbackCandidates;
  }
}

async function request<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (res.status === 409 && data.error === "UNIT_ALREADY_CLAIMED") {
    throw new ApiConflictError(
      data.message || "Unit already claimed",
      data.conflictedUnitIds || [],
      data.fallbackCandidates || [],
    );
  }
  if (!res.ok) {
    throw new Error(data.detail || data.message || `HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  getMyBank: (token: string) =>
    request<{
      bank: Record<string, unknown>;
      kpis: { availableCount: number; critical12hCount: number; reservedCount: number; rescuedCount: number };
    }>("/banks/me", token),
  getMyInventory: (token: string) => request<{ units: Record<string, unknown>[] }>("/inventory/my-bank", token),
  registerUnit: (token: string, body: Record<string, unknown>) =>
    request("/inventory/units", token, { method: "POST", body: JSON.stringify(body) }),
  searchMatch: (
    token: string,
    body: {
      component: ComponentCode;
      bloodGroup: BloodGroup;
      unitsNeeded: number;
      maxTransitMinutes: number;
      includeCompatible: boolean;
    },
  ) =>
    request<{ evaluatedCount: number; rejectedUnsafeExpiry: number; candidates: MatchCandidate[] }>(
      "/match/search",
      token,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    ),
  claimUnits: (token: string, units: { unitId: string; version: number }[], reason: string) =>
    request("/transfers/claim", token, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ units, reason }),
    }),
  getMyTransfers: (token: string) =>
    request<{ incoming: Record<string, unknown>[]; outgoing: Record<string, unknown>[] }>(
      "/transfers/my-bank",
      token,
    ),
  dispatchTransfer: (token: string, transferId: string, dispatchTempC: number) =>
    request(`/transfers/${transferId}/dispatch`, token, {
      method: "POST",
      body: JSON.stringify({ dispatchTempC }),
    }),
  receiveTransfer: (token: string, transferId: string, arrivalTempC: number) =>
    request(`/transfers/${transferId}/receive`, token, {
      method: "POST",
      body: JSON.stringify({ arrivalTempC }),
    }),
  cancelTransfer: (token: string, transferId: string) =>
    request<{ transferId: string; status: string }>(`/transfers/${transferId}/cancel`, token, {
      method: "POST",
    }),
  getReceiptUrl: (token: string, transferId: string) =>
    request<{
      transferId: string;
      auditS3Key: string;
      integritySha256: string;
      presignedUrl: string;
      expiresInSeconds: number;
    }>(`/transfers/${transferId}/receipt`, token),
  triggerWatchdog: (token: string) => request("/demo/trigger-watchdog", token, { method: "POST" }),
};
