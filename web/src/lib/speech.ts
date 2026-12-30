export type WebLang = "mr" | "hi" | "en";

const LOCALE_MAP: Record<WebLang, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  en: "en-IN",
};

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const win = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(win.SpeechRecognition ?? win.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported(): boolean {
  if (typeof window === "undefined") return false;
  return "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

export function speakBrowser(
  text: string,
  lang: WebLang,
  callbacks?: { onStart?: () => void; onEnd?: () => void; onError?: () => void }
): void {
  if (!isSpeechSynthesisSupported()) {
    callbacks?.onError?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LOCALE_MAP[lang];
    utterance.rate = 0.92;
    utterance.onstart = () => callbacks?.onStart?.();
    utterance.onend = () => callbacks?.onEnd?.();
    utterance.onerror = () => callbacks?.onError?.();
    window.speechSynthesis.speak(utterance);
  } catch {
    callbacks?.onError?.();
  }
}

export function stopBrowserSpeech(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

interface SpeechRecInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<{ isFinal?: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function startBrowserListening(
  lang: WebLang,
  onResult: (transcript: string, isFinal: boolean) => void,
  onError: (code: string) => void,
  onEnd?: () => void
): () => void {
  if (typeof window === "undefined") {
    onError("unsupported");
    return () => {};
  }
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecInstance;
    webkitSpeechRecognition?: new () => SpeechRecInstance;
  };
  const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  if (!Ctor) {
    onError("unsupported");
    return () => {};
  }
  const rec = new Ctor();
  rec.lang = LOCALE_MAP[lang];
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  rec.continuous = false;
  let emitted = false;
  rec.onresult = (ev) => {
    const last = ev.results?.[ev.results.length - 1];
    const text = last?.[0]?.transcript?.trim() ?? "";
    const isFinal = Boolean(last?.isFinal);
    if (text) {
      if (isFinal) emitted = true;
      onResult(text, isFinal);
    }
  };
  rec.onerror = (ev) => {
    onError(ev.error || "speech_error");
  };
  rec.onend = () => {
    if (!emitted) {
      // let caller handle silence gracefully
    }
    onEnd?.();
  };
  try {
    rec.start();
  } catch {
    onError("start_failed");
    return () => {};
  }
  return () => {
    try {
      rec.stop();
    } catch {
      // ignore
    }
  };
}

