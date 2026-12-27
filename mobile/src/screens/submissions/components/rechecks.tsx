import { useStrings } from "../../../i18n/strings";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";

import { request } from "../../../api/client";
import type { Page } from "../../../api/contracts";
import { usePalette } from "../../../styles/theme";

type Recheck = { id: string; target_kind: string; note: string };

export function Rechecks({ token }: { token: string }) {
  const { t: tr, locale: uiLocale } = useStrings();

  const [items, setItems] = useState<Recheck[]>([]);
  const palette = usePalette();
  useFocusEffect(
    useCallback(() => {
      const abort = new AbortController();
      void request<Page<Recheck>>("/guider/rechecks?limit=10", {
        token,
        signal: abort.signal,
      })
        .then((page) => setItems(page.items))
        .catch(() => undefined);
      return () => abort.abort();
    }, [token]),
  );
  if (!items.length) return null;
  return (
    <View
      style={{
        padding: 13,
        backgroundColor: palette.surface,
        borderRadius: 10,
        gap: 6,
      }}
    >
      <Text style={{ color: palette.foreground, fontWeight: "700" }}>
        {tr("Field rechecks")}
      </Text>
      {items.map((item) => (
        <Text key={item.id} style={{ color: palette.muted }}>
          {item.target_kind} · {item.note}
        </Text>
      ))}
    </View>
  );
}
