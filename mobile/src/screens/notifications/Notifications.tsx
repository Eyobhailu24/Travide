import { useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  Text,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStack } from "../../navigation/route-types";
import { usePalette } from "../../styles/theme";
import { useStrings } from "../../i18n/strings";
import { useInbox } from "./hooks/use-inbox";
import { NotificationRow } from "./components/notification-row";
export function Notifications({
  navigation,
}: NativeStackScreenProps<RootStack, "Notifications">) {
  const p = usePalette();
  const am = useStrings().locale === "am";
  const [unread, setUnread] = useState(false);
  const inbox = useInbox(unread);
  return (
    <FlatList
      data={inbox.page?.items ?? []}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ padding: 22, gap: 12, paddingBottom: 40 }}
      refreshing={inbox.loading && Boolean(inbox.page)}
      onRefresh={() => void inbox.load()}
      ListHeaderComponent={
        <View style={{ gap: 18, paddingBottom: 8 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text
              style={{
                color: p.foreground,
                fontSize: 30,
                fontWeight: "700",
                letterSpacing: -0.8,
              }}
            >
              {am ? "ማሳወቂያዎች" : "Your updates."}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={am ? "የማሳወቂያ ቅንብሮች" : "Notification settings"}
              onPress={() => navigation.navigate("NotificationSettings")}
              style={{ padding: 10 }}
            >
              <Ionicons name="options-outline" size={24} color={p.foreground} />
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {[false, true].map((value) => (
              <Pressable
                key={String(value)}
                accessibilityRole="button"
                accessibilityState={{ selected: unread === value }}
                onPress={() => setUnread(value)}
                style={{
                  paddingHorizontal: 17,
                  paddingVertical: 11,
                  borderRadius: 20,
                  backgroundColor: unread === value ? p.primary : p.surface,
                }}
              >
                <Text
                  style={{
                    color: unread === value ? p.onPrimary : p.foreground,
                    fontWeight: "600",
                  }}
                >
                  {value ? (am ? "ያልተነበቡ" : "Unread") : am ? "ሁሉም" : "All"}
                </Text>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              disabled={inbox.busy || !inbox.page?.unread_count}
              onPress={() => void inbox.readAll()}
              style={{ marginLeft: "auto", paddingVertical: 12 }}
            >
              <Text style={{ fontSize: 12, color: p.muted }}>
                {am ? "ሁሉንም እንደተነበበ ምልክት አድርግ" : "Mark all read"}
              </Text>
            </Pressable>
          </View>
          {inbox.error && (
            <Pressable
              onPress={() => void inbox.load()}
              accessibilityRole="button"
            >
              <Text accessibilityRole="alert" style={{ color: p.error }}>
                {inbox.error} · {am ? "እንደገና ሞክር" : "Retry"}
              </Text>
            </Pressable>
          )}
        </View>
      }
      renderItem={({ item }) => (
        <NotificationRow
          item={item}
          onOpen={() =>
            navigation.navigate("NotificationDetail", { id: item.id })
          }
          onLongPress={() =>
            Alert.alert(am ? item.title_am : item.title, undefined, [
              {
                text: item.read_at
                  ? am
                    ? "እንዳልተነበበ አድርግ"
                    : "Mark unread"
                  : am
                    ? "እንደተነበበ አድርግ"
                    : "Mark read",
                onPress: () => void inbox.mark(item.id, !item.read_at),
              },
              {
                text: am ? "አስወግድ" : "Dismiss",
                style: "destructive",
                onPress: () => void inbox.dismiss(item.id),
              },
              { text: am ? "ሰርዝ" : "Cancel", style: "cancel" },
            ])
          }
        />
      )}
      ListEmptyComponent={
        inbox.loading ? (
          <ActivityIndicator color={p.foreground} style={{ marginTop: 40 }} />
        ) : !inbox.error ? (
          <View style={{ alignItems: "center", gap: 14, paddingVertical: 70 }}>
            <Ionicons name="notifications-outline" size={42} color={p.muted} />
            <Text
              style={{ color: p.foreground, fontWeight: "600", fontSize: 18 }}
            >
              {am ? "ሁሉንም አይተዋል።" : "You’re all caught up."}
            </Text>
            <Text
              style={{ color: p.muted, textAlign: "center", lineHeight: 21 }}
            >
              {am
                ? "የተረጋገጡ መስመሮችና ሌሎች ዝማኔዎች እዚህ ይታያሉ።"
                : "Approved routes and other updates appear here."}
            </Text>
          </View>
        ) : undefined
      }
      ListFooterComponent={
        inbox.page && inbox.page.page < inbox.page.page_count ? (
          <Pressable
            accessibilityRole="button"
            disabled={inbox.loading}
            onPress={() => void inbox.load(inbox.page!.page + 1)}
            style={{ padding: 18, alignItems: "center" }}
          >
            <Text style={{ color: p.foreground, fontWeight: "600" }}>
              {am ? "ተጨማሪ አሳይ" : "Load more"}
            </Text>
          </Pressable>
        ) : undefined
      }
    />
  );
}
