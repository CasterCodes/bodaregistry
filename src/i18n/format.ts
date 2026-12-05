import type { Language } from "./language";

const locale = (language: Language) => (language === "sw" ? "sw-KE" : "en-KE");

export function formatCurrencyKes(
  amount: number,
  language: Language = "en",
): string {
  return new Intl.NumberFormat(locale(language), {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(
  value: string | Date,
  language: Language = "en",
): string {
  return new Intl.DateTimeFormat(locale(language), {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}
