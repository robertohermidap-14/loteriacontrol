import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Idea: el taco de décimos en el bolsillo: lees, vendes, sabes lo que queda. Granate del sello, números en mono, corte seco.
// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#ffffff",
    foreground: "#1a1416",
    card: "#f6f4f5",
    cardForeground: "#1a1416",
    primary: "#8a1538",
    primaryForeground: "#ffffff",
    secondary: "#efedee",
    secondaryForeground: "#1a1416",
    muted: "#efedee",
    mutedForeground: "#635a5e",
    destructive: "#c4001a",
    destructiveForeground: "#ffffff",
    border: "#e6e3e4",
    input: "#efedee",
  },
  dark: {
    background: "#120d0f",
    foreground: "#f7f2f4",
    card: "#1f181b",
    cardForeground: "#f7f2f4",
    primary: "#f08aa3",
    primaryForeground: "#2a0a13",
    secondary: "#2b2226",
    secondaryForeground: "#f7f2f4",
    muted: "#2b2226",
    mutedForeground: "#aba1a5",
    destructive: "#ff5a4d",
    destructiveForeground: "#000000",
    border: "#3a3035",
    input: "#2b2226",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
