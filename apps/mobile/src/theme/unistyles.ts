import { StyleSheet } from "react-native-unistyles";
import { defaultThemes } from "./tokens";

type AppThemes = typeof defaultThemes;

declare module "react-native-unistyles" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface UnistylesThemes extends AppThemes {}
}

StyleSheet.configure({
  themes: defaultThemes,
  settings: {
    adaptiveThemes: true,
  },
});
