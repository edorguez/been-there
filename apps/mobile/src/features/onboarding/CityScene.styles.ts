import { StyleSheet } from "react-native-unistyles";
export const styles = StyleSheet.create((t, rt) => ({
  scene: { height: Math.min(360, rt.screen.height * 0.39), width: "100%" },
  layer: { position: "absolute", inset: 0 },
}));
