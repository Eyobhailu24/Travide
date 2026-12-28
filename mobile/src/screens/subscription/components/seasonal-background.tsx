import { Animated, Image, StyleSheet, Text, View } from "react-native";
import { useThemePreference } from "../../../styles/appearance";
import { useSeasonalBackground } from "../hooks/use-seasonal-background";
const leaves = [
  require("../../../../assets/seasonal/leaf-amber.png"),
  require("../../../../assets/seasonal/leaf-rust.png"),
  require("../../../../assets/seasonal/leaf-olive.png"),
];
export function SeasonalBackground() {
  const state = useSeasonalBackground();
  const { dark } = useThemePreference();
  return (
    <View
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={state.onLayout}
      style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}
    >
      {state.visible &&
        state.particles.map((item) => (
          <Animated.View
            key={item.index}
            style={[
              {
                position: "absolute",
                top: 0,
                left: item.left,
                width: item.size,
                height: state.effect === "snow" ? item.size : item.size * 1.25,
              },
              item.style,
            ]}
          >
            {state.effect === "snow" ? (
              <Text
                style={{
                  width: item.size,
                  height: item.size,
                  fontSize: item.size,
                  lineHeight: item.size,
                  textAlign: "center",
                  includeFontPadding: false,
                  color: dark ? "#e3eaf1" : "#7b96a8",
                }}
              >
                {"\u2744\uFE0E"}
              </Text>
            ) : (
              <Image
                source={leaves[item.variant]}
                resizeMode="contain"
                style={{ width: "100%", height: "100%" }}
              />
            )}
          </Animated.View>
        ))}
    </View>
  );
}
