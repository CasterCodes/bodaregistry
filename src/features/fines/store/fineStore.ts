import { create } from "zustand";
import { Fine, Payment } from "@/types";
import { generateId } from "@/shared/lib/utils";
import { useRiderStore } from "@/features/riders/store/riderStore";

interface FineState {
  fines: Fine[];
  payments: Payment[];
  isLoading: boolean;
  error: string | null;

  // Actions
  setFines: (fines: Fine[]) => void;
  setPayments: (payments: Payment[]) => void;
  issueFine: (fine: Omit<Fine, "id" | "issuedAt" | "status">) => Promise<Fine>;
  updateFine: (id: string, updates: Partial<Fine>) => Promise<void>;
  deleteFine: (id: string) => Promise<void>;
  recordPayment: (payment: Omit<Payment, "id" | "paidAt">) => Promise<Payment>;

  // Selectors
  getFinesByRider: (riderId: string) => Fine[];
  getFinesByStage: (stageId: string) => Fine[];
  getPendingFines: () => Fine[];
  getOverdueFines: () => Fine[];
  getFineById: (id: string) => Fine | undefined;
  getPaymentsByFine: (fineId: string) => Payment[];
  getTotalCollected: (stageId?: string) => number;
  getTotalPending: (stageId?: string) => number;

  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useFineStore = create<FineState>((set, get) => ({
  fines: [],
  payments: [],
  isLoading: false,
  error: null,

  setFines: (fines) => set({ fines }),
  setPayments: (payments) => set({ payments }),

  issueFine: async (fineData) => {
    set({ isLoading: true, error: null });

    try {
      await new Promise((resolve) => setTimeout(resolve, 500));

      const newFine: Fine = {
        ...fineData,
        id: generateId(),
        issuedAt: new Date().toISOString(),
        status: "pending",
      };

      set((state) => ({
        fines: [...state.fines, newFine],
        isLoading: false,
      }));

      // Update rider's total fines
      const { updateRider, getRiderById } = useRiderStore.getState();
      const rider = getRiderById(fineData.riderId);
      if (rider) {
        await updateRider(rider.id, {
          totalFines: rider.totalFines + fineData.amount,
        });
      }

      return newFine;
    } catch (error) {
      set({ error: "Failed to issue fine", isLoading: false });
      throw error;
    }
  },

  updateFine: async (id, updates) => {
    set({ isLoading: true, error: null });

    try {
      await new Promise((resolve) => setTimeout(resolve, 300));

      const oldFine = get().fines.find((f) => f.id === id);

      set((state) => ({
        fines: state.fines.map((f) => (f.id === id ? { ...f, ...updates } : f)),
        isLoading: false,
      }));

      // Update rider's paid fines if status changed to paid
      if (updates.status === "paid" && oldFine && oldFine.status !== "paid") {
        const { updateRider, getRiderById } = useRiderStore.getState();
        const rider = getRiderById(oldFine.riderId);
        if (rider) {
          await updateRider(rider.id, {
            paidFines: rider.paidFines + oldFine.amount,
          });
        }
      }
    } catch (error) {
      set({ error: "Failed to update fine", isLoading: false });
      throw error;
    }
  },

  deleteFine: async (id) => {
    set({ isLoading: true, error: null });

    try {
      await new Promise((resolve) => setTimeout(resolve, 300));

      set((state) => ({
        fines: state.fines.filter((f) => f.id !== id),
        payments: state.payments.filter((p) => p.fineId !== id),
        isLoading: false,
      }));
    } catch (error) {
      set({ error: "Failed to delete fine", isLoading: false });
      throw error;
    }
  },

  recordPayment: async (paymentData) => {
    set({ isLoading: true, error: null });

    try {
      await new Promise((resolve) => setTimeout(resolve, 500));

      const newPayment: Payment = {
        ...paymentData,
        id: generateId(),
        paidAt: new Date().toISOString(),
      };

      set((state) => ({
        payments: [...state.payments, newPayment],
      }));

      // Update fine status to paid
      await get().updateFine(paymentData.fineId, {
        status: "paid",
        paidAt: newPayment.paidAt,
      });

      set({ isLoading: false });
      return newPayment;
    } catch (error) {
      set({ error: "Failed to record payment", isLoading: false });
      throw error;
    }
  },

  getFinesByRider: (riderId) => {
    return get().fines.filter((f) => f.riderId === riderId);
  },

  getFinesByStage: (stageId) => {
    const { getRidersByStage } = useRiderStore.getState();
    const stageRiderIds = getRidersByStage(stageId).map((r) => r.id);
    return get().fines.filter((f) => stageRiderIds.includes(f.riderId));
  },

  getPendingFines: () => {
    return get().fines.filter((f) => f.status === "pending");
  },

  getOverdueFines: () => {
    const now = new Date();
    return get().fines.filter(
      (f) => f.status === "pending" && new Date(f.dueDate) < now,
    );
  },

  getFineById: (id) => {
    return get().fines.find((f) => f.id === id);
  },

  getPaymentsByFine: (fineId) => {
    return get().payments.filter((p) => p.fineId === fineId);
  },

  getTotalCollected: (stageId) => {
    let fines = get().fines.filter((f) => f.status === "paid");
    if (stageId) {
      fines = get()
        .getFinesByStage(stageId)
        .filter((f) => f.status === "paid");
    }
    return fines.reduce((sum, f) => sum + f.amount, 0);
  },

  getTotalPending: (stageId) => {
    let fines = get().fines.filter((f) => f.status === "pending");
    if (stageId) {
      fines = get()
        .getFinesByStage(stageId)
        .filter((f) => f.status === "pending");
    }
    return fines.reduce((sum, f) => sum + f.amount, 0);
  },

  setLoading: (loading) => set({ isLoading: loading }),
  setError: (error) => set({ error }),
}));
