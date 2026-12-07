import { useMemo } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { Portal } from "@gorhom/portal";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { StyleSheet, withUnistyles } from "react-native-unistyles";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { useFloatingPanelPortalHostName } from "@/components/ui/floating-panel-portal";
import { VolumeMeter } from "@/components/volume-meter";
import { inlineUnistylesStyle } from "@/styles/unistyles-inline-style";
import type { Theme } from "@/styles/theme";
import { HOLD_DOME_HEIGHT, type HoldToTranscribeZone } from "./zone";

const ThemedVolumeMeter = withUnistyles(VolumeMeter, (theme) => ({
  color: theme.colors.accentForeground,
}));

const ThemedSpinner = withUnistyles(LoadingSpinner, (theme) => ({
  color: theme.colors.accentForeground,
}));

export interface HoldToTranscribeOverlayProps {
  visible: boolean;
  zone: HoldToTranscribeZone;
  transcript: string;
  volume: number;
  isProcessing: boolean;
}

function resolveHoldStatusHint(
  zone: HoldToTranscribeZone,
  isProcessing: boolean,
  t: TFunction,
): string {
  if (isProcessing) return t("message.dictation.holdToTranscribe.transcribing");
  if (zone === "cancel") return t("message.dictation.holdToTranscribe.releaseToCancel");
  if (zone === "edit") return t("message.dictation.holdToTranscribe.releaseToEdit");
  return t("message.dictation.holdToTranscribe.releaseToSend");
}

function HoldBubbleContent({
  transcript,
  volume,
  isProcessing,
  isCancel,
}: {
  transcript: string;
  volume: number;
  isProcessing: boolean;
  isCancel: boolean;
}) {
  if (transcript.length > 0) {
    return (
      <View style={styles.transcriptRow}>
        <Text
          style={isCancel ? styles.transcriptTextCancel : styles.transcriptText}
          numberOfLines={6}
        >
          {transcript}
        </Text>
        {isProcessing ? <ThemedSpinner size="small" /> : null}
      </View>
    );
  }
  if (isProcessing) {
    return <ThemedSpinner size="small" />;
  }
  return (
    <ThemedVolumeMeter
      volume={volume}
      isMuted={false}
      isSpeaking={false}
      orientation="horizontal"
    />
  );
}

function HoldActionPills({
  isCancel,
  isEdit,
  actionsRowStyle,
}: {
  isCancel: boolean;
  isEdit: boolean;
  actionsRowStyle: ReturnType<typeof inlineUnistylesStyle>;
}) {
  const { t } = useTranslation();
  return (
    <View style={[styles.actionsRow, actionsRowStyle]}>
      <View
        style={[
          styles.actionPill,
          styles.cancelPillAngle,
          isCancel ? styles.cancelPillActive : styles.pillInactive,
        ]}
      >
        <Text style={[styles.actionPillLabel, isCancel && styles.actionPillLabelCancel]}>
          {t("message.dictation.holdToTranscribe.cancel")}
        </Text>
      </View>

      <View
        style={[
          styles.actionPill,
          styles.editPillAngle,
          isEdit ? styles.editPillActive : styles.pillInactive,
        ]}
      >
        <Text style={[styles.actionPillLabel, isEdit && styles.actionPillLabelEdit]}>
          {t("message.dictation.holdToTranscribe.edit")}
        </Text>
      </View>
    </View>
  );
}

export function HoldToTranscribeOverlay({
  visible,
  zone,
  transcript,
  volume,
  isProcessing,
}: HoldToTranscribeOverlayProps) {
  const hostName = useFloatingPanelPortalHostName();
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const domeHeight = HOLD_DOME_HEIGHT + insets.bottom;
  const domeDiameter = Math.max(screenWidth * 2.4, 720);

  const domeContainerDynamicStyle = useMemo(
    () => inlineUnistylesStyle({ height: domeHeight }),
    [domeHeight],
  );
  const domeCircleDynamicStyle = useMemo(
    () =>
      inlineUnistylesStyle({
        width: domeDiameter,
        height: domeDiameter,
        borderRadius: domeDiameter / 2,
      }),
    [domeDiameter],
  );
  const actionsRowDynamicStyle = useMemo(
    () => inlineUnistylesStyle({ bottom: domeHeight + 18 }),
    [domeHeight],
  );
  const centerStageDynamicStyle = useMemo(
    () => inlineUnistylesStyle({ paddingBottom: domeHeight + 76 }),
    [domeHeight],
  );

  if (!visible) {
    return null;
  }

  const trimmedTranscript = transcript.trim();
  const isCancel = zone === "cancel" && !isProcessing;
  const isEdit = zone === "edit" && !isProcessing;
  const isSend = zone === "send" && !isProcessing;
  const statusHint = resolveHoldStatusHint(zone, isProcessing, t);

  return (
    <Portal hostName={hostName}>
      <View
        style={styles.backdrop}
        pointerEvents={isProcessing ? "auto" : "none"}
        testID="hold-to-transcribe-overlay"
      >
        <View style={[styles.centerStage, centerStageDynamicStyle]}>
          <View style={[styles.bubble, isCancel ? styles.bubbleCancel : styles.bubbleActive]}>
            <HoldBubbleContent
              transcript={trimmedTranscript}
              volume={volume}
              isProcessing={isProcessing}
              isCancel={isCancel}
            />
          </View>

          <Text style={[styles.statusHint, isCancel && styles.statusHintCancel]}>{statusHint}</Text>
        </View>

        {!isProcessing ? (
          <HoldActionPills
            isCancel={isCancel}
            isEdit={isEdit}
            actionsRowStyle={actionsRowDynamicStyle}
          />
        ) : null}

        <View style={[styles.domeContainer, domeContainerDynamicStyle]}>
          <View
            style={[
              styles.domeCircle,
              domeCircleDynamicStyle,
              isSend ? styles.domeCircleActive : styles.domeCircleInactive,
            ]}
          />
        </View>
      </View>
    </Portal>
  );
}

const styles = StyleSheet.create((theme: Theme) => ({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0, 0, 0, 0.78)",
    zIndex: 9999,
  },
  centerStage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing[6],
  },
  bubble: {
    minWidth: 180,
    maxWidth: "86%",
    minHeight: 88,
    borderRadius: 24,
    paddingHorizontal: theme.spacing[7],
    paddingVertical: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  bubbleActive: {
    backgroundColor: theme.colors.accent,
  },
  bubbleCancel: {
    backgroundColor: theme.colors.destructive,
  },
  transcriptRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing[3],
  },
  transcriptText: {
    fontSize: 22,
    lineHeight: 30,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.accentForeground,
    textAlign: "center",
  },
  transcriptTextCancel: {
    fontSize: 22,
    lineHeight: 30,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.destructiveForeground,
    textAlign: "center",
  },
  statusHint: {
    marginTop: theme.spacing[4],
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.medium,
    color: "rgba(255, 255, 255, 0.72)",
    textAlign: "center",
  },
  statusHintCancel: {
    color: "#fca5a5",
  },
  actionsRow: {
    position: "absolute",
    left: theme.spacing[4],
    right: theme.spacing[4],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing[4],
  },
  actionPill: {
    flex: 1,
    height: 60,
    borderRadius: theme.borderRadius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  pillInactive: {
    backgroundColor: "rgba(255, 255, 255, 0.14)",
  },
  cancelPillAngle: {
    transform: [{ rotate: "-9deg" }],
  },
  cancelPillActive: {
    backgroundColor: theme.colors.destructive,
    transform: [{ rotate: "-9deg" }, { scale: 1.05 }],
  },
  editPillAngle: {
    transform: [{ rotate: "9deg" }],
  },
  editPillActive: {
    backgroundColor: theme.colors.accent,
    transform: [{ rotate: "9deg" }, { scale: 1.05 }],
  },
  actionPillLabel: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.medium,
    color: "rgba(255, 255, 255, 0.9)",
  },
  actionPillLabelCancel: {
    color: theme.colors.destructiveForeground,
    fontWeight: theme.fontWeight.semibold,
  },
  actionPillLabelEdit: {
    color: theme.colors.accentForeground,
    fontWeight: theme.fontWeight.semibold,
  },
  domeContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
    alignItems: "center",
  },
  domeCircle: {
    position: "absolute",
    top: 0,
  },
  domeCircleActive: {
    backgroundColor: "rgba(255, 255, 255, 0.24)",
  },
  domeCircleInactive: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
}));
