import { AccessibilityInfo, Animated, AppState, Easing } from "react-native";
export type Season = "none" | "snow" | "leaves";
export function particleSpecs(effect: Season, width: number, height: number) {
  if (effect === "none" || width <= 0 || height <= 0) return [];
  const count = Math.min(12, Math.max(8, Math.round(width / 40)));
  const random = (index: number, salt: number) => {
    if (effect === "leaves") return ((index * 73 + salt * 97 + 19) % 997) / 997;
    // Independent horizontal positions and fall phases avoid diagonal rows.
    let seed = Math.imul(index + 1, 0x45d9f3b) ^ Math.imul(salt, 0x27d4eb2d);
    seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
    seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
    return ((seed ^ (seed >>> 16)) >>> 0) / 4294967296;
  };
  return Array.from({ length: count }, (_, index) => ({
    index,
    left: random(index, 3) * width,
    size:
      effect === "snow"
        ? 12 + random(index, 5) * 8
        : (22 + random(index, 7) * 15) * 0.82,
    phase: random(index, 11),
    duration: 14500 + random(index, 17) * 10500,
    drift: 12 + random(index, 23) * 25,
    turn: (index % 2 ? 1 : -1) * (effect === "snow" ? 30 : 130),
    variant: index % 3,
    height,
  }));
}
export function createSeasonalMotion(
  effect: Season,
  width: number,
  height: number,
) {
  const particles = particleSpecs(effect, width, height).map((spec) => {
    const motion = new Animated.Value(0);
    // Offset a continuous cycle, rather than slowing the first fall from its
    // initial phase. Each particle keeps its own cadence on the native driver.
    const position = Animated.modulo(Animated.add(motion, spec.phase), 1);
    const loop = Animated.loop(
      Animated.timing(motion, {
        toValue: 1,
        duration: spec.duration,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      }),
      { iterations: -1 },
    );
    return {
      ...spec,
      motion,
      loop,
      style: {
        opacity: position.interpolate({
          inputRange: [0, 0.08, 0.85, 1],
          outputRange: [
            0,
            effect === "snow" ? 0.55 : 0.42,
            effect === "snow" ? 0.55 : 0.42,
            0,
          ],
        }),
        transform: [
          {
            translateY: position.interpolate({
              inputRange: [0, 1],
              outputRange: [-60, height + 60],
            }),
          },
          {
            translateX: position.interpolate({
              inputRange: [0, 0.25, 0.5, 0.75, 1],
              outputRange: [
                0,
                spec.drift,
                -spec.drift * 0.6,
                spec.drift * 0.8,
                0,
              ],
            }),
          },
          {
            rotate: position.interpolate({
              inputRange: [0, 0.3, 0.65, 1],
              outputRange: [
                "0deg",
                spec.turn + "deg",
                -spec.turn * 0.45 + "deg",
                spec.turn * 0.6 + "deg",
              ],
            }),
          },
        ],
      },
    };
  });
  let running = false;
  return {
    particles,
    setRunning(next: boolean) {
      if (running === next) return;
      running = next;
      particles.forEach((item) => {
        if (next) {
          // Animated.loop.stop() latches its finished state. Reset both the
          // loop and its starting phase before resuming after blur/background.
          item.loop.reset();
          item.motion.setValue(0);
          item.loop.start();
        } else {
          item.loop.stop();
        }
      });
    },
    stop() {
      running = false;
      particles.forEach((item) => item.loop.stop());
    },
  };
}
export function bindSeasonalMotion(
  controller: ReturnType<typeof createSeasonalMotion>,
  focused: boolean,
  onVisible: (visible: boolean) => void,
) {
  let live = true;
  let reduced = true;
  let active = AppState.currentState === "active";
  const sync = () => {
    if (!live) return;
    const enabled =
      focused && active && !reduced && controller.particles.length > 0;
    controller.setRunning(enabled);
    onVisible(enabled);
  };
  sync();
  if (!focused)
    return () => {
      live = false;
      controller.stop();
    };
  void AccessibilityInfo.isReduceMotionEnabled()
    .then((value) => {
      reduced = value;
      sync();
    })
    .catch(() => undefined);
  const motion = AccessibilityInfo.addEventListener(
    "reduceMotionChanged",
    (value) => {
      reduced = value;
      sync();
    },
  );
  const state = AppState.addEventListener("change", (value) => {
    active = value === "active";
    sync();
  });
  return () => {
    live = false;
    motion.remove();
    state.remove();
    controller.stop();
  };
}
