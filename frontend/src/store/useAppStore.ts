import { create } from "zustand";

interface AppState {
  token: string;
  bankId: string;
  bankName: string;
  setSession: (token: string, bankId: string, bankName: string) => void;
  logout: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  token: "",
  bankId: "",
  bankName: "",
  setSession: (token, bankId, bankName) => set({ token, bankId, bankName }),
  logout: () => set({ token: "", bankId: "", bankName: "" }),
}));
