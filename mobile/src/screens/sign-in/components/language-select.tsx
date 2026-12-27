import Ionicons from "@expo/vector-icons/Ionicons";
import { useRef, useState, type ComponentRef } from "react";
import {
  Modal,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePalette } from "../../../styles/theme";
import { useStrings } from "../../../i18n/strings";
import { languages, type Locale } from "../../../i18n/catalog";
export function LanguageSelect({
  value,
  onChange,
  disabled = false,
}: {
  value: Locale;
  onChange: (locale: Locale) => void;
  disabled?: boolean;
}) {
  const p = usePalette();
  const { t } = useStrings();
  const bounds = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  }>();
  const close = () => setAnchor(undefined);
  const width = Math.min(
    Math.max(anchor?.width ?? bounds.width - 44, 220),
    bounds.width - 32,
    400,
  );
  return (
    <>
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel={t("Language")}
        accessibilityState={{ expanded: Boolean(anchor), disabled }}
        disabled={disabled}
        onPress={() =>
          trigger.current?.measureInWindow((x, y, width, height) =>
            setAnchor({ x, y, width, height }),
          )
        }
        style={{
          minHeight: 54,
          borderRadius: 16,
          paddingHorizontal: 17,
          backgroundColor: p.surface,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          opacity: disabled ? 0.5 : 1,
        }}
      >
        <Text style={{ color: p.foreground, fontWeight: "600", fontSize: 15 }}>
          {languages.find((item) => item.value === value)?.label}
        </Text>
        <Ionicons name="chevron-down" size={18} color={p.muted} />
      </Pressable>
      <Modal
        visible={Boolean(anchor)}
        transparent
        animationType="fade"
        onRequestClose={close}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("Cancel")}
          onPress={close}
          style={{ flex: 1, backgroundColor: "#00000035" }}
        />
        {anchor && (
          <View
            accessibilityViewIsModal
            style={{
              position: "absolute",
              width,
              left: Math.max(16, Math.min(anchor.x, bounds.width - width - 16)),
              top: Math.max(
                insets.top + 8,
                Math.min(
                  anchor.y + anchor.height + 7,
                  bounds.height - insets.bottom - 180,
                ),
              ),
              padding: 6,
              borderRadius: 21,
              backgroundColor: p.background,
              shadowColor: "#000",
              shadowOpacity: 0.18,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 8 },
              elevation: 12,
            }}
          >
            {languages.map((item) => (
              <Pressable
                key={item.value}
                accessibilityRole="radio"
                accessibilityState={{ selected: value === item.value }}
                onPress={() => {
                  onChange(item.value);
                  close();
                }}
                style={{
                  minHeight: 52,
                  paddingHorizontal: 14,
                  borderRadius: 15,
                  backgroundColor:
                    value === item.value ? p.surface : "transparent",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Text
                  style={{
                    color: p.foreground,
                    fontSize: 15,
                    fontWeight: value === item.value ? "700" : "500",
                  }}
                >
                  {item.label}
                </Text>
                {value === item.value && (
                  <Ionicons name="checkmark" size={19} color={p.foreground} />
                )}
              </Pressable>
            ))}
          </View>
        )}
      </Modal>
    </>
  );
}
