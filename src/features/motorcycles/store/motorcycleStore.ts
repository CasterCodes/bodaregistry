import { create } from "zustand";
import { generateId } from "@/shared/lib/utils";
import type { Motorcycle } from "@/types";

interface MotorcycleState {
  motorcycles: Motorcycle[];
  isLoading: boolean;
  error: string | null;

  addMotorcycle: (
    motorcycle: Omit<Motorcycle, "id" | "registeredAt" | "status"> & {
      status?: Motorcycle["status"];
    },
  ) => Promise<Motorcycle>;
  setMotorcycles: (motorcycles: Motorcycle[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useMotorcycleStore = create<MotorcycleState>((set) => ({
  motorcycles: [],
  isLoading: false,
  error: null,

  addMotorcycle: async (motorcycleData) => {
    set({ isLoading: true, error: null });

    try {
      await new Promise((resolve) => setTimeout(resolve, 400));

      const motorcycle: Motorcycle = {
        ...motorcycleData,
        id: generateId(),
        status: motorcycleData.status ?? "active",
        registeredAt: new Date().toISOString(),
      };

      set((state) => ({
        motorcycles: [motorcycle, ...state.motorcycles],
        isLoading: false,
      }));

      return motorcycle;
    } catch (error) {
      set({ error: "Failed to register motorcycle", isLoading: false });
      throw error;
    }
  },

  setMotorcycles: (motorcycles) => set({ motorcycles }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
}));
