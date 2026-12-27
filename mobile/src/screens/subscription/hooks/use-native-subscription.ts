import { getAvailablePurchases, useIAP, type Purchase } from "expo-iap";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

import { readOffer, type Access, type Offer } from "../../../api/account";
import { request } from "../../../api/client";
import { useSession } from "../../../session/session-provider";

export function useNativeSubscription() {
  const { session, refresh } = useSession();
  const [offer, setOffer] = useState<Offer>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const processing = useRef(new Set<string>());
  const platform = Platform.OS === "ios" ? "ios" : "android";
  const sku = platform === "ios" ? offer?.ios_product : offer?.android_product;
  const token = session?.token ?? "";
  const accountId = session?.account.id ?? "";

  async function verify(purchase: Purchase) {
    if (purchase.productId !== sku || !token) return false;
    const reference = platform === "ios" ? purchase.id : purchase.purchaseToken;
    if (!reference || processing.current.has(reference)) return false;
    processing.current.add(reference);
    try {
      const access = await request<Access>("/billing/native-purchases", { method: "POST", token, body: { provider: platform, reference } });
      if (access.state === "active") {
        await store.finishTransaction({ purchase, isConsumable: false });
        await refresh();
        return true;
      }
      return false;
    } finally { processing.current.delete(reference); }
  }
  const store = useIAP({ onPurchaseSuccess: (purchase) => {
    void verify(purchase).then((active) => { if (!active) setMessage("The store has not confirmed access yet. Try restoring your purchase."); })
      .catch((error) => setMessage(error.message)).finally(() => setBusy(false));
  }, onPurchaseError: (error) => { setMessage(error.message); setBusy(false); }, onError: (error) => setMessage(error.message) });

  useEffect(() => { readOffer().then(setOffer).catch((error) => setMessage(error.message)); }, []);
  const { connected, fetchProducts } = store;
  useEffect(() => { if (connected && sku) void fetchProducts({ skus: [sku], type: "subs" }).catch((error) => setMessage(error.message)); }, [connected, sku, fetchProducts]);
  const listing = store.subscriptions.find((item) => item.id === sku);
  const androidOffers = listing?.subscriptionOffers?.filter((item) => Boolean(item.offerTokenAndroid)) ?? [];
  const android = offer?.android_offer ? androidOffers.find((item) => item.id === offer.android_offer || item.basePlanIdAndroid === offer.android_offer)
    : androidOffers.length === 1 ? androidOffers[0] : undefined;
  const price = platform === "ios" ? listing?.displayPrice : android?.displayPrice;
  const available = !!(store.connected && sku && price && (platform === "ios" || android?.offerTokenAndroid));

  async function buy() {
    if (!available || !sku || !accountId) return;
    setBusy(true); setMessage("");
    try {
      await store.requestPurchase({ type: "subs", request: platform === "ios" ? { apple: { sku, appAccountToken: accountId } } :
        { google: { skus: [sku], obfuscatedAccountId: accountId, subscriptionOffers: [{ sku, offerToken: android!.offerTokenAndroid! }] } } });
    } catch (error) { setMessage(error instanceof Error ? error.message : "Purchase unavailable."); }
    finally { setBusy(false); }
  }

  async function restore() {
    if (!sku) return;
    setBusy(true); setMessage("");
    try {
      const purchases = await getAvailablePurchases();
      for (const purchase of purchases) {
        if (purchase.productId === sku && await verify(purchase)) return;
      }
      setMessage("No active purchase was found for this account.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Restore unavailable."); }
    finally { setBusy(false); }
  }
  return { busy, message, buy, restore, price, available, canRestore: Boolean(connected && sku) };
}
