import { useEffect, useState } from "react";
import { Linking } from "react-native";
import * as WebBrowser from "expo-web-browser";
import type { NavigationContainerRefWithCurrent } from "@react-navigation/native";
import type { RootStack } from "../route-types";
import { checkoutReference } from "../../billing/checkout-link";
export function useCheckoutNavigation(
  navigation: NavigationContainerRefWithCurrent<RootStack>,
  ready: boolean,
  canOpen: boolean,
) {
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const open = (url: string | null | undefined) => {
      const ref = checkoutReference(url);
      if (ref && live) {
        setPending(ref);
        void WebBrowser.dismissBrowser().catch(() => undefined);
      }
    };
    void Linking.getInitialURL()
      .then(open)
      .catch(() => undefined);
    const listener = Linking.addEventListener("url", (event) =>
      open(event.url),
    );
    return () => {
      live = false;
      listener.remove();
    };
  }, []);
  useEffect(() => {
    if (pending && ready && canOpen) {
      navigation.navigate("Subscription", { checkoutReference: pending });
      setPending(null);
    }
  }, [pending, ready, canOpen, navigation]);
}
