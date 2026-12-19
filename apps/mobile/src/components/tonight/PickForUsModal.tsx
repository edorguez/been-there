import React, { useCallback, useEffect, useRef, useState } from "react";
import { Modal, Text, View } from "react-native";
import type { Place } from "@been-there/api-client";
import { useTranslation } from "react-i18next";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useUnistyles } from "react-native-unistyles";

import { GlassSurface } from "@/components/GlassSurface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buildRouletteSequence } from "@/features/tonight/roulette";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import { styles } from "./PickForUsModal.styles";

export interface PickForUsModalProps {
  visible: boolean;
  candidates: Place[];
  onClose: () => void;
  onSelectWinner: (place: Place) => void;
}

/**
 * Animated "Pick for Us" roulette card reveal with calibrated haptic ticks.
 */
export function PickForUsModal({
  visible,
  candidates,
  onClose,
  onSelectWinner,
}: PickForUsModalProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const [displayed, setDisplayed] = useState<Place | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardScale = useSharedValue(1);

  const animatedSpotlightStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const spin = useCallback(() => {
    clearTimer();
    if (candidates.length === 0) {
      setDisplayed(null);
      setIsSpinning(false);
      return;
    }
    const seq = buildRouletteSequence(candidates, 8);
    setIsSpinning(true);

    let step = 0;
    const runStep = () => {
      const current = seq[step];
      if (current) {
        setDisplayed(current);
      }
      if (step < seq.length - 1) {
        void triggerSelectionHaptic();
        cardScale.set(withSpring(0.95, { damping: 20, stiffness: 320 }));
        step += 1;
        timerRef.current = setTimeout(runStep, 85 + step * 25);
      } else {
        setIsSpinning(false);
        void triggerImpactHaptic();
        cardScale.set(withSpring(1.04, { damping: 14, stiffness: 260 }));
        timerRef.current = setTimeout(() => {
          cardScale.set(withSpring(1, { damping: 18, stiffness: 220 }));
        }, 220);
      }
    };
    runStep();
  }, [candidates, clearTimer, cardScale]);

  useEffect(() => {
    if (visible) {
      const tId = setTimeout(spin, 0);
      return () => {
        clearTimeout(tId);
        clearTimer();
      };
    }
    clearTimer();
    return undefined;
  }, [visible, spin, clearTimer]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <GlassSurface style={styles.card}>
          <Badge variant="soft" tone="accent">
            {isSpinning ? t("tonight.spinning") : t("tonight.winnerBadge")}
          </Badge>
          <Text style={styles.title}>{t("tonight.rouletteTitle")}</Text>

          {displayed ? (
            <Animated.View style={[styles.spotlight, animatedSpotlightStyle]}>
              <Text style={styles.spotName}>{displayed.name}</Text>
              <Text style={styles.spotMeta}>
                {[displayed.neighborhood, displayed.city]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </Animated.View>
          ) : (
            <Text style={styles.spotMeta}>{t("tonight.emptyCandidates")}</Text>
          )}

          <View style={styles.actions}>
            {displayed && !isSpinning && (
              <Button
                variant="gradient"
                color={theme.colors.brand.gradientStart}
                gradientTo={theme.colors.brand.gradientEnd}
                pill
                block
                onPress={() => onSelectWinner(displayed)}
              >
                {t("tonight.viewWinner")}
              </Button>
            )}
            <Button
              variant="outline"
              pill
              block
              disabled={candidates.length === 0 || isSpinning}
              color={theme.colors.brand.primary}
              onPress={spin}
            >
              {t("tonight.spinAgain")}
            </Button>
            <Button variant="ghost" size="sm" onPress={onClose}>
              {t("kit.close")}
            </Button>
          </View>
        </GlassSurface>
      </View>
    </Modal>
  );
}
