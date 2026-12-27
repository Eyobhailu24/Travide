import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type FloatingNavigationLayout = {
  width: number;
  height: number;
  bottom: number;
  left: number;
  right: number;
  contentInset: number;
};

const Context = createContext<FloatingNavigationLayout>({
  width: 0,
  height: 72,
  bottom: 16,
  left: 0,
  right: 0,
  contentInset: 0,
});

export function FloatingNavigationProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  const { width, fontScale } = useWindowDimensions();
  const { bottom, left, right } = useSafeAreaInsets();
  const layout = useMemo(() => {
    const usableWidth = Math.max(0, width - left - right);
    const margin = usableWidth < 360 ? 20 : Math.min(40, usableWidth * 0.1);
    const height = Math.round(
      72 + Math.min(0.8, Math.max(0, fontScale - 1)) * 22,
    );
    const offset = Math.max(bottom, 16);
    return {
      width: Math.min(440, Math.max(0, usableWidth - margin * 2)),
      height,
      bottom: offset,
      left,
      right,
      contentInset: enabled ? offset + height + 12 : 0,
    };
  }, [width, fontScale, bottom, left, right, enabled]);
  return <Context.Provider value={layout}>{children}</Context.Provider>;
}

export function useFloatingNavigationLayout() {
  return useContext(Context);
}
export function useFloatingNavigationInset() {
  return useFloatingNavigationLayout().contentInset;
}
