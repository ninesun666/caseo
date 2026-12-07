import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useWindowDimensions } from "react-native";
import { Gesture } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { isNative } from "@/constants/platform";
import type { DictationStatus } from "@/hooks/use-dictation";
import {
  computeCanHoldInputToTranscribe,
  computeCanHoldMicToTranscribe,
  resolveHoldToTranscribeZone,
  type HoldToTranscribeZone,
} from "./zone";

const INPUT_LONG_PRESS_MS = 300;
const MIC_LONG_PRESS_MS = 250;

type HoldSource = "input" | "mic" | null;

export interface UseHoldToTranscribeOptions {
  showVoice: boolean;
  isDictationStartEnabled: boolean;
  isRealtimeVoiceForCurrentAgent: boolean;
  hasDictationOverlayState: boolean;
  showRealtimeOverlay: boolean;
  isFullscreen: boolean;
  isCompact: boolean;
  readOnly: boolean;
  disabled: boolean;
  hasLiveText: boolean;
  isInputFocused: boolean;
  isDictating: boolean;
  isDictationActive: () => boolean;
  isDictationProcessing: boolean;
  dictationStatus: DictationStatus;
  startDictation: () => Promise<void>;
  cancelDictation: () => Promise<void>;
  acceptDictation: () => Promise<void>;
  acceptAndSendDictation: () => Promise<void>;
  blurInput: () => void;
  focusInput: () => void;
  placeholder: string | undefined;
  fallbackPlaceholder: string;
  holdPlaceholder: string;
}

export function useHoldToTranscribe({
  showVoice,
  isDictationStartEnabled,
  isRealtimeVoiceForCurrentAgent,
  hasDictationOverlayState,
  showRealtimeOverlay,
  isFullscreen,
  isCompact,
  readOnly,
  disabled,
  hasLiveText,
  isInputFocused,
  isDictating,
  isDictationActive,
  isDictationProcessing,
  dictationStatus,
  startDictation,
  cancelDictation,
  acceptDictation,
  acceptAndSendDictation,
  blurInput,
  focusInput,
  placeholder,
  fallbackPlaceholder,
  holdPlaceholder,
}: UseHoldToTranscribeOptions) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [isHoldActive, setIsHoldActive] = useState(false);
  const [holdZone, setHoldZone] = useState<HoldToTranscribeZone>("send");
  const [activeSource, setActiveSource] = useState<HoldSource>(null);

  const holdZoneRef = useRef<HoldToTranscribeZone>("send");
  const gestureDownRef = useRef(false);
  const startingRef = useRef(false);
  const pendingReleaseRef = useRef<HoldToTranscribeZone | null>(null);
  const focusAfterEditRef = useRef(false);

  const layoutRef = useRef({
    screenWidth,
    screenHeight,
    bottomInset: insets.bottom,
  });
  layoutRef.current = {
    screenWidth,
    screenHeight,
    bottomInset: insets.bottom,
  };

  const showAnyOverlay = hasDictationOverlayState || showRealtimeOverlay;
  const canHoldInput = computeCanHoldInputToTranscribe({
    showVoice,
    isDictationStartEnabled,
    isRealtimeVoiceForCurrentAgent,
    isDictating,
    isDictationProcessing,
    showOverlay: showAnyOverlay,
    isFullscreen,
    readOnly,
    disabled,
    hasLiveText,
    isInputFocused,
  });
  const canHoldMic = computeCanHoldMicToTranscribe({
    showVoice,
    isDictationStartEnabled,
    isRealtimeVoiceForCurrentAgent,
    isDictating,
    isDictationProcessing,
    showOverlay: showAnyOverlay,
    isFullscreen,
    disabled,
  });

  const commitReleaseAction = useCallback(
    (zone: HoldToTranscribeZone) => {
      if (zone === "cancel") {
        focusAfterEditRef.current = false;
        setIsHoldActive(false);
        void cancelDictation();
        return;
      }
      if (zone === "edit") {
        focusAfterEditRef.current = true;
        void acceptDictation();
        return;
      }
      focusAfterEditRef.current = false;
      void acceptAndSendDictation();
    },
    [acceptAndSendDictation, acceptDictation, cancelDictation],
  );

  const startHoldDictation = useCallback(async () => {
    await startDictation();
    startingRef.current = false;
    const pendingZone = pendingReleaseRef.current;
    pendingReleaseRef.current = null;

    if (!isDictationActive()) {
      gestureDownRef.current = false;
      setIsHoldActive(false);
      setActiveSource(null);
      return;
    }

    if (!gestureDownRef.current) {
      commitReleaseAction(pendingZone ?? "cancel");
    }
  }, [commitReleaseAction, isDictationActive, startDictation]);

  const handleGestureStart = useCallback(
    (source: Exclude<HoldSource, null>) => {
      if (gestureDownRef.current || startingRef.current) {
        return;
      }
      gestureDownRef.current = true;
      startingRef.current = true;
      pendingReleaseRef.current = null;
      focusAfterEditRef.current = false;
      holdZoneRef.current = "send";
      setHoldZone("send");
      setActiveSource(source);
      setIsHoldActive(true);
      blurInput();

      if (isNative) {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }

      void startHoldDictation();
    },
    [blurInput, startHoldDictation],
  );

  const handleGestureUpdate = useCallback((absoluteX: number, absoluteY: number) => {
    if (!gestureDownRef.current) {
      return;
    }
    const nextZone = resolveHoldToTranscribeZone(
      { x: absoluteX, y: absoluteY },
      layoutRef.current,
      holdZoneRef.current,
    );
    if (nextZone === holdZoneRef.current) {
      return;
    }
    holdZoneRef.current = nextZone;
    setHoldZone(nextZone);
    if (isNative) {
      void Haptics.selectionAsync();
    }
  }, []);

  const handleGestureFinish = useCallback(
    (cancelled: boolean) => {
      if (!gestureDownRef.current) {
        return;
      }
      gestureDownRef.current = false;
      setActiveSource(null);

      const finalZone: HoldToTranscribeZone = cancelled ? "cancel" : holdZoneRef.current;
      if (startingRef.current) {
        pendingReleaseRef.current = finalZone;
        if (finalZone === "cancel") {
          setIsHoldActive(false);
        }
        return;
      }

      commitReleaseAction(finalZone);
    },
    [commitReleaseAction],
  );

  // Close the hold overlay once dictation finishes processing or fails.
  useEffect(() => {
    if (!isHoldActive) {
      return;
    }
    if (dictationStatus === "failed") {
      gestureDownRef.current = false;
      startingRef.current = false;
      pendingReleaseRef.current = null;
      focusAfterEditRef.current = false;
      setActiveSource(null);
      setIsHoldActive(false);
      return;
    }
    if (!gestureDownRef.current && !startingRef.current && !isDictating && !isDictationProcessing) {
      setIsHoldActive(false);
      if (focusAfterEditRef.current) {
        focusAfterEditRef.current = false;
        focusInput();
      }
    }
  }, [dictationStatus, focusInput, isDictating, isDictationProcessing, isHoldActive]);

  // Keep the active gesture enabled until release so dictation state changes don't cancel it mid-hold.
  const inputGestureEnabled = canHoldInput || activeSource === "input";
  const micGestureEnabled = canHoldMic || activeSource === "mic";

  const inputHoldGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(inputGestureEnabled)
        .activateAfterLongPress(INPUT_LONG_PRESS_MS)
        .runOnJS(true)
        .onStart(() => {
          handleGestureStart("input");
        })
        .onUpdate((event) => {
          handleGestureUpdate(event.absoluteX, event.absoluteY);
        })
        .onEnd((_event, success) => {
          handleGestureFinish(!success);
        })
        .onFinalize(() => {
          if (gestureDownRef.current) {
            handleGestureFinish(true);
          }
        }),
    [handleGestureFinish, handleGestureStart, handleGestureUpdate, inputGestureEnabled],
  );

  const micHoldGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(micGestureEnabled)
        .activateAfterLongPress(MIC_LONG_PRESS_MS)
        .runOnJS(true)
        .onStart(() => {
          handleGestureStart("mic");
        })
        .onUpdate((event) => {
          handleGestureUpdate(event.absoluteX, event.absoluteY);
        })
        .onEnd((_event, success) => {
          handleGestureFinish(!success);
        })
        .onFinalize(() => {
          if (gestureDownRef.current) {
            handleGestureFinish(true);
          }
        }),
    [handleGestureFinish, handleGestureStart, handleGestureUpdate, micGestureEnabled],
  );

  const showDictationOverlay = !isHoldActive && hasDictationOverlayState;
  const resolvedPlaceholder =
    isCompact && canHoldInput && !isInputFocused
      ? holdPlaceholder
      : (placeholder ?? fallbackPlaceholder);

  return {
    isHoldActive,
    holdZone,
    inputHoldGesture,
    micHoldGesture,
    showDictationOverlay,
    resolvedPlaceholder,
  };
}
