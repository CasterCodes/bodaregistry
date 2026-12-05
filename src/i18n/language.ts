export const LANGUAGES = [
  {
    value: "en",
    short: "EN",
    labelKey: "common.english",
    htmlLang: "en",
  },
  {
    value: "sw",
    short: "SW",
    labelKey: "common.kiswahili",
    htmlLang: "sw",
  },
] as const;

export type Language = (typeof LANGUAGES)[number]["value"];

export const DEFAULT_LANGUAGE: Language = "en";
