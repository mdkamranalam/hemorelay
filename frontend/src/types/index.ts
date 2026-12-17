export type BloodGroup = "O-" | "O+" | "A-" | "A+" | "B-" | "B+" | "AB-" | "AB+";
export type ComponentCode =
  | "RDP"
  | "SDP"
  | "PRBC_CPDA1"
  | "PRBC_SAGM"
  | "FFP_FROZEN"
  | "FFP_THAWED";

export interface MatchCandidate {
  unitId: string;
  bankId: string;
  bankName: string;
  component: ComponentCode;
  bloodGroup: BloodGroup;
  hoursRemaining: number;
  estimatedTransitMins: number;
  distanceKm: number;
  matchType: string;
  warning: string | null;
  score: number;
  scoreBreakdown: {
    expiry: number;
    transit: number;
    compat: number;
  };
  version: number;
}

export interface TransferOrder {
  transferId: string;
  supplierBankId: string;
  supplierBankName?: string;
  recipientBankId: string;
  unitIds: string[];
  component: ComponentCode;
  bloodGroup: BloodGroup;
  status: "RESERVED" | "IN_TRANSIT" | "RECEIVED" | "CANCELLED";
  reason?: string;
  dispatchTempC?: string;
  arrivalTempC?: string;
  leaseExpiresAt?: number;
  auditS3Key?: string;
  integritySha256?: string;
  createdAt: number;
}
