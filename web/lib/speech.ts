export type WebLang = "mr" | "hi" | "en";

const LOCALE_MAP: Record<WebLang, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  en: "en-IN",
};

export function speakBrowser(text: string, lang: WebLang): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = LOCALE_MAP[lang];
  utterance.rate = 0.92;
  window.speechSynthesis.speak(utterance);
}

export function stopBrowserSpeech(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
}

export function startBrowserListening(
  lang: WebLang,
  onResult: (transcript: string) => void,
  onError: (message: string) => void
): () => void {
  if (typeof window === "undefined") {
    onError("Speech recognition is only available in the browser");
    return () => {};
  }
  const win = window as unknown as {
    SpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((ev: { error: string }) => void) | null;
      start: () => void;
      stop: () => void;
    };
    webkitSpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((ev: { error: string }) => void) | null;
      start: () => void;
      stop: () => void;
    };
  };
  const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  if (!Ctor) {
    onError("Browser speech recognition is not supported; please type your query");
    return () => {};
  }
  const rec = new Ctor();
  rec.lang = LOCALE_MAP[lang];
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (ev) => {
    const text = ev.results?.[0]?.[0]?.transcript?.trim() ?? "";
    if (text) onResult(text);
    else onError("No speech detected");
  };
  rec.onerror = (ev) => onError(ev.error || "Speech recognition error");
  rec.start();
  return () => rec.stop();
}
