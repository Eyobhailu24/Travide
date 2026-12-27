import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";

import { uploadTerminalPhoto } from "../../../api/client";
import type { Coordinate, Revision } from "../../../api/contracts";
import type { BoardingLocation } from "../../../api/journeys";
import { readRevision, saveRevision, submitRevision } from "../../../api/routes";
import { type CaptureForm, type PointField, draftFromForm, emptyPoint, formFromRevision } from "../form-data";

export function useCaptureRoute(token: string, revisionId?: string) {
  const [revision, setRevision] = useState<Revision>();
  const [form, setForm] = useState<CaptureForm>(() => formFromRevision());
  const [anchor, setAnchor] = useState(0);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoId, setPhotoId] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(revisionId));
  const [busy, setBusy] = useState(false);
  const [revising, setRevising] = useState(false);
  const saving = useRef(false);
  const tracking = useRef<Location.LocationSubscription | null>(null);
  const mounted = useRef(true);
  const trackingGeneration = useRef(0);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; trackingGeneration.current++; tracking.current?.remove(); tracking.current = null; };
  }, []);

  useEffect(() => {
    if (!revisionId) return;
    let active = true;
    readRevision(token, revisionId).then((item) => {
      if (!active) return;
      setRevision(item);
      setForm(formFromRevision(item));
      setPhotoId(item.photo_id);
    }).catch((failure) => { if (active) setError(failure.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, revisionId]);

  function update<K extends keyof CaptureForm>(key: K, value: CaptureForm[K]) {
    setMessage("");
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  function updatePoint(index: number, fields: Partial<PointField>) {
    setMessage("");
    setForm((previous) => ({ ...previous, points: previous.points.map((point, i) => i === index ? { ...point, ...fields } : point) }));
  }

  function useSavedPoint(index: number, point: BoardingLocation) {
    setMessage("");
    setForm((previous) => ({ ...previous,
      terminal: index === 0 ? point.name : previous.terminal,
      destination: index === previous.points.length - 1 ? point.name : previous.destination,
      points: previous.points.map((current, i) => i !== index ? current : {
        kind: point.kind, name: point.name, landmark: point.landmark, road_side: point.road_side,
        latitude: String(point.latitude), longitude: String(point.longitude), boarding_location_id: point.id,
      }),
    }));
  }

  function placePoint(position: Coordinate, index = anchor) {
    updatePoint(index, { latitude: position.latitude.toFixed(6), longitude: position.longitude.toFixed(6), boarding_location_id: null });
  }

  function addPoint() {
    const index = form.points.length - 1;
    const display = index + 1;
    const shift = (value: string) => Number(value) >= display ? String(Number(value) + 1) : value;
    setForm((previous) => ({ ...previous,
      points: [...previous.points.slice(0, index), emptyPoint("waypoint"), previous.points[index]],
      segmentFares: previous.segmentFares.map((fare) => ({ ...fare, board: shift(fare.board), exit: shift(fare.exit) })),
    }));
    setAnchor(index);
  }

  function removePoint(index: number) {
    const display = index + 1;
    const shift = (value: string) => Number(value) > display ? String(Number(value) - 1) : value;
    setForm((previous) => ({ ...previous, points: previous.points.filter((_, position) => position !== index),
      segmentFares: previous.segmentFares.filter((fare) => ![Number(fare.board), Number(fare.exit)].includes(display))
        .map((fare) => ({ ...fare, board: shift(fare.board), exit: shift(fare.exit) })),
    }));
    setAnchor(0);
  }

  async function useGps(index: number) {
    setError("");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error("Allow location access or enter coordinates manually.");
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      placePoint(position.coords, index);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Couldn't read your location."); }
  }

  function stopRecording() {
    trackingGeneration.current++;
    tracking.current?.remove();
    tracking.current = null;
    setRecording(false);
  }

  async function startRecording() {
    if (recording) return;
    const generation = ++trackingGeneration.current;
    setRecording(true);
    setError("");
    try {
      if (!(await Location.requestForegroundPermissionsAsync()).granted) throw new Error("Allow location access to record the route.");
      let first = true;
      const subscription = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 20 }, ({ coords }) => {
        if (!mounted.current || trackingGeneration.current !== generation || (coords.accuracy !== null && coords.accuracy > 45)) return;
        const originFix = first;
        first = false;
        setForm((previous) => {
          const latitude = coords.latitude.toFixed(6);
          const longitude = coords.longitude.toFixed(6);
          if (originFix && !previous.points[0].latitude) {
            return { ...previous, points: [{ ...previous.points[0], latitude, longitude }, ...previous.points.slice(1)] };
          }
          const replaceAt = previous.points.length - 1;
          const last = previous.points[replaceAt - 1];
          if (previous.points.length >= 300 || (last.latitude === latitude && last.longitude === longitude)) return previous;
          const shift = (value: string) => Number(value) >= replaceAt + 1 ? String(Number(value) + 1) : value;
          return { ...previous, points: [...previous.points.slice(0, replaceAt), { ...emptyPoint("waypoint"), latitude, longitude }, previous.points[replaceAt]],
            segmentFares: previous.segmentFares.map((fare) => ({ ...fare, board: shift(fare.board), exit: shift(fare.exit) })) };
        });
      });
      if (!mounted.current || trackingGeneration.current !== generation) subscription.remove();
      else tracking.current = subscription;
    } catch (failure) {
      if (mounted.current && trackingGeneration.current === generation) { setRecording(false); setError(failure instanceof Error ? failure.message : "GPS recording is unavailable."); }
    }
  }

  async function choosePhoto(source: "camera" | "library") {
    setError("");
    try {
      if (source === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        throw new Error("Allow camera access or choose an existing photo.");
      }
      const result = await (source === "camera" ? ImagePicker.launchCameraAsync({ mediaTypes: ["images"] }) :
        ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] }));
      if (result.canceled) return;
      const photo = result.assets[0];
      const editor = ImageManipulator.manipulate(photo.uri);
      if (Math.max(photo.width, photo.height) > 1600) {
        editor.resize(photo.height > photo.width ? { height: 1600 } : { width: 1600 });
      }
      const rendered = await editor.renderAsync();
      const scaled = await rendered.saveAsync({ compress: .78, format: SaveFormat.JPEG });
      setPhotoUri(scaled.uri);
      setPhotoId(null);
      setMessage("");
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Couldn't open the photo."); }
  }

  async function save(submit: boolean) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const body = draftFromForm(form, photoId, revision);
      if (submit && !photoId && !photoUri) throw new Error("Add a clear terminal photo before submitting.");
      if (photoUri && !photoId) {
        const asset = await uploadTerminalPhoto(photoUri, token);
        body.photo_id = asset.id;
        setPhotoId(asset.id);
      }
      const saved = await saveRevision(token, body, revision, revising);
      setRevision(saved);
      setRevising(false);
      if (submit) setRevision(await submitRevision(token, saved));
      setMessage(submit ? "Submitted for review." : "Draft saved.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn't save the route.");
    } finally { saving.current = false; setBusy(false); }
  }

  function beginRevision() {
    setError("");
    setMessage("");
    setRevising(true);
  }

  const readOnly = Boolean(revisionId && !revision) || Boolean(!revising && revision && !["draft", "changes_requested"].includes(revision.status));
  return { form, revision, anchor, setAnchor, update, updatePoint, useSavedPoint, placePoint, addPoint, removePoint, useGps,
    recording, startRecording, stopRecording,
    photoUri, photoId, choosePhoto, save, beginRevision, revising, loading, busy, readOnly, error, message };
}
