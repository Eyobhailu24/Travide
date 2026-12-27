import { useStrings } from "../../../i18n/strings";
import { Text, View } from "react-native";

import type { PointKind } from "../../../api/contracts";
import type { BoardingLocation } from "../../../api/journeys";
import { usePalette } from "../../../styles/theme";
import type { PointField } from "../form-data";
import { Action, Field } from "./controls";
import { SavedStopPicker } from "./saved-stop-picker";

const boardingKinds: { kind: PointKind; label: string }[] = [
  { kind: "waypoint", label: "Waypoint" },
  { kind: "designated_stop", label: "Designated stop" },
  { kind: "roadside", label: "Roadside pickup" },
];
const destinationKinds: { kind: PointKind; label: string }[] = [
  { kind: "terminal", label: "Terminal" },
  { kind: "designated_stop", label: "Designated stop" },
  { kind: "roadside", label: "Roadside drop-off" },
];

export function PointEditor({
  point,
  index,
  count,
  active,
  readOnly,
  bus,
  select,
  update,
  gps,
  remove,
  token,
  reuse,
}: {
  point: PointField;
  index: number;
  count: number;
  active: boolean;
  readOnly: boolean;
  bus: boolean;
  select: () => void;
  update: (fields: Partial<PointField>) => void;
  gps: () => void;
  remove: () => void;
  token: string;
  reuse: (location: BoardingLocation) => void;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const palette = usePalette();
  const end = index === count - 1;
  const middle = index !== 0 && !end;
  const title =
    index === 0
      ? "Starting terminal"
      : end
        ? "Destination point"
        : "Route point";
  return (
    <View
      style={{
        padding: 12,
        gap: 9,
        borderWidth: 1,
        borderRadius: 10,
        borderColor: active ? palette.primary : palette.border,
      }}
    >
      <Text style={{ fontWeight: "700", color: palette.foreground }}>
        {index + 1}. {tr(title)}
      </Text>
      {point.boarding_location_id && (
        <Text style={{ color: palette.muted }}>
          {tr("Linked to a saved boarding point")}
        </Text>
      )}
      {index > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {(end ? destinationKinds : boardingKinds)
            .filter(({ kind }) => !bus || kind !== "roadside")
            .map(({ kind, label }) => (
              <Action
                key={kind}
                selected={point.kind === kind}
                disabled={readOnly}
                onPress={() => {
                  if (point.kind !== kind)
                    update({
                      kind,
                      road_side: null,
                      boarding_location_id: null,
                    });
                }}
              >
                {tr(label)}
              </Action>
            ))}
        </View>
      )}
      {bus && point.kind === "roadside" && (
        <Text style={{ color: palette.error }}>
          {tr("Choose a valid stop type for this bus route.")}
        </Text>
      )}
      {middle && point.kind !== "waypoint" && (
        <Field
          label={tr("Stop name")}
          value={point.name}
          editable={!readOnly}
          maxLength={120}
          onChangeText={(name) => update({ name })}
        />
      )}
      {point.kind === "roadside" && (
        <>
          <Field
            label={tr("Landmark")}
            value={point.landmark}
            editable={!readOnly}
            maxLength={200}
            onChangeText={(landmark) => update({ landmark })}
          />
          <View style={{ flexDirection: "row", gap: 7 }}>
            <Action
              selected={point.road_side === "left"}
              disabled={readOnly}
              onPress={() => {
                if (point.road_side !== "left")
                  update({ road_side: "left", boarding_location_id: null });
              }}
            >
              {tr("Left side")}
            </Action>
            <Action
              selected={point.road_side === "right"}
              disabled={readOnly}
              onPress={() => {
                if (point.road_side !== "right")
                  update({ road_side: "right", boarding_location_id: null });
              }}
            >
              {tr("Right side")}
            </Action>
          </View>
        </>
      )}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Field
          label={tr("Latitude")}
          value={point.latitude}
          editable={!readOnly}
          autoCorrect={false}
          onChangeText={(latitude) =>
            update({ latitude, boarding_location_id: null })
          }
          maxLength={18}
        />
        <Field
          label={tr("Longitude")}
          value={point.longitude}
          editable={!readOnly}
          autoCorrect={false}
          onChangeText={(longitude) =>
            update({ longitude, boarding_location_id: null })
          }
          maxLength={18}
        />
      </View>
      {!readOnly && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          <Action onPress={select} selected={active}>
            {tr("Select point")}
          </Action>
          <Action onPress={gps}>{tr("Use GPS")}</Action>
          {middle && <Action onPress={remove}>{tr("Remove")}</Action>}
        </View>
      )}
      {!readOnly && (
        <SavedStopPicker
          token={token}
          terminalOnly={index === 0}
          noRoadside={bus}
          select={reuse}
        />
      )}
    </View>
  );
}
