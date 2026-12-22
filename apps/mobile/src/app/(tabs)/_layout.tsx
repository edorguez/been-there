import React from "react";
import { View } from "react-native";
import { Tabs } from "expo-router";
import { useTranslation } from "react-i18next";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { useUnistyles } from "react-native-unistyles";

import { GlassTabBar, type GlassTab } from "@/components/ui/glass-tab-bar";
import { useAppAuth } from "@/features/auth/AuthProvider";
import { triggerSelectionHaptic } from "@/lib/haptics";

function ExploreIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.9} />
      <Path
        d="M15.8 8.2L13.7 13.7L8.2 15.8L10.3 10.3L15.8 8.2Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ListsIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x={4}
        y={5}
        width={16}
        height={14}
        rx={3}
        stroke={color}
        strokeWidth={1.9}
      />
      <Path
        d="M8 10H16M8 14H13"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function SettingsIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={3.2} stroke={color} strokeWidth={1.9} />
      <Path
        d="M12 3.5V6M12 18V20.5M4.5 12H7M17 12H19.5M6.3 6.3L8.1 8.1M15.9 15.9L17.7 17.7M17.7 6.3L15.9 8.1M8.1 15.9L6.3 17.7"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
    </Svg>
  );
}

type AppTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

function AppGlassTabBar({ state, emitter, navigateToTab, insets }: AppTabBarProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();

  const activeRoute = state.routes[state.index]?.name ?? "index";

  const tabs: GlassTab[] = [
    {
      key: "index",
      label: t("tabs.explore"),
      icon: ({ color, size }) => <ExploreIcon color={color} size={size} />,
    },
    {
      key: "lists",
      label: t("tabs.lists"),
      icon: ({ color, size }) => <ListsIcon color={color} size={size} />,
    },
    {
      key: "settings",
      label: t("tabs.settings"),
      icon: ({ color, size }) => <SettingsIcon color={color} size={size} />,
    },
  ];

  const handleChange = (key: string) => {
    void triggerSelectionHaptic();
    const target = state.routes.find((route) => route.name === key);
    if (!target) {
      return;
    }
    const event = emitter.emit({
      type: "tabPress",
      target: target.key,
      canPreventDefault: true,
    });
    if (!event.defaultPrevented && key !== activeRoute) {
      navigateToTab(target.key);
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 16,
        right: 16,
        bottom: Math.max(insets.bottom, 12),
      }}
    >
      <GlassTabBar
        tabs={tabs}
        value={activeRoute}
        onChange={handleChange}
        accent={theme.colors.brand.primary}
        scheme={theme.mode}
        haptics={false}
      />
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useTranslation();
  const { isLoaded, isSignedIn } = useAppAuth();

  if (!isLoaded || !isSignedIn) {
    return null;
  }

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <AppGlassTabBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: t("tabs.explore") }} />
      <Tabs.Screen name="lists" options={{ title: t("tabs.lists") }} />
      <Tabs.Screen name="settings" options={{ title: t("tabs.settings") }} />
    </Tabs>
  );
}
