import { StyleSheet } from "react-native-unistyles";
import { GLASS_TAB_BAR_HEIGHT } from "@/components/ui/glass-tab-bar";
export const styles = StyleSheet.create((t, rt) => ({
  content: {
    paddingTop: rt.insets.top + t.spacing.md,
    paddingHorizontal: t.spacing.md,
    paddingBottom: rt.insets.bottom + GLASS_TAB_BAR_HEIGHT + t.spacing.xxl,
    gap: t.spacing.md,
  },
  title: { ...t.typography.display, color: t.colors.text.primary },
  group: { paddingHorizontal: t.spacing.md },
  picker: { height: Math.min(360, rt.screen.height * 0.44) },
}));
