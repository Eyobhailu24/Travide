import { useStrings } from "../../i18n/strings";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { ActivityIndicator, Image, ScrollView, Text, View } from "react-native";

import type { RootStack } from "../../navigation/route-types";
import { useSession } from "../../session/session-provider";
import { usePalette } from "../../styles/theme";
import { Action, Field } from "./components/controls";
import { PointEditor } from "./components/point-editor";
import { RouteMap } from "./components/route-map";
import { SegmentFares } from "./components/segment-fares";
import { week } from "./form-data";
import { useCaptureRoute } from "./hooks/use-capture-route";

export function CaptureRoute({
  route,
}: NativeStackScreenProps<RootStack, "CaptureRoute">) {
  const { t: tr, locale: uiLocale } = useStrings();

  const palette = usePalette();
  const { session } = useSession();
  const capture = useCaptureRoute(
    session?.token ?? "",
    route.params?.revisionId,
  );
  const { form, revision, error, message, loading, busy, readOnly, update } =
    capture;
  const editable = !readOnly && !busy;

  if (loading)
    return (
      <ActivityIndicator color={palette.primary} style={{ marginTop: 40 }} />
    );
  if (route.params?.revisionId && !revision)
    return (
      <Text
        accessibilityRole="alert"
        style={{ color: palette.error, margin: 18 }}
      >
        {error}
      </Text>
    );
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 18, paddingBottom: 44, gap: 15 }}
    >
      <Text
        accessibilityRole="header"
        style={{ color: palette.foreground, fontSize: 24, fontWeight: "700" }}
      >
        {revision ? tr("Route details") : tr("New route")}
      </Text>
      {revision && (
        <Text style={{ color: palette.muted, textTransform: "capitalize" }}>
          {capture.revising
            ? tr("New revision")
            : revision.status.replaceAll("_", " ")}
        </Text>
      )}
      {revision?.status === "approved" && readOnly && (
        <Action onPress={capture.beginRevision}>
          {tr("Start a revision")}
        </Action>
      )}
      {revision?.review_note && (
        <Text style={{ color: palette.foreground }}>
          {tr("Reviewer note:")}
          {revision.review_note}
        </Text>
      )}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Action
          selected={form.mode === "minibus"}
          onPress={() => update("mode", "minibus")}
          disabled={!editable}
        >
          {tr("Minibus")}
        </Action>
        <Action
          selected={form.mode === "bus"}
          onPress={() => update("mode", "bus")}
          disabled={!editable}
        >
          {tr("Bus")}
        </Action>
      </View>
      <Field
        label={tr("Terminal name")}
        value={form.terminal}
        editable={editable}
        maxLength={120}
        onChangeText={(value) => update("terminal", value)}
      />
      <Field
        label={tr("Destination")}
        value={form.destination}
        editable={editable}
        maxLength={120}
        onChangeText={(value) => update("destination", value)}
      />
      <Field
        label={tr("Subcity")}
        value={form.subcity}
        editable={editable}
        maxLength={80}
        onChangeText={(value) => update("subcity", value)}
      />
      <RouteMap
        points={form.points}
        selected={capture.anchor}
        readOnly={!editable || capture.recording}
        place={capture.placePoint}
      />
      {editable && (
        <Action
          onPress={
            capture.recording
              ? capture.stopRecording
              : () => void capture.startRecording()
          }
        >
          {capture.recording
            ? tr("Stop GPS recording")
            : tr("Record route using GPS")}
        </Action>
      )}
      {form.points.map((point, index) => (
        <PointEditor
          key={index}
          point={point}
          index={index}
          count={form.points.length}
          readOnly={!editable}
          active={capture.anchor === index}
          bus={form.mode === "bus"}
          select={() => capture.setAnchor(index)}
          token={session?.token ?? ""}
          reuse={(location) => capture.useSavedPoint(index, location)}
          gps={() => void capture.useGps(index)}
          update={(fields) => capture.updatePoint(index, fields)}
          remove={() => capture.removePoint(index)}
        />
      ))}
      {editable && form.points.length < 300 && (
        <Action onPress={capture.addPoint}>{tr("Add route point")}</Action>
      )}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Field
          label={tr("Full route fare (ETB)")}
          value={form.fareMin}
          editable={editable}
          keyboardType="decimal-pad"
          onChangeText={(value) => update("fareMin", value)}
        />
        <Field
          label={tr("Maximum fare")}
          value={form.fareMax}
          editable={editable}
          keyboardType="decimal-pad"
          onChangeText={(value) => update("fareMax", value)}
        />
      </View>
      <SegmentFares
        entries={form.segmentFares}
        editable={editable}
        change={(entries) => update("segmentFares", entries)}
      />
      <Text style={{ color: palette.foreground, fontWeight: "700" }}>
        {tr("Usual service hours")}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {week.map((day) => (
          <Action
            key={day}
            selected={form.days.includes(day)}
            disabled={!editable}
            onPress={() =>
              update(
                "days",
                form.days.includes(day)
                  ? form.days.filter((value) => value !== day)
                  : [...form.days, day],
              )
            }
          >
            {day}
          </Action>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Field
          label={tr("Opens (HH:MM)")}
          value={form.opens}
          editable={editable}
          maxLength={5}
          onChangeText={(value) => update("opens", value)}
        />
        <Field
          label={tr("Closes (HH:MM)")}
          value={form.closes}
          editable={editable}
          maxLength={5}
          onChangeText={(value) => update("closes", value)}
        />
      </View>
      <Field
        label={tr("Guider notes")}
        value={form.notes}
        editable={editable}
        multiline
        maxLength={1500}
        onChangeText={(value) => update("notes", value)}
      />
      <Text style={{ color: palette.foreground, fontWeight: "700" }}>
        {tr("Terminal photo")}
      </Text>
      {capture.photoUri ? (
        <Image
          source={{ uri: capture.photoUri }}
          accessibilityLabel={tr("Selected terminal photo")}
          style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: 10 }}
        />
      ) : capture.photoId ? (
        <Text style={{ color: palette.muted }}>{tr("Photo attached")}</Text>
      ) : null}
      {editable && (
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Action onPress={() => void capture.choosePhoto("camera")}>
            {tr("Take photo")}
          </Action>
          <Action onPress={() => void capture.choosePhoto("library")}>
            {tr("Choose photo")}
          </Action>
        </View>
      )}
      {error ? (
        <Text accessibilityRole="alert" style={{ color: palette.error }}>
          {error}
        </Text>
      ) : null}
      {message ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: palette.primary }}
        >
          {tr(message)}
        </Text>
      ) : null}
      {!readOnly && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <Action
            disabled={busy || capture.recording}
            onPress={() => void capture.save(false)}
          >
            {tr("Save draft")}
          </Action>
          <Action
            disabled={busy || capture.recording}
            strong
            onPress={() => void capture.save(true)}
          >
            {busy ? tr("Saving…") : tr("Submit for review")}
          </Action>
        </View>
      )}
    </ScrollView>
  );
}
