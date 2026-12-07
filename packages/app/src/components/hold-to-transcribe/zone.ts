export type HoldToTranscribeZone = "send" | "cancel" | "edit";

export interface HoldToTranscribeLayout {
  screenWidth: number;
  screenHeight: number;
  bottomInset: number;
}

/**
 * Height of the bottom "hold to send" dome region above the safe-area inset.
 * Sliding above this threshold enters the Cancel (left) or Edit (right) zones.
 */
export const HOLD_DOME_HEIGHT = 136;

/**
 * Narrow center deadband ratio around the horizontal midline so sliding
 * straight up doesn't flicker between Cancel and Edit.
 */
const CENTER_DEADBAND_HALF_RATIO = 0.03;

export function resolveHoldToTranscribeZone(
  point: { x: number; y: number },
  layout: HoldToTranscribeLayout,
  currentZone: HoldToTranscribeZone = "send",
): HoldToTranscribeZone {
  const { screenWidth, screenHeight, bottomInset } = layout;
  if (screenWidth <= 0 || screenHeight <= 0) {
    return "send";
  }

  const domeTopY = screenHeight - (HOLD_DOME_HEIGHT + bottomInset);
  if (point.y >= domeTopY) {
    return "send";
  }

  const leftThreshold = screenWidth * (0.5 - CENTER_DEADBAND_HALF_RATIO);
  const rightThreshold = screenWidth * (0.5 + CENTER_DEADBAND_HALF_RATIO);

  if (point.x < leftThreshold) {
    return "cancel";
  }
  if (point.x > rightThreshold) {
    return "edit";
  }
  return currentZone;
}

export function computeCanHoldInputToTranscribe(input: {
  showVoice: boolean;
  isDictationStartEnabled: boolean;
  isRealtimeVoiceForCurrentAgent: boolean;
  isDictating: boolean;
  isDictationProcessing: boolean;
  showOverlay: boolean;
  isFullscreen: boolean;
  readOnly: boolean;
  disabled: boolean;
  hasLiveText: boolean;
  isInputFocused: boolean;
}): boolean {
  return (
    input.showVoice &&
    input.isDictationStartEnabled &&
    !input.isRealtimeVoiceForCurrentAgent &&
    !input.isDictating &&
    !input.isDictationProcessing &&
    !input.showOverlay &&
    !input.isFullscreen &&
    !input.readOnly &&
    !input.disabled &&
    !input.hasLiveText &&
    !input.isInputFocused
  );
}

export function computeCanHoldMicToTranscribe(input: {
  showVoice: boolean;
  isDictationStartEnabled: boolean;
  isRealtimeVoiceForCurrentAgent: boolean;
  isDictating: boolean;
  isDictationProcessing: boolean;
  showOverlay: boolean;
  isFullscreen: boolean;
  disabled: boolean;
}): boolean {
  return (
    input.showVoice &&
    input.isDictationStartEnabled &&
    !input.isRealtimeVoiceForCurrentAgent &&
    !input.isDictating &&
    !input.isDictationProcessing &&
    !input.showOverlay &&
    !input.isFullscreen &&
    !input.disabled
  );
}
