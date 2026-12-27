import { useStrings } from "../../../i18n/strings";
import {
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";

import { usePalette } from "../../../styles/theme";

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { t: tr, locale: uiLocale } = useStrings();

  const palette = usePalette();
  return (
    <View style={{ flex: 1, gap: 5 }}>
      <Text style={{ color: palette.foreground, fontWeight: "600" }}>
        {tr(label)}
      </Text>
      <TextInput
        accessibilityLabel={tr(label)}
        placeholderTextColor={palette.muted}
        {...props}
        style={{
          padding: 15,
          minHeight: 50,
          borderWidth: 0,
          borderColor: palette.border,
          borderRadius: 14,
          color: palette.foreground,
          backgroundColor: palette.surface,
          textAlignVertical: props.multiline ? "top" : "center",
        }}
      />
    </View>
  );
}

export function Action({
  children,
  onPress,
  disabled,
  strong = false,
  selected = false,
}: {
  children: string;
  onPress: () => void;
  disabled?: boolean;
  strong?: boolean;
  selected?: boolean;
}) {
  const { t: tr } = useStrings();
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled), selected }}
      disabled={disabled}
      onPress={onPress}
      style={{
        borderWidth: 1,
        borderColor: selected ? palette.primary : palette.border,
        minHeight: 44,
        justifyContent: "center",
        paddingVertical: 12,
        paddingHorizontal: 15,
        borderRadius: 14,
        backgroundColor: strong || selected ? palette.primary : palette.surface,
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <Text
        style={{
          color: strong || selected ? palette.onPrimary : palette.foreground,
          fontWeight: "600",
        }}
      >
        {tr(children)}
      </Text>
    </Pressable>
  );
}
