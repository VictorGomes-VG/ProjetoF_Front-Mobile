import { Children, createContext, forwardRef, isValidElement, useContext, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import type { Map as LeafletMap } from "leaflet";
import type { MapViewProps, MapMarkerProps as MarkerProps, Region, LatLng } from "react-native-maps";
import "leaflet/dist/leaflet.css";

type MapContextValue = { map: LeafletMap; library: typeof import("leaflet") };
const MapContext = createContext<MapContextValue | null>(null);
type Handle = { animateToRegion: (region: Region) => void; fitToCoordinates: (coordinates: LatLng[], options?: { edgePadding?: { top: number; bottom: number; left: number; right: number }; animated?: boolean }) => void };

function zoomFor(region: Region) { return Math.max(3, Math.min(18, Math.log2(360 / Math.max(region.longitudeDelta, 0.001)))); }

const AppMap = forwardRef<Handle, MapViewProps>(function AppMap(props, ref) {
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
    void import("leaflet").then((library) => {
      if (!active || !element.current) return;
      const initial = currentProps.current.initialRegion ?? { latitude: -14.2, longitude: -51.9, latitudeDelta: 40, longitudeDelta: 40 };
      const map = library.map(element.current, { zoomControl: false }).setView([initial.latitude, initial.longitude], zoomFor(initial));
      library.control.zoom({ position: "bottomright" }).addTo(map);
      library.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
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
    return () => { active = false; observer?.disconnect(); instance.current?.remove(); instance.current = null; };
  }, []);
  return <View style={[{ overflow: "hidden", position: "relative" }, props.style]}>
    <div ref={element} aria-label="Mapa dos encontros" style={{ position: "absolute", inset: 0, zIndex: 0 }} />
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
  const currentProps = useRef(props);
  currentProps.current = props;
  const emoji = markerText(props.children) || "📍";
  useEffect(() => {
    if (!context) return;
    const icon = document.createElement("div");
    icon.textContent = emoji;
    Object.assign(icon.style, { width: "42px", height: "42px", borderRadius: "50%", background: "white", border: "2px solid #0F274D", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "26px", boxShadow: "0 3px 10px #0003" });
    const marker = context.library.marker([props.coordinate.latitude, props.coordinate.longitude], { title: props.title ?? emoji, draggable: props.draggable, icon: context.library.divIcon({ html: icon, className: "friendzone-pin", iconSize: [46, 46], iconAnchor: [23, 23] }) }).addTo(context.map);
    marker.on("click", () => currentProps.current.onPress?.({ nativeEvent: { coordinate: currentProps.current.coordinate }, stopPropagation() {} } as Parameters<NonNullable<MarkerProps["onPress"]>>[0]));
    marker.on("dragend", () => { const point = marker.getLatLng(); currentProps.current.onDragEnd?.({ nativeEvent: { coordinate: { latitude: point.lat, longitude: point.lng } } } as Parameters<NonNullable<MarkerProps["onDragEnd"]>>[0]); });
    return () => { marker.remove(); };
  }, [context, props.coordinate.latitude, props.coordinate.longitude, props.title, props.draggable, emoji]);
  return null;
}

export default AppMap;
