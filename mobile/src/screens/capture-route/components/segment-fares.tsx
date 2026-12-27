import { useStrings } from "../../../i18n/strings";
import { Text, View } from "react-native";

import { usePalette } from "../../../styles/theme";
import type { FareField } from "../form-data";
import { Action, Field } from "./controls";

export function SegmentFares({
  entries,
  editable,
  change,
}: {
  entries: FareField[];
  editable: boolean;
  change: (entries: FareField[]) => void;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const palette = usePalette();
  const update = (index: number, fields: Partial<FareField>) =>
    change(
      entries.map((entry, i) =>
        i === index ? { ...entry, ...fields } : entry,
      ),
    );
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: palette.foreground, fontWeight: "700" }}>
        {tr("Fares between points")}
      </Text>
      {entries.map((fare, index) => (
        <View
          key={index}
          style={{
            gap: 8,
            padding: 12,
            borderWidth: 1,
            borderColor: palette.border,
            borderRadius: 10,
          }}
        >
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Field
              label={tr("Board point #")}
              value={fare.board}
              editable={editable}
              keyboardType="number-pad"
              onChangeText={(board) => update(index, { board })}
            />
            <Field
              label={tr("Exit point #")}
              value={fare.exit}
              editable={editable}
              keyboardType="number-pad"
              onChangeText={(exit) => update(index, { exit })}
            />
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Field
              label={tr("Fare (ETB)")}
              value={fare.minimum}
              editable={editable}
              keyboardType="decimal-pad"
              onChangeText={(minimum) => update(index, { minimum })}
            />
            <Field
              label={tr("Maximum fare")}
              value={fare.maximum}
              editable={editable}
              keyboardType="decimal-pad"
              onChangeText={(maximum) => update(index, { maximum })}
            />
          </View>
          {editable && (
            <Action
              onPress={() => change(entries.filter((_, i) => i !== index))}
            >
              {tr("Remove segment fare")}
            </Action>
          )}
        </View>
      ))}
      {editable && entries.length < 100 && (
        <Action
          onPress={() =>
            change([
              ...entries,
              { board: "", exit: "", minimum: "", maximum: "" },
            ])
          }
        >
          {tr("Add segment fare")}
        </Action>
      )}
    </View>
  );
}
