import { DarkTheme, DefaultTheme } from "@react-navigation/native";
import { useHomeContent, useThemePreference } from "./appearance";

export const light = { background: "#ffffff", foreground: "#141414", surface: "#f5f5f5", primary: "#141414", muted: "#676767", border: "#e5e5e5", error: "#a32620", onPrimary: "#ffffff", location: "#276ef1", accentSurface: "#ededed" };
export const dark = { background: "#1b1b1b", foreground: "#f5f5f5", surface: "#272727", primary: "#f5f5f5", muted: "#b0b0b0", border: "#3c3c3c", error: "#ffb6ac", onPrimary: "#141414", location: "#5595ff", accentSurface: "#333333" };

function luminance(hex: string) {
  const [r, g, b] = hex.slice(1).match(/../g)!.map((part) => {
    const channel = parseInt(part, 16) / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

export function usePalette() {
  const { dark: night } = useThemePreference();
  const base = night ? dark : light;
  const preset = useHomeContent().appearance?.palette;
  const primary = night ? preset?.dark_primary : preset?.light_primary;
  if (!primary || !/^#[a-f0-9]{6}$/i.test(primary)) return base;
  const brightness = luminance(primary);
  const surface = luminance(base.surface);
  const contrast = (Math.max(surface, brightness) + .05) / (Math.min(surface, brightness) + .05);
  if (contrast < 4.5) return base;
  return { ...base, primary, onPrimary: brightness > .179 ? "#000000" : "#ffffff" };
}

export function useNavigationTheme() {
  const colors = usePalette();
  const base = useThemePreference().dark ? DarkTheme : DefaultTheme;
  return { ...base, colors: { ...base.colors, primary: colors.primary, background: colors.background,
    card: colors.surface, text: colors.foreground, border: colors.border } };
}
