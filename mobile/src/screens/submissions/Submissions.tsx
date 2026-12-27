import { useStrings } from "../../i18n/strings";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  View,
} from "react-native";

import type { RootStack } from "../../navigation/route-types";
import { useSession } from "../../session/session-provider";
import { usePalette } from "../../styles/theme";
import { useSubmissions } from "./hooks/use-submissions";
import { Rechecks } from "./components/rechecks";

const statuses = {
  draft: "Draft",
  pending: "Pending review",
  approved: "Approved",
  changes_requested: "Changes requested",
  discarded: "Discarded",
};

export function Submissions({
  navigation,
}: NativeStackScreenProps<RootStack, "Submissions">) {
  const { t: tr, locale: uiLocale } = useStrings();

  const { session, signOut } = useSession();
  const palette = usePalette();
  const { page, loading, error, load } = useSubmissions(session?.token ?? "");

  return (
    <FlatList
      data={page?.items ?? []}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ padding: 22, gap: 15 }}
      refreshing={loading && !!page}
      onRefresh={() => void load()}
      ListHeaderComponent={
        <View style={{ gap: 13, marginBottom: 6 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text
              accessibilityRole="header"
              style={{
                fontSize: 26,
                fontWeight: "700",
                color: palette.foreground,
              }}
            >
              {tr("Submissions")}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void signOut()}
            >
              <Text style={{ color: palette.primary }}>{tr("Sign out")}</Text>
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("CaptureRoute")}
            style={{
              borderRadius: 10,
              backgroundColor: palette.primary,
              padding: 14,
              alignItems: "center",
            }}
          >
            <Text style={{ color: palette.onPrimary, fontWeight: "700" }}>
              {tr("New route")}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("JourneySearch")}
          >
            <Text style={{ color: palette.primary }}>
              {tr("Find a journey")}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("TerminalCapture")}
          >
            <Text style={{ color: palette.primary }}>
              {tr("Submit or update a terminal")}
            </Text>
          </Pressable>
          {session && <Rechecks token={session.token} />}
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
            {tr("No submissions yet.")}
          </Text>
        ) : undefined
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            navigation.navigate("CaptureRoute", { revisionId: item.id })
          }
          style={{
            borderWidth: 0,
            borderColor: palette.border,
            borderRadius: 21,
            backgroundColor: palette.surface,
            padding: 20,
            gap: 8,
          }}
        >
          <Text
            style={{
              color: palette.foreground,
              fontSize: 16,
              fontWeight: "600",
            }}
          >
            {item.terminal_name} → {item.destination_name}
          </Text>
          <Text style={{ color: palette.muted }}>
            {statuses[item.status]} · {item.subcity}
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
  );
}
