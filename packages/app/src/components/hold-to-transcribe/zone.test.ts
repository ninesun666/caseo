import { describe, expect, it } from "vitest";
import {
  HOLD_DOME_HEIGHT,
  computeCanHoldInputToTranscribe,
  computeCanHoldMicToTranscribe,
  resolveHoldToTranscribeZone,
} from "./zone";

const PHONE_LAYOUT = {
  screenWidth: 400,
  screenHeight: 860,
  bottomInset: 34,
};

describe("resolveHoldToTranscribeZone", () => {
  it("stays in send zone while inside the bottom dome area", () => {
    const domeTopY = PHONE_LAYOUT.screenHeight - (HOLD_DOME_HEIGHT + PHONE_LAYOUT.bottomInset);
    expect(resolveHoldToTranscribeZone({ x: 80, y: domeTopY }, PHONE_LAYOUT)).toBe("send");
    expect(
      resolveHoldToTranscribeZone({ x: 350, y: PHONE_LAYOUT.screenHeight - 20 }, PHONE_LAYOUT),
    ).toBe("send");
  });

  it("switches to cancel when sliding above the dome on the left half", () => {
    expect(resolveHoldToTranscribeZone({ x: 100, y: 600 }, PHONE_LAYOUT, "send")).toBe("cancel");
  });

  it("switches to edit when sliding above the dome on the right half", () => {
    expect(resolveHoldToTranscribeZone({ x: 300, y: 600 }, PHONE_LAYOUT, "send")).toBe("edit");
  });

  it("preserves the current zone in the narrow horizontal deadband", () => {
    expect(resolveHoldToTranscribeZone({ x: 200, y: 600 }, PHONE_LAYOUT, "cancel")).toBe("cancel");
    expect(resolveHoldToTranscribeZone({ x: 200, y: 600 }, PHONE_LAYOUT, "edit")).toBe("edit");
    expect(resolveHoldToTranscribeZone({ x: 200, y: 600 }, PHONE_LAYOUT, "send")).toBe("send");
  });

  it("returns send for invalid screen dimensions", () => {
    expect(
      resolveHoldToTranscribeZone(
        { x: 10, y: 10 },
        { screenWidth: 0, screenHeight: 0, bottomInset: 0 },
      ),
    ).toBe("send");
  });
});

describe("computeCanHoldInputToTranscribe", () => {
  const base = {
    showVoice: true,
    isDictationStartEnabled: true,
    isRealtimeVoiceForCurrentAgent: false,
    isDictating: false,
    isDictationProcessing: false,
    showOverlay: false,
    isFullscreen: false,
    readOnly: false,
    disabled: false,
    hasLiveText: false,
    isInputFocused: false,
  };

  it("is true when dictation is ready and input is empty and unfocused", () => {
    expect(computeCanHoldInputToTranscribe(base)).toBe(true);
  });

  it("is false when input has text or is focused", () => {
    expect(computeCanHoldInputToTranscribe({ ...base, hasLiveText: true })).toBe(false);
    expect(computeCanHoldInputToTranscribe({ ...base, isInputFocused: true })).toBe(false);
  });

  it("is false when dictation is disabled or unavailable", () => {
    expect(computeCanHoldInputToTranscribe({ ...base, showVoice: false })).toBe(false);
    expect(computeCanHoldInputToTranscribe({ ...base, isDictationStartEnabled: false })).toBe(
      false,
    );
    expect(computeCanHoldInputToTranscribe({ ...base, isRealtimeVoiceForCurrentAgent: true })).toBe(
      false,
    );
    expect(computeCanHoldInputToTranscribe({ ...base, readOnly: true })).toBe(false);
    expect(computeCanHoldInputToTranscribe({ ...base, disabled: true })).toBe(false);
    expect(computeCanHoldInputToTranscribe({ ...base, isFullscreen: true })).toBe(false);
  });
});

describe("computeCanHoldMicToTranscribe", () => {
  const base = {
    showVoice: true,
    isDictationStartEnabled: true,
    isRealtimeVoiceForCurrentAgent: false,
    isDictating: false,
    isDictationProcessing: false,
    showOverlay: false,
    isFullscreen: false,
    disabled: false,
  };

  it("is true when dictation is ready even if the input has text or is focused", () => {
    expect(computeCanHoldMicToTranscribe(base)).toBe(true);
  });

  it("is false while already dictating or in realtime voice", () => {
    expect(computeCanHoldMicToTranscribe({ ...base, isDictating: true })).toBe(false);
    expect(computeCanHoldMicToTranscribe({ ...base, isRealtimeVoiceForCurrentAgent: true })).toBe(
      false,
    );
  });
});
