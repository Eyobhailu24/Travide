import { useStrings } from "../../i18n/strings";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useEffect, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import { request, uploadTerminalPhoto } from "../../api/client";
import type { Page } from "../../api/contracts";
import { useSession } from "../../session/session-provider";
import { usePalette } from "../../styles/theme";

type Revision = {
  id: string;
  terminal_id: string;
  name: string;
  latitude: number;
  longitude: number;
  subcity: string;
  landmark: string;
  photo_id: string;
  status: string;
  version: number;
  review_note?: string;
};
const blank = {
  name: "",
  subcity: "",
  landmark: "",
  latitude: "",
  longitude: "",
};

export function TerminalCapture() {
  const { t: tr, locale: uiLocale } = useStrings();

  const palette = usePalette();
  const { session } = useSession();
  const token = session?.token ?? "";
  const [form, setForm] = useState(blank);
  const [photo, setPhoto] = useState("");
  const [rows, setRows] = useState<Revision[]>([]);
  const [selected, setSelected] = useState<Revision>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = () =>
    request<Page<Revision>>("/terminal-revisions", { token }).then((page) =>
      setRows(page.items),
    );
  useEffect(() => {
    void request<Page<Revision>>("/terminal-revisions", { token })
      .then((page) => setRows(page.items))
      .catch((failure) => setError(failure.message));
  }, [token]);

  async function action(run: () => Promise<void>) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await run();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  function gps() {
    return action(async () => {
      if (!(await Location.requestForegroundPermissionsAsync()).granted)
        throw new Error("Allow location or enter coordinates.");
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      setForm((previous) => ({
        ...previous,
        latitude: coords.latitude.toFixed(6),
        longitude: coords.longitude.toFixed(6),
      }));
    });
  }
  function choose(camera: boolean) {
    return action(async () => {
      if (
        camera &&
        !(await ImagePicker.requestCameraPermissionsAsync()).granted
      )
        throw new Error("Allow camera access or choose a photo.");
      const result = await (camera
        ? ImagePicker.launchCameraAsync({ mediaTypes: ["images"] })
        : ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] }));
      if (result.canceled) return;
      const image = result.assets[0];
      const editor = ImageManipulator.manipulate(image.uri);
      if (Math.max(image.width, image.height) > 1600)
        editor.resize(
          image.width > image.height ? { width: 1600 } : { height: 1600 },
        );
      setPhoto(
        (
          await (
            await editor.renderAsync()
          ).saveAsync({ compress: 0.78, format: SaveFormat.JPEG })
        ).uri,
      );
    });
  }
  function save() {
    return action(async () => {
      if (
        !form.latitude.trim() ||
        !form.longitude.trim() ||
        !Number.isFinite(Number(form.latitude)) ||
        !Number.isFinite(Number(form.longitude))
      )
        throw new Error("Enter a valid terminal position.");
      const photoId = photo
        ? (await uploadTerminalPhoto(photo, token)).id
        : selected?.photo_id;
      if (!photoId) throw new Error("Add a terminal photo.");
      const body = {
        ...form,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        photo_id: photoId,
      };
      const revision =
        selected && selected.status !== "approved"
          ? await request<Revision>(`/terminal-revisions/${selected.id}`, {
              token,
              method: "PATCH",
              body: { ...body, version: selected.version },
            })
          : await request<Revision>(
              selected
                ? `/terminals/${selected.terminal_id}/revisions`
                : "/terminals",
              { token, method: "POST", body },
            );
      setSelected(revision);
      setPhoto("");
      const submitted = await request<Revision>(
        `/terminal-revisions/${revision.id}/submit`,
        { token, method: "POST", body: { version: revision.version } },
      );
      setSelected(submitted);
      setMessage("Terminal submitted for review.");
      await load();
    });
  }
  const field = {
    color: palette.foreground,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    borderWidth: 0,
    borderRadius: 16,
    padding: 16,
    minHeight: 52,
  };
  const button = (label: string, run: () => unknown) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      onPress={() => void run()}
      style={{ padding: 5 }}
    >
      <Text style={{ color: palette.primary, fontWeight: "700" }}>
        {tr(label)}
      </Text>
    </Pressable>
  );
  const editable = selected?.status !== "pending";
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 18, gap: 10 }}
    >
      {button("New terminal", () => {
        setSelected(undefined);
        setForm(blank);
        setPhoto("");
      })}
      {rows.map((item) => (
        <Pressable
          key={item.id}
          onPress={() => {
            setSelected(item);
            setPhoto("");
            setForm({
              name: item.name,
              subcity: item.subcity,
              landmark: item.landmark,
              latitude: String(item.latitude),
              longitude: String(item.longitude),
            });
          }}
          style={field}
        >
          <Text style={{ color: palette.foreground }}>
            {item.name} · {tr(item.status.replaceAll("_", " "))}
          </Text>
        </Pressable>
      ))}
      {selected?.review_note && (
        <Text style={{ color: palette.muted }}>{selected.review_note}</Text>
      )}
      {editable && (
        <>
          {(Object.keys(blank) as (keyof typeof blank)[]).map((key) => (
            <TextInput
              key={key}
              style={field}
              aria-label={key}
              placeholder={key}
              placeholderTextColor={palette.muted}
              value={form[key]}
              onChangeText={(value) => setForm({ ...form, [key]: value })}
            />
          ))}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
            {button("Use GPS", gps)}
            {button("Take photo", () => choose(true))}
            {button("Choose photo", () => choose(false))}
          </View>
          {photo && (
            <Image
              source={{ uri: photo }}
              accessibilityLabel={tr("Terminal photo")}
              style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: 9 }}
            />
          )}
          {button("Submit terminal", save)}
        </>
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
