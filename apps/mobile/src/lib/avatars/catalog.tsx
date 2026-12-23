import React, { memo } from "react";
import Svg from "react-native-svg";
import { PixelArt, type PixelSpec } from "./pixel";
export interface AvatarArtProps {
  /** Width and height in points. */
  size: number;
  /** Mid-blink: eyes shut. */
  eyesClosed?: boolean | undefined;
  /** Big happy laugh, e.g. right after being picked. */
  cheer?: boolean | undefined;
}

/** One built-in avatar. `id` is stable — save it in your database and render it later with `<Avatar id />`. */
export interface AvatarDefinition {
  id: string;
  name: string;

  /** Default tile colour behind the character. */
  background: string;
  /** The artwork alone (transparent background). */
  component: React.ComponentType<AvatarArtProps>;
}

function pixel(
  id: string,
  name: string,
  background: string,
  spec: PixelSpec,
): AvatarDefinition {
  const Art = memo(function Art({ size, eyesClosed, cheer }: AvatarArtProps) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <PixelArt id={id} spec={spec} eyesClosed={eyesClosed} cheer={cheer} />
      </Svg>
    );
  });
  return { id, name, background, component: Art };
}

export const AVATARS: readonly AvatarDefinition[] = [
  pixel("pixel-01", "Ace", "#d4dade", {
    skin: "#efb98f",
    hair: "#1d1a1a",
    hairStyle: "short",
    eyes: "dot",
    mouth: "smile",
    outfit: "collar",
    cloth: "#202a39",
    cloth2: "#ffffff",
    accent: "#4b6575",
    extras: [],
  }),
  pixel("pixel-02", "Luna", "#e9dcd8", {
    skin: "#ffe0cc",
    hair: "#9b5de5",
    hairStyle: "long",
    eyes: "dot",
    mouth: "smile",
    outfit: "hoodie",
    cloth: "#e0d7cb",
    cloth2: "#ffffff",
    accent: "#a36c5b",
    extras: [],
  }),
  pixel("pixel-03", "Rex", "#dedae2", {
    skin: "#a86f4c",
    hair: "#1d1a1a",
    hairStyle: "spiky",
    eyes: "angry",
    mouth: "flat",
    outfit: "collar",
    cloth: "#444958",
    cloth2: "#ffffff",
    accent: "#756587",
    extras: ["sunglasses"],
  }),
  pixel("pixel-04", "Momo", "#e5d9d5", {
    skin: "#f8cfae",
    hair: "#ff70a6",
    hairStyle: "pigtails",
    eyes: "happy",
    mouth: "flat",
    outfit: "hoodie",
    cloth: "#3e514b",
    cloth2: "#ffffff",
    accent: "#936252",
    extras: [],
  }),
  pixel("pixel-05", "Dex", "#d5dcd9", {
    skin: "#d49a6c",
    hair: "#1d1a1a",
    hairStyle: "bald",
    eyes: "dot",
    mouth: "flat",
    outfit: "collar",
    cloth: "#594333",
    cloth2: "#ffffff",
    accent: "#526f60",
    extras: ["cap"],
  }),
  pixel("pixel-06", "Ivy", "#e8e1d6", {
    skin: "#7c4a30",
    hair: "#1d1a1a",
    hairStyle: "afro",
    eyes: "dot",
    mouth: "smile",
    outfit: "hoodie",
    cloth: "#202a39",
    cloth2: "#ffffff",
    accent: "#9f8055",
    extras: ["earrings"],
  }),
  pixel("pixel-07", "Sky", "#d1dadd", {
    skin: "#ffe0cc",
    hair: "#e8c26a",
    hairStyle: "sidecut",
    eyes: "dot",
    mouth: "flat",
    outfit: "collar",
    cloth: "#e0d7cb",
    cloth2: "#ffffff",
    accent: "#3e6472",
    extras: ["sunglasses"],
  }),
  pixel("pixel-08", "Bix", "#e1d8dd", {
    skin: "#efb98f",
    hair: "#d9733b",
    hairStyle: "bun",
    eyes: "dot",
    mouth: "smile",
    outfit: "hoodie",
    cloth: "#444958",
    cloth2: "#ffffff",
    accent: "#805d72",
    extras: ["glasses"],
  }),
  pixel("pixel-09", "Jax", "#e0dbd5", {
    skin: "#7c4a30",
    hair: "#2bb3a3",
    hairStyle: "mohawk",
    eyes: "dot",
    mouth: "flat",
    outfit: "collar",
    cloth: "#3e514b",
    cloth2: "#ffffff",
    accent: "#7c684e",
    extras: ["headphones"],
  }),
  pixel("pixel-10", "Rowan", "#d4dade", {
    skin: "#f8cfae",
    hair: "#6b3e26",
    hairStyle: "short",
    eyes: "happy",
    mouth: "smile",
    outfit: "hoodie",
    cloth: "#594333",
    cloth2: "#ffffff",
    accent: "#4b6575",
    extras: ["beard"],
  }),
  pixel("pixel-11", "Nova", "#e9dcd8", {
    skin: "#d49a6c",
    hair: "#efe6d2",
    hairStyle: "bob",
    eyes: "dot",
    mouth: "flat",
    outfit: "collar",
    cloth: "#202a39",
    cloth2: "#ffffff",
    accent: "#a36c5b",
    extras: [],
  }),
  pixel("pixel-12", "Pops", "#dedae2", {
    skin: "#ffe0cc",
    hair: "#b9b4ae",
    hairStyle: "bald",
    eyes: "dot",
    mouth: "smile",
    outfit: "hoodie",
    cloth: "#e0d7cb",
    cloth2: "#ffffff",
    accent: "#756587",
    extras: ["glasses", "beanie", "mustache"],
  }),
  pixel("pixel-13", "Kit", "#e5d9d5", {
    skin: "#f8cfae",
    hair: "#ff9f1c",
    hairStyle: "ponytail",
    eyes: "dot",
    mouth: "smile",
    outfit: "collar",
    cloth: "#444958",
    cloth2: "#ffffff",
    accent: "#936252",
    extras: [],
  }),
  pixel("pixel-14", "Zed", "#d5dcd9", {
    skin: "#a86f4c",
    hair: "#1d1a1a",
    hairStyle: "curly",
    eyes: "happy",
    mouth: "flat",
    outfit: "hoodie",
    cloth: "#3e514b",
    cloth2: "#ffffff",
    accent: "#526f60",
    extras: ["beanie"],
  }),
  pixel("pixel-15", "Yuki", "#e8e1d6", {
    skin: "#ffe0cc",
    hair: "#4cc9f0",
    hairStyle: "pigtails",
    eyes: "happy",
    mouth: "flat",
    outfit: "collar",
    cloth: "#594333",
    cloth2: "#ffffff",
    accent: "#9f8055",
    extras: [],
  }),
  pixel("pixel-16", "Omar", "#d1dadd", {
    skin: "#a86f4c",
    hair: "#1d1a1a",
    hairStyle: "sidecut",
    eyes: "dot",
    mouth: "smile",
    outfit: "hoodie",
    cloth: "#202a39",
    cloth2: "#ffffff",
    accent: "#3e6472",
    extras: ["beard"],
  }),
  pixel("pixel-17", "Gem", "#e1d8dd", {
    skin: "#efb98f",
    hair: "#c77dff",
    hairStyle: "long",
    eyes: "dot",
    mouth: "smile",
    outfit: "collar",
    cloth: "#e0d7cb",
    cloth2: "#ffffff",
    accent: "#805d72",
    extras: ["earrings"],
  }),
  pixel("pixel-18", "Astro", "#e0dbd5", {
    skin: "#f8cfae",
    hair: "#7c684e",
    hairStyle: "afro",
    eyes: "dot",
    mouth: "smile",
    outfit: "hoodie",
    cloth: "#444958",
    cloth2: "#ffffff",
    accent: "#7c684e",
    extras: [],
  }),
];
const byId = new Map(AVATARS.map((a) => [a.id, a]));

/** Looks up a built-in avatar by its stable id (`undefined` when unknown). */
export function getAvatar(id: string): AvatarDefinition | undefined {
  return byId.get(id);
}
