import { Children, createContext, forwardRef, isValidElement, useCallback, useContext, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import type { Layer, Map as LeafletMap } from "leaflet";
import type { StyleSpecification } from "maplibre-gl";
import { baseStyleUrl, createFriendsMapStyle, mapAttribution } from "../utils/webMapStyle";
import type { MapViewProps, MapMarkerProps as MarkerProps, Region } from "react-native-maps";
import { GoogleLocalMap, GoogleLocalMapContext, type WebMapHandle } from "./GoogleLocalMap.web";
import { getLocalMapsKey } from "../utils/googleMapsLocal";
import { mapMarkerColor } from "../utils/mapMeetupPresentation";
import "leaflet/dist/leaflet.css";
import "maplibre-gl/dist/maplibre-gl.css";

type MapContextValue = { map: LeafletMap; library: typeof import("leaflet") };
const MapContext = createContext<MapContextValue | null>(null);
function zoomFor(region: Region) { return Math.max(3, Math.min(18, Math.log2(360 / Math.max(region.longitudeDelta, 0.001)))); }

const LeafletMapView = forwardRef<WebMapHandle, MapViewProps>(function LeafletMapView(props, ref) {
  const element = useRef<HTMLDivElement>(null);
  const instance = useRef<LeafletMap | null>(null);
  const currentProps = useRef(props);
  currentProps.current = props;
  const [context, setContext] = useState<MapContextValue | null>(null);
  useImperativeHandle(ref, () => ({
    animateToRegion(region) { instance.current?.setView([region.latitude, region.longitude], zoomFor(region), { animate: true }); },
    fitToCoordinates(coordinates, options) {
      if (!coordinates.length) return;
      const padding = options?.edgePadding;
      instance.current?.fitBounds(coordinates.map((point) => [point.latitude, point.longitude] as [number, number]), { maxZoom: 15, paddingTopLeft: [padding?.left ?? 30, padding?.top ?? 30], paddingBottomRight: [padding?.right ?? 30, padding?.bottom ?? 30], animate: options?.animated ?? false });
    },
  }), []);
  useEffect(() => {
    let active = true;
    let observer: ResizeObserver | undefined;
    let vectorLayer: Layer | undefined;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    const styleRequest = new AbortController();
    void import("leaflet").then((library) => {
      if (!active || !element.current) return;
      const initial = currentProps.current.initialRegion ?? { latitude: -14.2, longitude: -51.9, latitudeDelta: 40, longitudeDelta: 40 };
      const map = library.map(element.current, { zoomControl: false, maxZoom: 19 }).setView([initial.latitude, initial.longitude], zoomFor(initial));
      const zoom = library.control.zoom({ position: "bottomleft" }).addTo(map);
      const zoomBox = zoom.getContainer();
      if (zoomBox) {
        zoomBox.style.marginBottom = "88px";
        zoomBox.style.marginLeft = "16px";
      }
      const container = element.current;
      container.dataset.basemap = "loading";
      const showFallback = () => {
        if (!active || container.dataset.basemap !== "loading") return;
        container.dataset.basemap = "raster";
        styleRequest.abort();
        if (fallbackTimer) clearTimeout(fallbackTimer);
        if (vectorLayer) {
          try { map.removeLayer(vectorLayer); }
          catch { container.querySelector(".leaflet-gl-layer")?.remove(); }
          vectorLayer = undefined;
        }
        library.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
      };

      fallbackTimer = setTimeout(showFallback, 10000);
      void Promise.all([
        import("@maplibre/maplibre-gl-leaflet"),
        fetch(baseStyleUrl, { signal: styleRequest.signal }).then(async (response) => {
          if (!response.ok) throw new Error("Não foi possível carregar o estilo do mapa.");
          return createFriendsMapStyle(await response.json() as StyleSpecification);
        }),
      ]).then(([{ maplibreGL }, style]) => {
        if (!active || container.dataset.basemap !== "loading") return;
        if (fallbackTimer) clearTimeout(fallbackTimer);
        fallbackTimer = setTimeout(showFallback, 18000);
        const gl = maplibreGL({ style, attributionControl: false, interactive: false });
        vectorLayer = gl;
        gl.addTo(map);
        gl.getMaplibreMap().once("load", () => {
          if (!active || container.dataset.basemap !== "loading") return;
          container.dataset.basemap = "vector";
          map.attributionControl.addAttribution(mapAttribution);
          if (fallbackTimer) clearTimeout(fallbackTimer);
        });
      }).catch(showFallback);

      map.on("click", (event) => currentProps.current.onPress?.({ nativeEvent: { coordinate: { latitude: event.latlng.lat, longitude: event.latlng.lng } } } as Parameters<NonNullable<MapViewProps["onPress"]>>[0]));
      map.on("moveend", () => {
        const center = map.getCenter();
        const bounds = map.getBounds();
        currentProps.current.onRegionChangeComplete?.({ latitude: center.lat, longitude: center.lng, latitudeDelta: bounds.getNorth() - bounds.getSouth(), longitudeDelta: bounds.getEast() - bounds.getWest() }, { isGesture: true });
      });
      instance.current = map;
      observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(element.current);
      setContext({ map, library });
      currentProps.current.onMapReady?.({ nativeEvent: {} } as Parameters<NonNullable<MapViewProps["onMapReady"]>>[0]);
    });
    return () => {
      active = false;
      styleRequest.abort();
      if (fallbackTimer) clearTimeout(fallbackTimer);
      observer?.disconnect();
      instance.current?.remove();
      instance.current = null;
    };
  }, []);
  return <View style={[{ overflow: "hidden", position: "relative" }, props.style]}>
    <div ref={element} aria-label="Mapa dos encontros" style={{ position: "absolute", inset: 0, zIndex: 0, background: "#F4F6F5" }} />
    <MapContext.Provider value={context}>{props.children}</MapContext.Provider>
  </View>;
});

export function Callout(_props: { children?: ReactNode }) { return null; }

function markerText(children: ReactNode): string {
  return Children.toArray(children).map((child) => {
    if (typeof child === "string" || typeof child === "number") return String(child);
    if (isValidElement<{ children?: ReactNode }>(child) && child.type !== Callout) return markerText(child.props.children);
    return "";
  }).join("");
}

export function Marker(props: MarkerProps) {
  const context = useContext(MapContext);
  const googleContext = useContext(GoogleLocalMapContext);
  const currentProps = useRef(props);
  currentProps.current = props;
  const emoji = markerText(props.children) || "📍";
  const color = mapMarkerColor(props.pinColor);
  useEffect(() => {
    if (!context) return;
    const icon = document.createElement("div");
    icon.textContent = emoji;
    Object.assign(icon.style, { width: "42px", height: "42px", borderRadius: "50%", background: color, border: "2px solid #276329", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "26px", boxShadow: "0 3px 10px #0003" });
    const marker = context.library.marker([props.coordinate.latitude, props.coordinate.longitude], { title: props.title ?? emoji, draggable: props.draggable, icon: context.library.divIcon({ html: icon, className: "friendzone-pin", iconSize: [46, 46], iconAnchor: [23, 23] }) }).addTo(context.map);
    marker.on("click", () => currentProps.current.onPress?.({ nativeEvent: { coordinate: currentProps.current.coordinate }, stopPropagation() {} } as Parameters<NonNullable<MarkerProps["onPress"]>>[0]));
    marker.on("dragend", () => { const point = marker.getLatLng(); currentProps.current.onDragEnd?.({ nativeEvent: { coordinate: { latitude: point.lat, longitude: point.lng } } } as Parameters<NonNullable<MarkerProps["onDragEnd"]>>[0]); });
    return () => { marker.remove(); };
  }, [context, props.coordinate.latitude, props.coordinate.longitude, props.title, props.draggable, emoji, color]);
  useEffect(() => {
    if (!googleContext) return;
    const position = { lat: props.coordinate.latitude, lng: props.coordinate.longitude };
    const marker = new googleContext.Marker({
      map: googleContext.map,
      position,
      title: props.title ?? emoji,
      draggable: props.draggable ?? false,
      clickable: Boolean(currentProps.current.onPress),
      label: { text: emoji, fontSize: "22px", color: "#153728" },
      icon: { path: google.maps.SymbolPath.CIRCLE, scale: 19, fillColor: color, fillOpacity: 1, strokeWeight: 2, strokeColor: "#276329" },
    });
    const click = marker.addListener("click", (event: google.maps.MapMouseEvent) => currentProps.current.onPress?.({ nativeEvent: { coordinate: currentProps.current.coordinate }, stopPropagation: () => event.stop() } as Parameters<NonNullable<MarkerProps["onPress"]>>[0]));
    const drag = marker.addListener("dragend", (event: google.maps.MapMouseEvent) => {
      const point = event.latLng;
      if (!point) return;
      currentProps.current.onDragEnd?.({ nativeEvent: { coordinate: { latitude: point.lat(), longitude: point.lng() } } } as Parameters<NonNullable<MarkerProps["onDragEnd"]>>[0]);
    });
    return () => { click.remove(); drag.remove(); marker.setMap(null); };
  }, [googleContext, props.coordinate.latitude, props.coordinate.longitude, props.title, props.draggable, emoji, color]);
  return null;
}

const browserKey = __DEV__ ? process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY : undefined;

const AppMap = forwardRef<WebMapHandle, MapViewProps>(function AppMap(props, ref) {
  const [localKey, setLocalKey] = useState<string | undefined>(undefined);
  const [environmentReady, setEnvironmentReady] = useState(!browserKey);
  const [failed, setFailed] = useState(false);
  const onProviderFailure = useCallback(() => setFailed(true), []);
  useEffect(() => {
    setLocalKey(getLocalMapsKey(window.location.hostname, browserKey));
    setEnvironmentReady(true);
  }, []);
  if (!environmentReady) return <View style={props.style} />;
  if (localKey && !failed) return <GoogleLocalMap {...props} ref={ref} apiKey={localKey} onProviderFailure={onProviderFailure} />;
  return <LeafletMapView {...props} ref={ref} />;
});

export default AppMap;
