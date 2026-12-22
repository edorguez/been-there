import { StyleSheet } from "react-native-unistyles";
export const styles = StyleSheet.create({
  avatar: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { flexShrink: 1, alignSelf: "stretch" },
  tile: { alignItems: "center", justifyContent: "center" },
  ringSvg: {
    position: "absolute",
    left: 0,
    top: 0,
    transform: [{ rotate: "-90deg" }],
  },
  badge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  grid: { gap: 12 },
  ring: { position: "absolute", left: 0, top: 0, borderWidth: 2.5 },
});
