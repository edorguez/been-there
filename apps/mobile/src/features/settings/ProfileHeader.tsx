import React from "react";
import { Pressable, Text } from "react-native";
import { useTranslation } from "react-i18next";
import { Avatar } from "@/components/ui/avatar-picker";
import { styles } from "./ProfileHeader.styles";

export function ProfileHeader({
  id,
  name,
  onEdit,
}: {
  id: string;
  name: string;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name + ", " + t("settings.change")}
      style={styles.profile}
      onPress={onEdit}
    >
      <Avatar id={id} size={132} animated />
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.action}>{t("settings.change")}</Text>
    </Pressable>
  );
}
