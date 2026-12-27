import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable } from "react-native";
import { usePalette } from "../styles/theme";
import { useStrings } from "../i18n/strings";

export function ProfileBackButton({ onPress, enabled }: { onPress: () => void; enabled: boolean }) {
  const p = usePalette();
  const am = useStrings().locale === "am";
  return <Pressable accessibilityRole="button" accessibilityLabel={am ? "ተመለስ" : "Back"} accessibilityState={{ disabled: !enabled }}
    disabled={!enabled} onPress={onPress} hitSlop={8} style={{ minWidth: 44, minHeight: 44, justifyContent: "center", opacity: enabled ? 1 : .35 }}>
    <Ionicons name="arrow-back" size={26} color={p.foreground} />
  </Pressable>;
}
