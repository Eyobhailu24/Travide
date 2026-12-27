import { requireOptionalNativeModule } from "expo";
import { useStrings } from "../../../i18n/strings";

type StoreHook =
  typeof import("./use-native-subscription").useNativeSubscription;

function usePreviewSubscription(): ReturnType<StoreHook> {
  const { t: tr, locale: uiLocale } = useStrings();

  const am = useStrings().locale === "am";
  return {
    busy: false,
    message: tr("Subscriptions are unavailable in this preview."),
    price: undefined,
    available: false,
    canRestore: false,
    buy: async () => undefined,
    restore: async () => undefined,
  };
}

// The native module is fixed for the lifetime of the installed app.
// Keep purchase code unloaded in previews that do not include it.
const useSubscription: StoreHook = requireOptionalNativeModule("ExpoIap")
  ? require("./use-native-subscription").useNativeSubscription
  : usePreviewSubscription;

export function useStoreSubscription() {
  return useSubscription();
}
