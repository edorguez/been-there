import React from "react";
import { View } from "react-native";
import Svg, { Path, Circle, Rect, G, Image, Defs, ClipPath } from "react-native-svg";
import Animated, {
  FadeInUp,
  FadeInRight,
  ZoomIn,
  useReducedMotion,
} from "react-native-reanimated";
import { useUnistyles } from "react-native-unistyles";
import { styles } from "./CityScene.styles";
import { ACTIVE_BRAND_PRESET } from "@/theme/brandPalette";

function Cafe() {
  const { primary: deep, pinBorder: white, cyan } = ACTIVE_BRAND_PRESET.light;
  return (
    <G>
      <Rect
        x={37}
        y={141}
        width={102}
        height={78}
        fill={white}
        stroke={deep}
        strokeWidth={3}
      />
      <Path fill={deep} d="M47 164h32v55H47z M86 164h44v37H86z" />
      <Path fill={cyan} d="M50 168h26v30H50z M90 168h36v29H90z" />
      <Path stroke={white} strokeWidth={3} d="M108 168v29M93 181h31" />
      {Array.from({ length: 9 }, (_, i) => (
        <Path
          key={i}
          fill={i % 2 ? white : deep}
          d={`M${38 + i * 11} 128h11l${i - 3} 22a6.5 6.5 0 0 1-13 0Z`}
        />
      ))}
      <Rect x={40} y={122} width={96} height={7} rx={3} fill={deep} />
    </G>
  );
}
export function CityScene({ step }: { step: number }) {
  const { theme } = useUnistyles();
  const reduce = useReducedMotion();
  const {
    primary: deep,
    accent,
    pinBorder: white,
    cyan,
    primarySoft: ice,
  } = ACTIVE_BRAND_PRESET.light;
  const night = step === 2;
  const entrance = [FadeInUp, FadeInRight, ZoomIn][step];
  return (
    <View
      style={styles.scene}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width="100%" height="100%" viewBox="0 0 340 290">
        <Circle cx={170} cy={145} r={131} fill={night ? deep : ice} />
        <Circle cx={236} cy={65} r={29} fill={night ? white : accent} />
        {night && <Circle cx={224} cy={55} r={24} fill={deep} />}
        <Path
          fill={cyan}
          d="M13 163L67 93l17 5 40-57 14 14 20-12 50 58 33-16 86 78Z"
        />
        <Path
          fill={deep}
          opacity={0.6}
          d="M16 163l108-122-30 74 64-72-13 45 47 27 50-30 85 78Z"
        />
        {Array.from({ length: 15 }, (_, i) => (
          <G key={i} x={47 + 16 * i} y={103 + ((i * 17) % 34)}>
            <Rect width={15} height={65} fill={i % 2 ? ice : white} />
            <Path
              stroke={cyan}
              strokeWidth={3}
              d="M3 6h9M3 13h9M3 20h9M3 27h9"
            />
          </G>
        ))}
        <Path d="M9 116L251 18M69 92v14" stroke={deep} strokeWidth={2} />
        <Rect x={57} y={104} width={25} height={17} rx={5} fill={accent} />
        <Path stroke={white} strokeWidth={5} d="M61 110h17" />
        <Path
          fill={ice}
          stroke={white}
          strokeLinejoin="round"
          strokeWidth={7}
          d="M46 161l79-20 91 23 80-20 36 93-108 38-114-26-102 21Z"
        />
        <Path fill={cyan} opacity={0.2} d="M125 142l91 22 8 111-114-26Z" />
        <Path
          stroke={white}
          strokeWidth={7}
          fill="none"
          d="M25 219l95-26 102 25 94-26M57 260l32-103M166 151l8 111M266 152l19 101"
        />
        <Path
          stroke={cyan}
          strokeWidth={9}
          fill="none"
          d="M93 253Q159 206 203 229T307 175"
        />
        <Cafe />
      </Svg>
      <Animated.View
        style={styles.layer}
        entering={
          reduce ? undefined : entrance.delay(150).springify().damping(13)
        }
      >
        <Svg width="100%" height="100%" viewBox="0 0 340 290">
          {step === 0 ? (
            <G>
              <Circle cx={224} cy={222} r={10} fill={deep} opacity={0.24} />
              <Path
                fill={accent}
                stroke={white}
                strokeWidth={4}
                d="M224 222Q182 167 182 148a42 42 0 1 1 84 0Q266 167 224 222"
              />
              <Circle cx={224} cy={148} r={16} fill={white} />
            </G>
          ) : step === 1 ? (
            <G rotation={9} origin="226,150">
              <Rect
                x={161}
                y={73}
                width={134}
                height={161}
                rx={16}
                fill={white}
                stroke={deep}
                strokeWidth={3}
              />
              <Defs>
                <ClipPath id="cafePhoto">
                  <Rect x={173} y={86} width={110} height={95} rx={8} />
                </ClipPath>
              </Defs>
              <Image
                href={require("../../../assets/onboarding-cafe.jpg")}
                x={173}
                y={86}
                width={110}
                height={95}
                preserveAspectRatio="xMidYMid slice"
                clipPath="url(#cafePhoto)"
              />
              <Path
                d="M178 200h57m-57 13h35"
                stroke={deep}
                strokeWidth={6}
                strokeLinecap="round"
              />
              <Path d="M252 189h23v34l-12-8-11 8Z" fill={accent} />
            </G>
          ) : (
            <G>
              <Circle
                cx={225}
                cy={159}
                r={72}
                fill={white}
                stroke={deep}
                strokeWidth={4}
              />
              {[deep, cyan, accent, deep, cyan, accent].map((fill, i) => (
                <Path
                  key={i}
                  rotation={60 * i}
                  origin="225,159"
                  d="M225 159v-64a64 64 0 0 1 55.43 32Z"
                  fill={fill}
                />
              ))}
              <Circle cx={225} cy={159} r={14} fill={white} />
              <Path
                d="M207 79h36l-18 35Z"
                fill={accent}
                stroke={white}
                strokeWidth={4}
              />
            </G>
          )}
        </Svg>
      </Animated.View>
      <Animated.View
        style={styles.layer}
        entering={reduce ? undefined : ZoomIn.delay(400).springify()}
      >
        <Svg width="100%" height="100%" viewBox="0 0 340 290">
          {[
            [40, 59],
            [286, 53],
            [309, 110],
            [176, 25],
          ].map(([x, y], i) => (
            <Path
              key={i}
              x={x}
              y={y}
              fill={i % 2 ? accent : theme.colors.brand.primary}
              d="M0-12Q1-1 10 0Q1 1 0 12Q-1 1-10 0Q-1-1 0-12"
            />
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
}
