import { useEffect, useRef, useState } from "react";
import type { Coordinate } from "../../../api/contracts";
import { mapAvailable } from "../../../config/maps";

export function usePinPicker() {
  const [presented, setPresented] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [pin, setPin] = useState<Coordinate>();
  const [loaded, setLoaded] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const currentAttempt = useRef(attempt);
  currentAttempt.current = attempt;
  useEffect(() => {
    if (!presented || !mapAvailable || loaded) return;
    const timer = setTimeout(() => setTimedOut(true), 15_000);
    return () => clearTimeout(timer);
  }, [presented, loaded, attempt]);

  function place(coordinate: Coordinate) {
    if (
      currentAttempt.current !== attempt ||
      !Number.isFinite(coordinate.latitude) ||
      !Number.isFinite(coordinate.longitude) ||
      Math.abs(coordinate.latitude) > 90 ||
      Math.abs(coordinate.longitude) > 180
    )
      return;
    setPin({ latitude: coordinate.latitude, longitude: coordinate.longitude });
  }
  function retry() {
    currentAttempt.current += 1;
    setPin(undefined);
    setLoaded(false);
    setTimedOut(false);
    setAttempt((value) => value + 1);
  }
  return {
    pin,
    loaded,
    timedOut,
    attempt,
    retry,
    place,
    canMount: mapAvailable && presented && size.width > 0 && size.height > 0,
    canSelect: mapAvailable && loaded && Boolean(pin),
    presented: () => setPresented(true),
    measured: (width: number, height: number) =>
      setSize((old) =>
        old.width === width && old.height === height ? old : { width, height },
      ),
    mapLoaded: () => {
      if (currentAttempt.current === attempt) {
        setLoaded(true);
        setTimedOut(false);
      }
    },
  };
}
