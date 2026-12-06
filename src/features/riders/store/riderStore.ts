import { create } from "zustand";
import { Rider } from "@/types";
import { generateId } from "@/shared/lib/utils";

interface RiderState {
  riders: Rider[];
  isLoading: boolean;
  error: string | null;

  // Actions
  setRiders: (riders: Rider[]) => void;
  addRider: (
    rider: Omit<Rider, "id" | "joinedAt" | "totalFines" | "paidFines">,
  ) => Promise<Rider>;
  updateRider: (id: string, updates: Partial<Rider>) => Promise<void>;
  deleteRider: (id: string) => Promise<void>;
  moveRider: (
    riderId: string,
    newStageId: string,
    newStageName: string,
  ) => Promise<void>;

  // Selectors
  getRidersByStage: (stageId: string) => Rider[];
  getRiderById: (id: string) => Rider | undefined;
  getActiveRiders: () => Rider[];
  getSuspendedRiders: () => Rider[];

  // Loading states
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useRiderStore = create<RiderState>((set, get) => ({
  riders: [],
  isLoading: false,
  error: null,

  setRiders: (riders) => set({ riders }),

  addRider: async (riderData) => {
    set({ isLoading: true, error: null });

    try {
      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 500));

      const newRider: Rider = {
        ...riderData,
        id: generateId(),
        joinedAt: new Date().toISOString(),
        totalFines: 0,
        paidFines: 0,
      };

      set((state) => ({
        riders: [...state.riders, newRider],
        isLoading: false,
      }));

      return newRider;
    } catch (error) {
      set({ error: "Failed to add rider", isLoading: false });
      throw error;
    }
  },

  updateRider: async (id, updates) => {
    set({ isLoading: true, error: null });

    try {
      await new Promise((resolve) => setTimeout(resolve, 300));

      set((state) => ({
        riders: state.riders.map((r) =>
          r.id === id ? { ...r, ...updates } : r,
        ),
        isLoading: false,
      }));
    } catch (error) {
      set({ error: "Failed to update rider", isLoading: false });
      throw error;
    }
  },

  deleteRider: async (id) => {
    set({ isLoading: true, error: null });

    try {
      await new Promise((resolve) => setTimeout(resolve, 300));

      set((state) => ({
        riders: state.riders.filter((r) => r.id !== id),
        isLoading: false,
      }));
    } catch (error) {
      set({ error: "Failed to delete rider", isLoading: false });
      throw error;
    }
  },

  moveRider: async (riderId, newStageId, newStageName) => {
    set({ isLoading: true, error: null });

    try {
      await new Promise((resolve) => setTimeout(resolve, 300));

      set((state) => ({
        riders: state.riders.map((r) =>
          r.id === riderId
            ? { ...r, stageId: newStageId, stageName: newStageName }
            : r,
        ),
        isLoading: false,
      }));
    } catch (error) {
      set({ error: "Failed to move rider", isLoading: false });
      throw error;
    }
  },

  getRidersByStage: (stageId) => {
    return get().riders.filter((r) => r.stageId === stageId);
  },

  getRiderById: (id) => {
    return get().riders.find((r) => r.id === id);
  },

  getActiveRiders: () => {
    return get().riders.filter((r) => r.status === "active");
  },

  getSuspendedRiders: () => {
    return get().riders.filter((r) => r.status === "suspended");
  },

  setLoading: (loading) => set({ isLoading: loading }),
  setError: (error) => set({ error }),
}));
