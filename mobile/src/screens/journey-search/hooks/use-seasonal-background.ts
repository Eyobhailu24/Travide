import { useEffect, useMemo, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { useHomeContent } from "../../../styles/appearance";
import {
  bindSeasonalMotion,
  createSeasonalMotion,
} from "../../../styles/seasonal-motion";
export function useSeasonalBackground() {
  const bounds = useWindowDimensions();
  const [viewport, setViewport] = useState({
    width: bounds.width,
    height: bounds.height,
  });
  const [visible, setVisible] = useState(false);
  const effect = useHomeContent().appearance?.effect ?? "none";
  const focused = useIsFocused();
  const controller = useMemo(
    () => createSeasonalMotion(effect, viewport.width, viewport.height),
    [effect, viewport.width, viewport.height],
  );
  useEffect(
    () => bindSeasonalMotion(controller, focused, setVisible),
    [controller, focused],
  );
  return {
    effect,
    visible,
    particles: controller.particles,
    onLayout: (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      setViewport((old) =>
        old.width === width && old.height === height ? old : { width, height },
      );
    },
  };
}
