import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { useAppStore } from "@/shared/state/appStore";
import { DEFAULT_LANGUAGE } from "./language";
import en from "./locales/en";
import sw from "./locales/sw";

void i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      sw: { translation: sw },
    },
    lng: useAppStore.getState().language ?? DEFAULT_LANGUAGE,
    fallbackLng: "en",
    supportedLngs: ["en", "sw"],
    interpolation: {
      escapeValue: false,
    },
  })
  .then(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = i18n.language;
    }
  });

i18n.on("languageChanged", (language) => {
  if (typeof document !== "undefined") {
    document.documentElement.lang = language;
  }
});

// Keep i18next in sync with the persisted Zustand preference.
useAppStore.subscribe((state) => {
  if (state.language !== i18n.language) {
    void i18n.changeLanguage(state.language);
  }
});

export default i18n;
export type { Language } from "./language";
export { DEFAULT_LANGUAGE, LANGUAGES } from "./language";
