import { SeasonalBackground } from "./components/seasonal-background";
import { useStrings } from "../../i18n/strings";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStack } from "../../navigation/route-types";
import { useFloatingNavigationInset } from "../../navigation/floating-navigation-layout";
import { useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

import { useSession } from "../../session/session-provider";
import { usePalette } from "../../styles/theme";
import { usePublishedRoutes } from "./hooks/use-published-routes";

export function PassengerRoutes() {
  const { t: tr, locale: uiLocale } = useStrings();

  const navigation = useNavigation<NativeStackNavigationProp<RootStack>>();
  const { session } = useSession();
  const palette = usePalette();
  const bottomInset = useFloatingNavigationInset();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const { page, loading, error, load } = usePublishedRoutes(
    session?.token ?? "",
    search,
  );

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <SeasonalBackground />
      <FlatList
        data={page?.items ?? []}
        keyExtractor={(item) => item.route_id}
        contentContainerStyle={{
          padding: 22,
          gap: 12,
          paddingBottom: Math.max(22, bottomInset),
        }}
        scrollIndicatorInsets={{ bottom: bottomInset }}
        refreshing={loading && !!page}
        onRefresh={() => void load()}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <Text
              accessibilityRole="header"
              style={{
                fontSize: 30,
                letterSpacing: -0.8,
                fontWeight: "700",
                color: palette.foreground,
              }}
            >
              {tr("Explore the city.")}
            </Text>
            <Text style={{ color: palette.muted, marginBottom: 9 }}>
              {tr("Published routes and places to board.")}
            </Text>
            <TextInput
              accessibilityLabel={tr("Search published routes")}
              placeholder={tr("Terminal or destination")}
              placeholderTextColor={palette.muted}
              value={input}
              onChangeText={setInput}
              maxLength={120}
              onSubmitEditing={() => setSearch(input.trim())}
              returnKeyType="search"
              style={{
                borderRadius: 17,
                padding: 16,
                minHeight: 56,
                fontSize: 16,
                color: palette.foreground,
                backgroundColor: palette.surface,
              }}
            />
            <View
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              <Pressable
                accessibilityRole="button"
                onPress={() => setSearch(input.trim())}
              >
                <Text style={{ color: palette.primary, fontWeight: "600" }}>
                  {tr("Search routes")}
                </Text>
              </Pressable>
            </View>
            {error ? (
              <Text accessibilityRole="alert" style={{ color: palette.error }}>
                {error}
              </Text>
            ) : null}
            {loading && !page ? (
              <ActivityIndicator color={palette.primary} />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !loading && !error ? (
            <Text style={{ color: palette.muted }}>
              {tr("No published routes found.")}
            </Text>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              navigation.navigate("RouteDetails", { id: item.route_id })
            }
            style={{
              padding: 20,
              backgroundColor: palette.surface,
              borderRadius: 22,
              gap: 9,
            }}
          >
            <View
              style={{ flexDirection: "row", gap: 9, alignItems: "center" }}
            >
              <Ionicons
                name={item.transport_mode === "bus" ? "bus" : "bus-outline"}
                size={23}
                color={palette.foreground}
              />
              <Text style={{ color: palette.muted, fontSize: 12 }}>
                {item.subcity}
              </Text>
            </View>
            <Text
              style={{
                fontSize: 17,
                fontWeight: "600",
                color: palette.foreground,
              }}
            >
              {item.terminal_name} → {item.destination_name}
            </Text>
            <Text style={{ color: palette.muted }}>
              {item.transport_mode === "bus" ? tr("Bus") : tr("Minibus")} ·{" "}
              {item.subcity}
            </Text>
            <Text style={{ color: palette.foreground }}>
              {item.fare_min_minor === null
                ? tr("Fare unknown")
                : `${item.fare_min_minor / 100}${item.fare_max_minor === null ? "" : `–${item.fare_max_minor / 100}`} ETB`}
            </Text>
          </Pressable>
        )}
        ListFooterComponent={
          page?.next_cursor ? (
            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={() => void load(page.next_cursor)}
            >
              <Text style={{ color: palette.primary, paddingVertical: 12 }}>
                {tr("Load more")}
              </Text>
            </Pressable>
          ) : undefined
        }
      />
    </View>
  );
}
