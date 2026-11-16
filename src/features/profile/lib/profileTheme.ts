import type { CSSProperties } from "react";
import type { ProfileTheme } from "../model/types";

/** pairs that read well under the veil in both themes, primary (top) first */
export const THEME_PRESETS: ProfileTheme[] = [
  { primary: "#5865f2", accent: "#eb459e" },
  { primary: "#7b2ff7", accent: "#ff7a59" },
  { primary: "#0072ff", accent: "#00c6ff" },
  { primary: "#11998e", accent: "#38ef7d" },
  { primary: "#ff6a00", accent: "#ee0979" },
  { primary: "#ffd200", accent: "#f7971e" },
  { primary: "#a18cd1", accent: "#fbc2eb" },
  { primary: "#434343", accent: "#0a0a0a" },
];

export const DEFAULT_THEME: ProfileTheme = THEME_PRESETS[0];

export function themeGradient(theme: ProfileTheme): string {
  return `linear-gradient(to top, ${theme.accent}, ${theme.primary})`;
}

/**
 * Discord-style card: the same two-colour fade fills the card and its 2px
 * border, with a theme veil (`--profile-veil`) on the fill so text stays legible.
 * The element needs a transparent 2px border for the border-box layer to show.
 */
export function themedCardStyle(theme: ProfileTheme): CSSProperties {
  const gradient = themeGradient(theme);
  return {
    background: [
      "linear-gradient(var(--profile-veil), var(--profile-veil)) padding-box",
      `${gradient} padding-box`,
      `${gradient} border-box`,
    ].join(", "),
  };
}

/** sets `--profile-veil`: lighten in the light theme, darken in the dark one */
export const PROFILE_VEIL_CLASS =
  "[--profile-veil:rgb(255_255_255/0.58)] dark:[--profile-veil:rgb(0_0_0/0.52)]";
