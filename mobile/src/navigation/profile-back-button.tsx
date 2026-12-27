import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable } from "react-native";
import { usePalette } from "../styles/theme";
import { useStrings } from "../i18n/strings";

export function ProfileBackButton({ onPress }: { onPress: () => void }) {
  const { t: tr, locale: uiLocale } = useStrings();

  const p = usePalette();
  const am = useStrings().locale === "am";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr("Back")}
      onPress={onPress}
      hitSlop={8}
      style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}
    >
      <Ionicons name="arrow-back" size={26} color={p.foreground} />
    </Pressable>
  );
}
