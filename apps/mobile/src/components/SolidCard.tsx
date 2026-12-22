import React from "react";
import { useUnistyles } from "react-native-unistyles";
import { Card, type CardProps } from "@/components/ui/card";

export function SolidCard(props: CardProps) {
  const { theme } = useUnistyles();
  return <Card padding={theme.spacing.md} gap={theme.spacing.sm} {...props} />;
}
