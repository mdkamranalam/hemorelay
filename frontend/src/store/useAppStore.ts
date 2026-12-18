import { create } from "zustand";
import type { BloodGroup, ComponentCode } from "../types";

interface AppState {
  token: string;
  bankId: string;
  bankName: string;
  selectedComponent: ComponentCode;
  selectedBloodGroup: BloodGroup;
  setSession: (token: string, bankId: string, bankName: string) => void;
  setSelectedComponent: (component: ComponentCode) => void;
  setSelectedBloodGroup: (bloodGroup: BloodGroup) => void;
  logout: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  token: "",
  bankId: "",
  bankName: "",
  selectedComponent: "RDP",
  selectedBloodGroup: "B+",
  setSession: (token, bankId, bankName) => set({ token, bankId, bankName }),
  setSelectedComponent: (selectedComponent) => set({ selectedComponent }),
  setSelectedBloodGroup: (selectedBloodGroup) => set({ selectedBloodGroup }),
  logout: () => set({ token: "", bankId: "", bankName: "" }),
}));
