import React, { act } from "react";
import { createRoot } from "test-renderer";
import { Dialog } from "../dialog";
import i18n, { setAppLanguage } from "@/i18n";

// Unistyles reads Object.keys(style) on native. RN's Jest Pressable accepts
// null, so inspect the value before React Native flattens it.
jest.mock("react-native/Libraries/Components/Pressable/Pressable", () => ({
  __esModule: true,
  default: "TestPressable",
}));

it("renders stacked language actions with safe native styles in both locales", async () => {
  const root = createRoot();
  jest.useFakeTimers();
  const original = i18n.language;
  await setAppLanguage("en-US");
  try {
    for (const locale of ["es-419", "en-US"] as const) {
      const label = i18n.t(
        locale === "es-419" ? "settings.spanish" : "settings.english",
      );
      await act(async () => {
        root.render(
          <Dialog
            open
            haptics={false}
            actions={[
              {
                label: i18n.t("settings.english"),
                onPress: () => setAppLanguage("en-US"),
              },
              {
                label: i18n.t("settings.spanish"),
                onPress: () => setAppLanguage("es-419"),
              },
              { label: i18n.t("kit.cancel"), role: "cancel" },
            ]}
          />,
        );
      });
      const buttons = root.container.queryAll(
        (node) =>
          node.type === "TestPressable" &&
          node.props.accessibilityRole === "button",
      );
      expect(buttons).toHaveLength(3);
      for (const button of buttons) expect(button.props.style).not.toBeNull();
      const target = buttons.find(
        (button) => button.props.accessibilityLabel === label,
      );
      await act(async () => {
        await target?.props.onPress();
      });
      expect(i18n.language).toBe(locale);
    }
  } finally {
    await act(async () => root.unmount());
    jest.clearAllTimers();
    jest.useRealTimers();
    await i18n.changeLanguage(original);
  }
});
