import { useEffect, useState } from "react";
import { useAppStore } from "@/shared/state/appStore";
import { useRiderStore } from "@/features/riders/store/riderStore";
import { useFineStore } from "@/features/fines/store/fineStore";
import { Rider, Fine, Payment } from "@/types";

type RiderTemplate = Omit<
  Rider,
  "id" | "stageId" | "stageName" | "joinedAt"
>;

const RIDER_TEMPLATES: RiderTemplate[] = [
  {
    firstName: "John",
    lastName: "Kamau",
    phone: "+254712345678",
    nationalId: "12345678",
    status: "active",
    totalFines: 1500,
    paidFines: 1500,
    motorcycleReg: "KMD 123F",
    email: "john.kamau@email.com",
  },
  {
    firstName: "Peter",
    lastName: "Odhiambo",
    phone: "+254723456789",
    nationalId: "23456789",
    status: "active",
    totalFines: 500,
    paidFines: 0,
    motorcycleReg: "KMC 456G",
  },
  {
    firstName: "James",
    lastName: "Mwangi",
    phone: "+254734567890",
    nationalId: "34567890",
    status: "active",
    totalFines: 2000,
    paidFines: 2000,
    motorcycleReg: "KMD 789H",
  },
  {
    firstName: "David",
    lastName: "Omondi",
    phone: "+254745678901",
    nationalId: "45678901",
    status: "suspended",
    totalFines: 3000,
    paidFines: 1000,
    motorcycleReg: "KMB 321J",
  },
  {
    firstName: "Samuel",
    lastName: "Wanjala",
    phone: "+254756789012",
    nationalId: "56789012",
    status: "active",
    totalFines: 0,
    paidFines: 0,
    motorcycleReg: "KMF 234J",
  },
  {
    firstName: "Grace",
    lastName: "Achieng",
    phone: "+254767890123",
    nationalId: "67890123",
    status: "active",
    totalFines: 1000,
    paidFines: 0,
    motorcycleReg: "KME 567K",
  },
];

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
const daysAhead = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

export const useDatabase = () => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setupComplete = useAppStore((s) => s.setupComplete);
  const stages = useAppStore((s) => s.stages);

  useEffect(() => {
    if (!setupComplete || stages.length === 0) return;
    if (useRiderStore.getState().riders.length > 0) {
      setIsInitialized(true);
      return;
    }

    let cancelled = false;

    const seed = async () => {
      setIsLoading(true);
      await new Promise((resolve) => setTimeout(resolve, 300));
      if (cancelled) return;

      const riders: Rider[] = RIDER_TEMPLATES.map((template, index) => {
        const stage = stages[index % stages.length];
        return {
          ...template,
          id: `rider-${index + 1}`,
          stageId: stage.id,
          stageName: stage.name,
          joinedAt: daysAgo(20 * (index + 1)),
        };
      });

      const name = (i: number) =>
        `${riders[i].firstName} ${riders[i].lastName}`;

      const fines: Fine[] = [
        {
          id: "fine-1",
          riderId: riders[1].id,
          riderName: name(1),
          amount: 500,
          reason: "Missing reflector",
          issuedAt: daysAgo(3),
          dueDate: daysAhead(4),
          status: "pending",
          issuedBy: "Discipline officer",
        },
        {
          id: "fine-2",
          riderId: riders[0].id,
          riderName: name(0),
          amount: 1000,
          reason: "No helmet",
          issuedAt: daysAgo(12),
          dueDate: daysAgo(5),
          status: "paid",
          paidAt: daysAgo(10),
          issuedBy: "Stage chairman",
        },
        {
          id: "fine-3",
          riderId: riders[0].id,
          riderName: name(0),
          amount: 500,
          reason: "Expired insurance",
          issuedAt: daysAgo(30),
          dueDate: daysAgo(23),
          status: "paid",
          paidAt: daysAgo(25),
          issuedBy: "Secretary",
        },
        {
          id: "fine-4",
          riderId: riders[2].id,
          riderName: name(2),
          amount: 2000,
          reason: "Dangerous driving",
          issuedAt: daysAgo(9),
          dueDate: daysAgo(2),
          status: "paid",
          paidAt: daysAgo(6),
          issuedBy: "Discipline officer",
        },
        {
          id: "fine-5",
          riderId: riders[3].id,
          riderName: name(3),
          amount: 2000,
          reason: "No driving license",
          issuedAt: daysAgo(20),
          dueDate: daysAgo(13),
          status: "pending",
          issuedBy: "Stage chairman",
        },
        {
          id: "fine-6",
          riderId: riders[5].id,
          riderName: name(5),
          amount: 1000,
          reason: "No uniform",
          issuedAt: daysAgo(1),
          dueDate: daysAhead(6),
          status: "pending",
          issuedBy: "Secretary",
        },
      ];

      const payments: Payment[] = [
        {
          id: "pay-1",
          fineId: "fine-2",
          amount: 1000,
          paidAt: daysAgo(10),
          receivedBy: "Treasurer",
          paymentMethod: "mpesa",
          reference: "MPESA123456",
        },
        {
          id: "pay-2",
          fineId: "fine-3",
          amount: 500,
          paidAt: daysAgo(25),
          receivedBy: "Treasurer",
          paymentMethod: "cash",
        },
        {
          id: "pay-3",
          fineId: "fine-4",
          amount: 2000,
          paidAt: daysAgo(6),
          receivedBy: "Secretary",
          paymentMethod: "mpesa",
          reference: "MPESA789012",
        },
      ];

      useRiderStore.getState().setRiders(riders);
      const fineStore = useFineStore.getState();
      fineStore.setFines(fines);
      fineStore.setPayments(payments);

      setIsInitialized(true);
      setIsLoading(false);
    };

    seed().catch((err) => {
      console.error("Failed to load sample records:", err);
      setError("Sample records could not be loaded.");
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [setupComplete, stages]);

  return { isInitialized, isLoading, error };
};
