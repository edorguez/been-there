import React, { type ReactNode } from "react";
import { View } from "react-native";
import { styles } from "./Screen.styles";
export function Screen({ children }: { children: ReactNode }) {
  return <View style={styles.root}>{children}</View>;
}
