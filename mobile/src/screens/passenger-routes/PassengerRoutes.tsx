import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from "react-native";

import { useSession } from "../../session/session-provider";
import { usePalette } from "../../styles/theme";
import { usePublishedRoutes } from "./hooks/use-published-routes";

export function PassengerRoutes() {
  const { session, signOut } = useSession();
  const palette = usePalette();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const { page, loading, error, load } = usePublishedRoutes(session?.token ?? "", search);

  return <FlatList data={page?.items ?? []} keyExtractor={(item) => item.route_id} contentContainerStyle={{ padding: 18, gap: 12 }}
    refreshing={loading && !!page} onRefresh={() => void load()}
    ListHeaderComponent={<View style={{ gap: 12 }}>
      <TextInput accessibilityLabel="Search published routes" placeholder="Terminal or destination" placeholderTextColor={palette.muted}
        value={input} onChangeText={setInput} maxLength={120} onSubmitEditing={() => setSearch(input.trim())} returnKeyType="search"
        style={{ borderWidth: 1, borderColor: palette.border, borderRadius: 10, padding: 12, color: palette.foreground, backgroundColor: palette.surface }} />
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Pressable accessibilityRole="button" onPress={() => setSearch(input.trim())}><Text style={{ color: palette.primary, fontWeight: "600" }}>Search routes</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => void signOut()}><Text style={{ color: palette.primary }}>Sign out</Text></Pressable>
      </View>
      {error ? <Text accessibilityRole="alert" style={{ color: palette.error }}>{error}</Text> : null}
      {loading && !page ? <ActivityIndicator color={palette.primary} /> : null}
    </View>}
    ListEmptyComponent={!loading && !error ? <Text style={{ color: palette.muted }}>No published routes found.</Text> : undefined}
    renderItem={({ item }) => <View style={{ padding: 14, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface, borderRadius: 12, gap: 5 }}>
      <Text style={{ fontSize: 17, fontWeight: "600", color: palette.foreground }}>{item.terminal_name} → {item.destination_name}</Text>
      <Text style={{ color: palette.muted }}>{item.transport_mode === "bus" ? "Bus" : "Minibus"} · {item.subcity}</Text>
      <Text style={{ color: palette.foreground }}>{item.fare_min_minor === null ? "Fare unknown" :
        `${item.fare_min_minor / 100}${item.fare_max_minor === null ? "" : `–${item.fare_max_minor / 100}`} ETB`}</Text>
    </View>}
    ListFooterComponent={page?.next_cursor ? <Pressable accessibilityRole="button" disabled={loading} onPress={() => void load(page.next_cursor)}>
      <Text style={{ color: palette.primary, paddingVertical: 12 }}>Load more</Text></Pressable> : undefined} />;
}
