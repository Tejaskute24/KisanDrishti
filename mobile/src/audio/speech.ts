import * as Speech from "expo-speech";

export type AppLang = "mr" | "hi" | "en";

const LOCALE_MAP: Record<AppLang, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  en: "en-IN",
};

export function speakText(text: string, lang: AppLang): void {
  Speech.stop();
  Speech.speak(text, {
    language: LOCALE_MAP[lang],
    rate: 0.92,
  });
}

export function stopSpeaking(): void {
  Speech.stop();
}
