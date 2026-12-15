import { createContext, forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { View } from "react-native";
import type { LatLng, MapViewProps, Region } from "react-native-maps";

export type WebMapHandle = {
  animateToRegion: (region: Region) => void;
  fitToCoordinates: (coordinates: LatLng[], options?: {
    edgePadding?: { top: number; bottom: number; left: number; right: number };
    animated?: boolean;
  }) => void;
};

type GoogleContext = { map: google.maps.Map; Marker: typeof google.maps.Marker };
export const GoogleLocalMapContext = createContext<GoogleContext | null>(null);

const defaultRegion: Region = { latitude: -14.2, longitude: -51.9, latitudeDelta: 40, longitudeDelta: 40 };
const styles: google.maps.MapTypeStyle[] = [
  { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#F4F6F5" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#CBEEDB" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#D8E1E8" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#CBD5E3" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#C9E4EF" }] },
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
];

type Libraries = { Map: typeof google.maps.Map; Marker: typeof google.maps.Marker };
let mapsLoad: Promise<Libraries> | undefined;
let rejected = false;
const pendingAuthFailures = new Set<() => void>();
function loadLibraries(key: string) {
  if (!mapsLoad) {
    const browser = window as Window & { gm_authFailure?: () => void };
    const existingAuthFailure = browser.gm_authFailure;
    browser.gm_authFailure = () => {
      rejected = true;
      pendingAuthFailures.forEach((onFailure) => onFailure());
      existingAuthFailure?.();
    };
    mapsLoad = import("@googlemaps/js-api-loader").then(async ({ importLibrary, setOptions }) => {
      setOptions({ key, v: "weekly", language: "pt-BR", region: "BR" });
      const [maps, marker] = await Promise.all([importLibrary("maps"), importLibrary("marker")]);
      return { Map: maps.Map, Marker: marker.Marker };
    });
  }
  return mapsLoad;
}

function zoomFor(region: Region) {
  return Math.max(3, Math.min(18, Math.log2(360 / Math.max(region.longitudeDelta, 0.001))));
}

type Props = MapViewProps & { apiKey: string; onProviderFailure: () => void };
export const GoogleLocalMap = forwardRef<WebMapHandle, Props>(function GoogleLocalMap(props, ref) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [context, setContext] = useState<GoogleContext | null>(null);

  useImperativeHandle(ref, () => ({
    animateToRegion(region) {
      map.current?.panTo({ lat: region.latitude, lng: region.longitude });
      map.current?.setZoom(zoomFor(region));
    },
    fitToCoordinates(coordinates, opts) {
      const [first, ...rest] = coordinates;
      if (!map.current || !first) return;
      if (rest.length === 0) { map.current.panTo({ lat: first.latitude, lng: first.longitude }); return; }
      const bounds = new google.maps.LatLngBounds();
      for (const point of coordinates) bounds.extend({ lat: point.latitude, lng: point.longitude });
      map.current.fitBounds(bounds, opts?.edgePadding);
    },
  }), []);

  const { apiKey, onProviderFailure } = props;
  useEffect(() => {
    let active = true;
    const listeners: google.maps.MapsEventListener[] = [];
    const fail = () => {
      if (!active) return;
      active = false;
      clearTimeout(timer);
      onProviderFailure();
    };
    const timer = setTimeout(fail, 16000);
    pendingAuthFailures.add(fail);
    if (rejected) fail();
    else void loadLibraries(apiKey).then(({ Map, Marker }) => {
      if (!active || !host.current) return;
      const region = latest.current.initialRegion ?? defaultRegion;
      const instance = new Map(host.current, {
        center: { lat: region.latitude, lng: region.longitude },
        zoom: zoomFor(region),
        clickableIcons: false,
        disableDefaultUI: true,
        gestureHandling: "greedy",
        styles,
        backgroundColor: "#F4F6F5",
      });
      map.current = instance;
      listeners.push(google.maps.event.addListenerOnce(instance, "tilesloaded", () => {
        if (!active) return;
        clearTimeout(timer);
        setContext({ map: instance, Marker });
        latest.current.onMapReady?.({ nativeEvent: {} } as Parameters<NonNullable<MapViewProps["onMapReady"]>>[0]);
      }));
      listeners.push(instance.addListener("click", (ev: google.maps.MapMouseEvent) => {
        if (!ev.latLng) return;
        latest.current.onPress?.({ nativeEvent: { coordinate: { latitude: ev.latLng.lat(), longitude: ev.latLng.lng() } } } as Parameters<NonNullable<MapViewProps["onPress"]>>[0]);
      }));
      listeners.push(instance.addListener("idle", () => {
        const center = instance.getCenter();
        const bounds = instance.getBounds();
        if (!center || !bounds) return;
        const span = bounds.toSpan();
        latest.current.onRegionChangeComplete?.({ latitude: center.lat(), longitude: center.lng(), latitudeDelta: span.lat(), longitudeDelta: span.lng() }, { isGesture: true });
      }));
    }).catch(fail);
    return () => {
      active = false;
      pendingAuthFailures.delete(fail);
      clearTimeout(timer);
      listeners.forEach((listener) => listener.remove());
      map.current?.unbindAll();
      map.current = null;
    };
  }, [apiKey, onProviderFailure]);

  return <View style={[{ overflow: "hidden" }, props.style]}>
    <div ref={host} aria-label="Mapa dos encontros no Google Maps" data-provider={context ? "google" : "google-loading"} style={{ position: "absolute", inset: 0, background: "#F4F6F5" }} />
    <GoogleLocalMapContext.Provider value={context}>{props.children}</GoogleLocalMapContext.Provider>
  </View>;
});
