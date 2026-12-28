export type SessionState =
  | "idle"
  | "listening"
  | "transcribing"
  | "resolving"
  | "checking"
  | "answered"
  | "needs_human"
  | "error";

export type SessionEvent =
  | { type: "BUTTON_PRESS" }
  | { type: "SPEECH_END" }
  | { type: "SILENCE_8S" }
  | { type: "TEXT_READY" }
  | { type: "LOW_CONFIDENCE" }
  | { type: "NEEDS_ANSWER" }
  | { type: "CONFIRMED" }
  | { type: "NO_MATCH"; afterPhoto?: boolean }
  | { type: "CONFIRM_NO" }
  | { type: "TYPED_SUBMIT" }
  | { type: "PHOTO_SUBMIT" }
  | { type: "REQUEST_FAILED" }
  | { type: "ROW_FOUND" }
  | { type: "NO_VERIFIED_ROW" }
  | { type: "TIMEOUT"; hasExactCachedVerdict?: boolean }
  | { type: "DONE" }
  | { type: "BACK" };

export interface SessionContext {
  state: SessionState;
  lowConfidenceCount: number;
  confirmRejectCount: number;
  promptPacketPhoto: boolean;
  mayBeOutdated: boolean;
}

export const initialSession: SessionContext = {
  state: "idle",
  lowConfidenceCount: 0,
  confirmRejectCount: 0,
  promptPacketPhoto: false,
  mayBeOutdated: false,
};

const BUSY_STATES: ReadonlySet<SessionState> = new Set([
  "listening",
  "transcribing",
  "resolving",
  "checking",
]);

export function sessionReducer(ctx: SessionContext, event: SessionEvent): SessionContext {
  if (event.type === "REQUEST_FAILED" && BUSY_STATES.has(ctx.state)) {
    return { ...ctx, state: "error" };
  }

  switch (ctx.state) {
    case "idle":
      if (event.type === "BUTTON_PRESS") {
        return { ...initialSession, state: "listening" };
      }
      if (event.type === "TYPED_SUBMIT" || event.type === "PHOTO_SUBMIT") {
        return { ...initialSession, state: "resolving" };
      }
      return ctx;

    case "listening":
      if (event.type === "SPEECH_END") {
        return { ...ctx, state: "transcribing" };
      }
      if (event.type === "SILENCE_8S") {
        return { ...initialSession, state: "idle" };
      }
      return ctx;

    case "transcribing":
      if (event.type === "TEXT_READY") {
        return { ...ctx, state: "resolving", lowConfidenceCount: 0 };
      }
      if (event.type === "LOW_CONFIDENCE") {
        const nextCount = ctx.lowConfidenceCount + 1;
        return nextCount >= 2
          ? { ...ctx, state: "error", lowConfidenceCount: nextCount }
          : { ...ctx, state: "listening", lowConfidenceCount: nextCount };
      }
      if (event.type === "TIMEOUT") {
        return { ...ctx, state: "error" };
      }
      return ctx;

    case "resolving":
      if (event.type === "NEEDS_ANSWER") {
        return { ...ctx, state: "resolving" };
      }
      if (event.type === "CONFIRMED") {
        return { ...ctx, state: "checking", promptPacketPhoto: false };
      }
      if (event.type === "NO_MATCH") {
        if (event.afterPhoto || ctx.promptPacketPhoto) {
          return { ...ctx, state: "needs_human" };
        }
        return { ...ctx, state: "resolving", promptPacketPhoto: true };
      }
      if (event.type === "CONFIRM_NO") {
        const nextReject = ctx.confirmRejectCount + 1;
        return {
          ...ctx,
          state: "resolving",
          confirmRejectCount: nextReject,
          promptPacketPhoto: nextReject >= 2,
        };
      }
      if (event.type === "TIMEOUT") {
        return { ...ctx, state: "error" };
      }
      return ctx;

    case "checking":
      if (event.type === "ROW_FOUND") {
        return { ...ctx, state: "answered", mayBeOutdated: false };
      }
      if (event.type === "NO_VERIFIED_ROW") {
        return { ...ctx, state: "needs_human" };
      }
      if (event.type === "TIMEOUT") {
        return event.hasExactCachedVerdict
          ? { ...ctx, state: "answered", mayBeOutdated: true }
          : { ...ctx, state: "error" };
      }
      return ctx;

    case "needs_human":
      if (event.type === "PHOTO_SUBMIT") {
        return { ...ctx, state: "resolving", promptPacketPhoto: true };
      }
      if (event.type === "DONE" || event.type === "BACK") {
        return { ...initialSession };
      }
      return ctx;

    case "error":
      if (event.type === "TYPED_SUBMIT") {
        return { ...initialSession, state: "resolving" };
      }
      if (event.type === "DONE" || event.type === "BACK") {
        return { ...initialSession };
      }
      return ctx;

    case "answered":
      if (event.type === "DONE" || event.type === "BACK") {
        return { ...initialSession };
      }
      return ctx;
  }
}
