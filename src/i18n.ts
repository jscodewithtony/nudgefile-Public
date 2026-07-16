import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import translationEN from "../locales/en/translation.json";
import translationFR from "../locales/fr/translation.json";
import translationDE from "../locales/de/translation.json";
import translationES from "../locales/es/translation.json";
import translationHI from "../locales/hi/translation.json";
import translationJA from "../locales/ja/translation.json";
import translationZH from "../locales/zh/translation.json";

const resources = {
  en: { translation: translationEN },
  fr: { translation: translationFR },
  de: { translation: translationDE },
  es: { translation: translationES },
  hi: { translation: translationHI },
  ja: { translation: translationJA },
  zh: { translation: translationZH }
};

// Check if language selection was already saved
const savedLang = localStorage.getItem("nudgefile_language");

// Detect OS language
const getSystemLanguage = (): string => {
  if (typeof navigator !== "undefined") {
    const lang = (navigator.language || navigator.languages?.[0] || "en").split("-")[0].toLowerCase();
    if (["en", "fr", "de", "es", "hi", "ja", "zh"].includes(lang)) {
      return lang;
    }
  }
  return "en";
};

const initialLang = savedLang || getSystemLanguage();

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: initialLang,
    fallbackLng: "en",
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;
