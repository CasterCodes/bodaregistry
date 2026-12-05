import { WelfareCase } from "@/types";

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

export const SAMPLE_WELFARE_CASES: WelfareCase[] = [
  {
    id: "welfare-1",
    riderId: "rider-2",
    riderName: "Peter Odhiambo",
    incident: "Hospital bill after a road accident",
    amountCollected: 12500,
    contributors: 18,
    status: "open",
    openedAt: daysAgo(4),
  },
  {
    id: "welfare-2",
    riderId: "rider-6",
    riderName: "Grace Achieng",
    incident: "Bereavement support for the family",
    amountCollected: 20000,
    contributors: 25,
    status: "open",
    openedAt: daysAgo(12),
  },
  {
    id: "welfare-3",
    riderId: "rider-1",
    riderName: "John Kamau",
    incident: "Medical assistance",
    amountCollected: 8000,
    contributors: 12,
    status: "closed",
    openedAt: daysAgo(40),
  },
];
