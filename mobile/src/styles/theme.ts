import { DarkTheme, DefaultTheme } from "@react-navigation/native";
import { useHomeContent, useThemePreference } from "./appearance";

export const light = { background: "#ffffff", foreground: "#141414", surface: "#f5f5f5", primary: "#0067cc", muted: "#595959", border: "#e3e3e3", error: "#a32620", onPrimary: "#ffffff", location: "#0067cc", accentSurface: "#eaf3fe" };
export const dark = { background: "#1c1c1c", foreground: "#f5f5f5", surface: "#262626", primary: "#5aa7ff", muted: "#b8b8b8", border: "#424242", error: "#ffb6ac", onPrimary: "#000000", location: "#5aa7ff", accentSurface: "#222e3d" };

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
