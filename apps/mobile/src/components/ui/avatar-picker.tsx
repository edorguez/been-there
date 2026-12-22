import * as Haptics from "expo-haptics";
import React, { memo, useCallback, useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  FlatList,
  Pressable,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import {
  AVATARS,
  getAvatar,
  type AvatarDefinition,
} from "@/lib/avatars/catalog";
import { cnProps, motion, useKit } from "@/lib/kit";
import { styles } from "./avatar-picker.styles";
export type AvatarShape = "circle" | "rounded" | "square";

const EASE = Easing.bezier(0.32, 0.72, 0, 1);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
/** Tiles past this index skip the entrance stagger (they mount while scrolling, not on a tab switch). */
const STAGGER_MAX = 24;

export interface AvatarProps {
  /** A built-in avatar id such as "pixel-01". Unknown ids render a neutral placeholder. */
  id: string | null | undefined;
  /** Width and height in points (default 48). */
  size?: number | undefined;
  shape?: AvatarShape | undefined;
  /** Tile colour behind the character (default: the avatar's own pastel). Pass "transparent" for none. */
  backgroundColor?: string | undefined;
  /** Screen-reader label (default: the avatar's name). */
  accessibilityLabel?: string | undefined;
  /** Bring it to life: blinks every few seconds and laughs when `id` changes (off with Reduce Motion). */
  animated?: boolean | undefined;
  style?: StyleProp<ViewStyle>;
  /** Tailwind classes on the root (NativeWind / Uniwind). */
  className?: string | undefined;
}

function cornerFor(
  shape: AvatarShape,
  size: number,
  scale: (n: number) => number,
) {
  if (shape === "circle") return size / 2;
  if (shape === "square") return 0;
  return Math.min(size / 2, scale(Math.round(size * 0.28)));
}

/**
 * One of the 18 pixel avatars (18 characters × 1 style), drawn in code (react-native-svg), by its stable id.
 * Save the id, render it anywhere: `<Avatar id="pixel-01" size={64} />`.
 */
export const Avatar = memo(function Avatar({
  id,
  size = 48,
  shape = "circle",
  backgroundColor,
  accessibilityLabel,
  animated = false,
  style,
  className,
}: AvatarProps) {
  const { colors, radius } = useKit();
  const def = id ? getAvatar(id) : undefined;
  const Art = def?.component;
  const { blink, cheer } = useAlive(animated, id);
  return (
    <View
      {...cnProps(className)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? def?.name}
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: cornerFor(shape, size, radius.scale),
          backgroundColor: backgroundColor ?? def?.background ?? colors.muted,
        },
        style,
      ]}
    >
      {Art ? (
        <Art size={size} eyesClosed={blink} cheer={cheer} />
      ) : (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle
            cx={50}
            cy={40}
            r={17}
            fill={colors.mutedForeground}
            opacity={0.45}
          />
          <Path
            d="M16 100 C18 76 34 66 50 66 C66 66 82 76 84 100 Z"
            fill={colors.mutedForeground}
            opacity={0.45}
          />
        </Svg>
      )}
    </View>
  );
});

/** Idle life for one avatar: a blink every 2.5–5.5 s, and a laugh for a moment after `id` changes. */
function useAlive(on: boolean, id: string | null | undefined) {
  const reduce = useReduceMotion();
  const active = on && !reduce;
  const [blink, setBlink] = useState(false);
  const [cheer, setCheer] = useState(false);
  useEffect(() => {
    if (!active) return;
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      t = setTimeout(
        () => {
          setBlink(true);
          t = setTimeout(() => {
            setBlink(false);
            next();
          }, 130);
        },
        2500 + Math.random() * 3000,
      );
    };
    next();
    return () => {
      clearTimeout(t);
      setBlink(false);
    };
  }, [active]);
  const [seen, setSeen] = useState(id);
  if (seen !== id) {
    setSeen(id);
    if (active && id) setCheer(true);
  }
  useEffect(() => {
    if (!cheer) return;
    const t = setTimeout(() => setCheer(false), 900);
    return () => clearTimeout(t);
  }, [cheer, id]);
  return { blink: active && blink, cheer: active && cheer };
}

export function AvatarPicker({
  selectedAvatar,
  onSelect,
  label,
}: {
  selectedAvatar: string;
  onSelect: (id: string) => void;
  label: string;
}) {
  const { colors } = useKit();
  const [width, setWidth] = useState(0);
  const cols = width < 260 ? 3 : 4;
  const cell = Math.floor((width - 12 * (cols - 1)) / cols);
  const choose = useCallback(
    (a: AvatarDefinition) => {
      void Haptics.selectionAsync().catch(() => {});
      onSelect(a.id);
    },
    [onSelect],
  );
  return (
    <FlatList
      key={cols}
      numColumns={cols}
      data={cell > 0 ? AVATARS : []}
      keyExtractor={(a) => a.id}
      extraData={selectedAvatar}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={styles.scroll}
      contentContainerStyle={styles.grid}
      columnWrapperStyle={styles.grid}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      renderItem={({ item, index }) => (
        <Tile
          avatar={item}
          index={index}
          cell={cell}
          face={cell - 8}
          shape="circle"
          background={undefined}
          selected={selectedAvatar === item.id}
          accent={colors.primary}
          onChoose={choose}
        />
      )}
    />
  );
}

interface TileProps {
  avatar: AvatarDefinition;
  /** Position in the list: drives the entrance stagger. */
  index: number;
  cell: number;
  face: number;
  shape: AvatarShape;
  background: string | undefined;
  selected: boolean;
  accent: string;
  onChoose: (a: AvatarDefinition) => void;
}

const Tile = memo(function Tile({
  avatar,
  index,
  cell,
  face,
  shape,
  background,
  selected,
  accent,
  onChoose,
}: TileProps) {
  const { colors, radius } = useKit();
  const reduce = useReduceMotion();
  const [press] = useState(() => new Animated.Value(1));
  // Badge + fallback ring (native driver) and the drawn circle ring (JS driver: an SVG prop) are separate values.
  const [on] = useState(() => new Animated.Value(selected ? 1 : 0));
  const [draw] = useState(() => new Animated.Value(selected ? 1 : 0));
  const [enter] = useState(
    () => new Animated.Value(index < STAGGER_MAX ? 0 : 1),
  );
  useEffect(() => {
    if (reduce || index >= STAGGER_MAX) {
      enter.setValue(1);
      return;
    }

    enter.setValue(0);
    const anim = Animated.timing(enter, {
      toValue: 1,
      duration: 260,
      delay: index * 22,
      easing: EASE,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [reduce, index, enter]);
  useEffect(() => {
    if (reduce) {
      on.setValue(selected ? 1 : 0);
      draw.setValue(selected ? 1 : 0);
      return;
    }
    if (selected) {
      // On select (and when the selected tile mounts, e.g. on a tab switch) the ring is drawn around the face like a pen stroke, then the check badge pops in.
      draw.setValue(0);
      on.setValue(0);
      Animated.parallel([
        Animated.timing(draw, {
          toValue: 1,
          duration: 340,
          easing: EASE,
          useNativeDriver: false,
        }),
        Animated.sequence([
          Animated.delay(180),
          Animated.spring(on, {
            toValue: 1,
            ...motion.snappy,
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(draw, {
          toValue: 0,
          duration: 160,
          easing: EASE,
          useNativeDriver: false,
        }),
        Animated.spring(on, {
          toValue: 0,
          ...motion.snappy,
          useNativeDriver: true,
        }),
      ]).start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, reduce]);
  const pressTo = (v: number) => {
    if (!reduce)
      Animated.spring(press, {
        toValue: v,
        ...motion.bouncy,
        useNativeDriver: true,
      }).start();
  };
  const ring = face + 8;
  const badge = Math.max(16, Math.round(face * 0.3));
  const r = (ring - 2.5) / 2;
  const length = 2 * Math.PI * r;
  return (
    <Pressable
      onPress={() => onChoose(avatar)}
      onPressIn={() => pressTo(0.92)}
      onPressOut={() => pressTo(1)}
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={avatar.name}
      hitSlop={face < 44 ? (44 - face) / 2 : 0}
      style={[styles.tile, { width: cell, height: ring }]}
    >
      <Animated.View
        style={{
          opacity: enter,
          transform: [
            { scale: press },
            {
              scale: enter.interpolate({
                inputRange: [0, 1],
                outputRange: [0.86, 1],
              }),
            },
            {
              translateY: enter.interpolate({
                inputRange: [0, 1],
                outputRange: [8, 0],
              }),
            },
          ],
        }}
      >
        {shape === "circle" ? (
          // Starts at 12 o'clock and runs clockwise.
          <View
            pointerEvents="none"
            style={[styles.ringSvg, { width: ring, height: ring }]}
          >
            <Svg width={ring} height={ring}>
              <AnimatedCircle
                cx={ring / 2}
                cy={ring / 2}
                r={r}
                fill="none"
                stroke={accent}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeDasharray={`${length} ${length}`}
                strokeDashoffset={draw.interpolate({
                  inputRange: [0, 1],
                  outputRange: [length, 0],
                })}
              />
            </Svg>
          </View>
        ) : (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.ring,
              {
                width: ring,
                height: ring,
                borderColor: accent,
                borderRadius: cornerFor(shape, ring, radius.scale),
                opacity: on,
                transform: [
                  {
                    scale: on.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.9, 1],
                    }),
                  },
                ],
              },
            ]}
          />
        )}
        <View style={{ margin: 4 }}>
          <Avatar
            id={avatar.id}
            size={face}
            shape={shape}
            backgroundColor={background}
          />
        </View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.badge,
            {
              width: badge,
              height: badge,
              borderRadius: badge / 2,
              backgroundColor: accent,
              borderColor: colors.background,
              opacity: on,
              transform: [{ scale: on }],
            },
          ]}
        >
          <Svg width={badge * 0.6} height={badge * 0.6} viewBox="0 0 24 24">
            <Path
              d="M5 12.5 L10 17.5 L19 7"
              fill="none"
              stroke={colors.primaryForeground}
              strokeWidth={3.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
});

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setReduce(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduce,
    );
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}
