import { useStrings } from "../../i18n/strings";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { request } from "../../api/client";
import type { Page } from "../../api/contracts";
import type { RootStack } from "../../navigation/route-types";
import { useSession } from "../../session/session-provider";
import { usePalette } from "../../styles/theme";

type Review = { id: string; rating: number; note: string; is_mine: boolean };

export function Reviews({
  route,
}: NativeStackScreenProps<RootStack, "Reviews">) {
  const { t: tr, locale: uiLocale } = useStrings();

  const { session } = useSession();
  const palette = usePalette();
  const { target, id, title } = route.params;
  const token = session?.token;
  const [rows, setRows] = useState<Review[]>([]);
  const [rating, setRating] = useState(5);
  const [note, setNote] = useState("");
  const [issue, setIssue] = useState("");
  const [selected, setSelected] = useState<Review>();
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(
    async (next?: string) => {
      const params = new URLSearchParams({
        target_kind: target,
        target_id: id,
      });
      if (next) params.set("cursor", next);
      const page = await request<Page<Review>>(`/reviews?${params}`, { token });
      setRows((previous) => (next ? [...previous, ...page.items] : page.items));
      setCursor(page.next_cursor);
    },
    [token, target, id],
  );
  useEffect(() => {
    void load().catch((failure) => setError(failure.message));
  }, [load]);
  async function run(task: () => Promise<unknown>, status?: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await task();
      if (status) setMessage(status);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  const field = {
    color: palette.foreground,
    backgroundColor: palette.surface,
    borderWidth: 0,
    borderColor: palette.border,
    borderRadius: 17,
    padding: 16,
    minHeight: 52,
  };
  const action = (label: string, handler: () => unknown) => (
    <Pressable
      key={label}
      disabled={busy}
      accessibilityRole="button"
      onPress={() => void handler()}
    >
      <Text style={{ color: palette.primary, fontWeight: "700" }}>
        {tr(label)}
      </Text>
    </Pressable>
  );
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 22, gap: 20 }}
    >
      <Text
        style={{ color: palette.foreground, fontWeight: "700", fontSize: 24 }}
      >
        {tr(title)}
      </Text>
      <View style={{ flexDirection: "row", gap: 16 }}>
        {[1, 2, 3, 4, 5].map((value) =>
          action(value === rating ? `✓ ${value}` : String(value), () =>
            setRating(value),
          ),
        )}
      </View>
      <TextInput
        accessibilityLabel={tr("Review note")}
        style={field}
        placeholder={tr("Add a review")}
        placeholderTextColor={palette.muted}
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={1000}
      />
      {action(selected ? "Save review" : "Post review", () =>
        run(async () => {
          await request(selected ? `/reviews/${selected.id}` : "/reviews", {
            token,
            method: selected ? "PATCH" : "POST",
            body: selected
              ? { rating, note }
              : { target_kind: target, target_id: id, rating, note },
          });
          setSelected(undefined);
          setNote("");
          await load();
        }),
      )}
      {rows.map((review) => (
        <View key={review.id} style={{ ...field, gap: 5 }}>
          <Text style={{ color: palette.primary }}>{review.rating}/5</Text>
          <Text style={{ color: palette.foreground }}>{review.note}</Text>
          <View style={{ flexDirection: "row", gap: 12 }}>
            {review.is_mine &&
              action("Edit", () => {
                setSelected(review);
                setNote(review.note);
                setRating(review.rating);
              })}
            {review.is_mine &&
              action("Withdraw", () =>
                run(async () => {
                  await request(`/reviews/${review.id}`, {
                    token,
                    method: "DELETE",
                  });
                  await load();
                }),
              )}
            {!review.is_mine &&
              action("Report review", () =>
                run(
                  () =>
                    request("/reports", {
                      token,
                      method: "POST",
                      body: {
                        target_kind: "review",
                        target_id: review.id,
                        reason:
                          "Passenger requested moderation of this review.",
                      },
                    }),
                  "Review reported.",
                ),
              )}
          </View>
        </View>
      ))}
      {cursor && action("More reviews", () => run(() => load(cursor)))}
      <TextInput
        accessibilityLabel={tr("Report a change")}
        style={field}
        placeholder={tr("Report a change to this listing")}
        placeholderTextColor={palette.muted}
        value={issue}
        onChangeText={setIssue}
        multiline
        maxLength={600}
      />
      {action("Send report", () =>
        run(async () => {
          await request("/reports", {
            token,
            method: "POST",
            body: {
              target_kind: target,
              target_id: id,
              reason: issue,
            },
          });
          setIssue("");
        }, "Report sent."),
      )}
      {error && (
        <Text accessibilityRole="alert" style={{ color: palette.error }}>
          {error}
        </Text>
      )}
      {message && <Text style={{ color: palette.primary }}>{tr(message)}</Text>}
    </ScrollView>
  );
}
