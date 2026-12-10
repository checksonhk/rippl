"use client";

import { useCallback, useEffect, useState } from "react";
import { isMockMode } from "@/lib/api";
import type { Coordinates } from "@/lib/types";

export const KING_WEST_TORONTO: Coordinates = {
  lat: 43.648983,
  lng: -79.393927,
};

export type GeolocationStatus =
  | "loading"
  | "ready"
  | "denied"
  | "unsupported"
  | "error";

export interface UseGeolocationResult {
  coords: Coordinates | null;
  status: GeolocationStatus;
  errorMessage: string | null;
  isDevLocation: boolean;
  canUseDevLocation: boolean;
  requestLocation: () => void;
  useTorontoDevLocation: () => void;
}

export function useGeolocation(): UseGeolocationResult {
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [status, setStatus] = useState<GeolocationStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDevLocation, setIsDevLocation] = useState(false);
  const [canUseDevLocation, setCanUseDevLocation] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const host = window.location.hostname;
    const local =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      process.env.NODE_ENV !== "production" ||
      isMockMode();
    setCanUseDevLocation(local);
  }, []);

  const requestLocation = useCallback(() => {
    if (typeof window === "undefined") return;

    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      setErrorMessage(
        "Your browser does not support GPS location. Open Rippl on your phone to anchor to your building."
      );
      return;
    }

    setStatus("loading");
    setErrorMessage(null);
    setIsDevLocation(false);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setStatus("ready");
        setErrorMessage(null);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setStatus("denied");
          setErrorMessage(
            "Location access was declined. Rippl uses your GPS only to show circles within 200m of your building."
          );
        } else if (err.code === err.TIMEOUT) {
          setStatus("error");
          setErrorMessage(
            "GPS took too long to respond. Step near a window or tap retry."
          );
        } else {
          setStatus("error");
          setErrorMessage(
            "We couldn't get a GPS fix right now. Please check location settings and retry."
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 60000,
      }
    );
  }, []);

  useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  const useTorontoDevLocation = useCallback(() => {
    setCoords(KING_WEST_TORONTO);
    setIsDevLocation(true);
    setStatus("ready");
    setErrorMessage(null);
  }, []);

  return {
    coords,
    status,
    errorMessage,
    isDevLocation,
    canUseDevLocation,
    requestLocation,
    useTorontoDevLocation,
  };
}
