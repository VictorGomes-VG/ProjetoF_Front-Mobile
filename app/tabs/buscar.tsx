import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Animated, Image, Linking, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import MapView, { Marker } from "../../src/components/AppMap";
import { router } from "expo-router";
import { loadDiscovery, useDiscovery } from "../data/discoveryStore";
import DiscoveryControls from "../components/DiscoveryControls";
import ScalePressable from "../components/ScalePressable";
import { useEntranceAnimation } from "../hooks/useEntranceAnimation";
import { useDiscoveryClock } from "../hooks/useDiscoveryClock";
import { discoveryDateRange, discoveryPeriods, localDateKey, matchesDiscoveryDate } from "../../src/utils/discoveryPeriod";
import { resetDiscoveryFilters, useDiscoveryFilter } from "../data/discoveryFilters";
import { type Encontro, type EncontroPreco, type EncontroTipo } from "../data/mockEncontros";
import { useUserLocation } from "../hooks/useUserLocation";
import { fetchEventPhotos } from "../services/friendZoneApi";
import { friendsZoneTheme, useThemeSettings } from "../theme";
import { googleMapsDirectionsUrl } from "../../src/utils/directions";
import { groupMapPoints } from "../../src/utils/mapClusters";
import { mapActionOrder, meetupDateLabel } from "../../src/utils/mapMeetupPresentation";
import type { Region } from "react-native-maps";

type TipoFiltro = "todos" | EncontroTipo;
type PrecoFiltro = "todos" | EncontroPreco;
type CalendarTarget = "inicio" | "fim";

const tipos: TipoFiltro[] = ["todos", "cafe", "esporte", "games", "musica", "networking"];
const precos: PrecoFiltro[] = ["todos", "gratis", "pago"];
const distanceOptionsKm = [2, 5, 10, 20, 50];
const friendMapStyle = [
  { elementType: "geometry", stylers: [{ color: "#f6f8f2" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#53635a" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#f6f8f2" }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#f6f8f2" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#e9efe4" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#dceecf" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#ffffff" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#dce3dc" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#65736a" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#e6ece7" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#cce8e4" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#598984" }] },
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
];
const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"];

const labelsTipo: Record<TipoFiltro, string> = {
  todos: "Todos",
  esporte: "Esporte",
  networking: "Networking",
  games: "Games",
  musica: "Música",
  cafe: "Café",
};

const labelsPreco: Record<PrecoFiltro, string> = {
  todos: "Qualquer preço",
  gratis: "Grátis",
  pago: "Pago",
};

const corPorTipo: Record<EncontroTipo, string> = {
  esporte: "#21A365",
  networking: "#F26B5E",
  games: "#B85FCF",
  musica: "#F97316",
  cafe: "#A56C43",
};

function parseIsoDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
}

function distanceInKm(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number }
) {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export default function Buscar() {
  useThemeSettings();
  const styles = createStyles();
  const mapControlsMotion = useEntranceAnimation({ duration: 360, distance: 10, scaleFrom: 1 });
  const discovery = useDiscovery();
  const { items: encontros, city: discoveryCity } = discovery;
  const map = useRef<MapView>(null);
  const [mapRegion, setMapRegion] = useState<Region>({ latitude: -23.5505, longitude: -46.6333, latitudeDelta: 0.18, longitudeDelta: 0.18 });
  const [clusterItems, setClusterItems] = useState<Encontro[]>([]);
  const fittedCity = useRef<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  useEffect(() => {
    if (!mapReady || encontros.length === 0 || fittedCity.current === discoveryCity) return;
    map.current?.fitToCoordinates(encontros.map((item) => ({ latitude: item.latitude, longitude: item.longitude })), { edgePadding: { top: 300, bottom: 100, left: 40, right: 40 }, animated: true });
    fittedCity.current = discoveryCity;
  }, [discoveryCity, encontros, mapReady]);
  const { location: userLocation } = useUserLocation();

  const [tipoFiltro, setTipoFiltro] = useDiscoveryFilter("tipoFiltro");
  const [precoFiltro, setPrecoFiltro] = useDiscoveryFilter("precoFiltro");
  const [apenasComVaga, setApenasComVaga] = useDiscoveryFilter("apenasComVaga");
  const [comunidadeFiltro, setComunidadeFiltro] = useDiscoveryFilter("comunidadeFiltro");
  const [cidadeFiltro, setCidadeFiltro] = useDiscoveryFilter("cidadeFiltro");
  const [periodoFiltro, setPeriodoFiltro] = useDiscoveryFilter("periodoFiltro");
  const discoveryNow = useDiscoveryClock();
  const [dataInicioFiltro, setDataInicioFiltro] = useDiscoveryFilter("dataInicioFiltro");
  const [dataFimFiltro, setDataFimFiltro] = useDiscoveryFilter("dataFimFiltro");
  const [distanciaMaxKm, setDistanciaMaxKm] = useDiscoveryFilter("distanciaMaxKm");
  const [busca, setBusca] = useState("");
  const [buscaAberta, setBuscaAberta] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selecionado = encontros.find((item) => item.id === selectedId) ?? null;
  const [painelExpandido, setPainelExpandido] = useState(false);
  const [fotosComErro, setFotosComErro] = useState<string[]>([]);
  const [fotosCompartilhadas, setFotosCompartilhadas] = useState<string[]>([]);
  useEffect(() => {
    let active = true; setFotosCompartilhadas([]); setFotosComErro([]);
    if (selecionado?.id) void fetchEventPhotos(selecionado.id).then((photos) => { if (active) setFotosCompartilhadas(photos); }).catch(() => {});
    return () => { active = false; };
  }, [selecionado?.id]);
  const { height: alturaTela, width: larguraTela } = useWindowDimensions();
  const fotosEncontro = selecionado ? Array.from(new Set([...fotosCompartilhadas, ...(selecionado.imagensUrls || []), ...(selecionado.imagemUrl?.startsWith("http") ? [selecionado.imagemUrl] : [])])).filter((url) => url.trim() && !fotosComErro.includes(url)) : [];
  const gestoPainel = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: (_, gesture) => Math.abs(gesture.dy) > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dy < -30 || gesture.vy < -0.5) setPainelExpandido(true);
      else if (gesture.dy > 30 || gesture.vy > 0.5) setPainelExpandido(false);
      else setPainelExpandido((atual) => !atual);
    },
  })).current;
  const [modalFiltroAberto, setModalFiltroAberto] = useState(false);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarTarget, setCalendarTarget] = useState<CalendarTarget>("inicio");
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const hoje = new Date();
    return new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  });

  const comunidadesDisponiveis = useMemo(
    () => Array.from(new Set(encontros.flatMap((item) => item.comunidadeTags))).sort(),
    [encontros]
  );
  const cidadesDisponiveis = useMemo(
    () => Array.from(new Set(encontros.map((item) => item.cidade))).sort(),
    [encontros]
  );

  const encontrosFiltrados = useMemo(() => {
    const texto = busca.trim().toLowerCase();
    const range = periodoFiltro === "upcoming"
      ? { from: dataInicioFiltro, to: dataFimFiltro }
      : discoveryDateRange(periodoFiltro, discoveryNow);
    return encontros.filter((encontro) => {
      if (!matchesDiscoveryDate(encontro, discoveryNow, range)) return false;
      const matchTipo = tipoFiltro === "todos" || encontro.tipo === tipoFiltro;
      const matchPreco = precoFiltro === "todos" || encontro.preco === precoFiltro;
      const matchComunidade =
        comunidadeFiltro.length === 0 ||
        encontro.comunidadeTags.some((tag) => comunidadeFiltro.includes(tag));
      const cidadeBusca = cidadeFiltro.trim().toLowerCase();
      const matchCidade =
        !cidadeBusca ||
        encontro.cidade.toLowerCase().includes(cidadeBusca) ||
        encontro.bairro.toLowerCase().includes(cidadeBusca);
      const distanciaEvento = userLocation ? distanceInKm(userLocation, {
        latitude: encontro.latitude,
        longitude: encontro.longitude,
      }) : null;
      const matchDistancia = distanciaMaxKm === null || (distanciaEvento !== null && distanciaEvento <= distanciaMaxKm);
      const matchBusca =
        !texto ||
        encontro.titulo.toLowerCase().includes(texto) ||
        encontro.bairro.toLowerCase().includes(texto) ||
        encontro.cidade.toLowerCase().includes(texto);
      const matchVaga = !apenasComVaga || encontro.participantes < encontro.capacidade;

      return (
        matchTipo &&
        matchPreco &&
        matchComunidade &&
        matchCidade &&
        matchDistancia &&
        matchBusca &&
        matchVaga
      );
    });
  }, [
    apenasComVaga,
    busca,
    cidadeFiltro,
    comunidadeFiltro,
    dataFimFiltro,
    dataInicioFiltro,
    discoveryNow,
    distanciaMaxKm,
    encontros,
    periodoFiltro,
    precoFiltro,
    tipoFiltro,
    userLocation,
  ]);

  const grupos = useMemo(() => groupMapPoints(encontrosFiltrados, mapRegion, larguraTela, alturaTela), [encontrosFiltrados, mapRegion, larguraTela, alturaTela]);
  useEffect(() => {
    if (selectedId && !encontrosFiltrados.some((item) => item.id === selectedId)) { setSelectedId(null); setPainelExpandido(false); }
  }, [encontrosFiltrados, selectedId]);

  async function openDirections() {
    if (!selecionado) return;
    const url = googleMapsDirectionsUrl(selecionado.latitude, selecionado.longitude);
    if (!url) { Alert.alert("Local indisponível", "Não foi possível identificar o local do encontro."); return; }
    try { await Linking.openURL(url); }
    catch { Alert.alert("Não foi possível abrir o Google Maps", "Verifique se há um navegador disponível no aparelho."); }
  }

  const hasCustomDates = Boolean(dataInicioFiltro || dataFimFiltro);
  const hasMoreResults = discovery.page < discovery.totalPages;
  const totalFiltrosAtivos =
    (tipoFiltro !== "todos" ? 1 : 0) +
    (precoFiltro !== "todos" ? 1 : 0) +
    (apenasComVaga ? 1 : 0) +
    (comunidadeFiltro.length > 0 ? 1 : 0) +
    (cidadeFiltro.trim() ? 1 : 0) +
    (periodoFiltro !== "upcoming" || dataInicioFiltro || dataFimFiltro ? 1 : 0) +
    (distanciaMaxKm !== null ? 1 : 0);

  const openCalendar = (target: CalendarTarget) => {
    setCalendarTarget(target);
    const existing = parseIsoDate(target === "inicio" ? dataInicioFiltro : dataFimFiltro);
    const base = existing || new Date();
    setCalendarMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    setCalendarVisible(true);
  };

  const pickDate = (day: number) => {
    const selected = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
    const iso = localDateKey(selected);
    if (calendarTarget === "inicio") {
      setDataInicioFiltro(iso);
    } else {
      setDataFimFiltro(iso);
    }
    setCalendarVisible(false);
  };

  const monthYearLabel = calendarMonth.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const firstWeekDay = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay();
  const daysInMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
  const calendarCells: (number | null)[] = [
    ...Array.from({ length: firstWeekDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (calendarCells.length % 7 !== 0) {
    calendarCells.push(null);
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={map}
        onMapReady={() => setMapReady(true)}
        onRegionChangeComplete={setMapRegion}
        customMapStyle={Platform.OS === "android" ? friendMapStyle : undefined}
        style={StyleSheet.absoluteFill}
        initialRegion={{
          latitude: -23.5505,
          longitude: -46.6333,
          latitudeDelta: 0.18,
          longitudeDelta: 0.18,
        }}
      >
        {userLocation && (
          <Marker coordinate={userLocation}>
            <View style={styles.userPinWrap}>
              <View style={styles.userPinInner} />
            </View>
          </Marker>
        )}
        {grupos.map((grupo) => grupo.items.length === 1 ? (() => { const encontro = grupo.items[0]; return (
          <Marker
            key={encontro.id}
            pinColor={corPorTipo[encontro.tipo]}
            title={encontro.titulo}
            coordinate={{ latitude: encontro.latitude, longitude: encontro.longitude }}
            onPress={(event) => { event.stopPropagation(); setSelectedId(encontro.id); setPainelExpandido(false); }}
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View style={styles.pinWrap}>
              <View style={[styles.customPin, { backgroundColor: corPorTipo[encontro.tipo] }]}>
                <Text style={{ fontSize: 19 }} accessibilityLabel={`${encontro.pinEmoji || "📍"} ${encontro.titulo}`}>{encontro.pinEmoji || "📍"}</Text>
              </View>
            </View>
          </Marker>
        ); })() : (
          <Marker key={`grupo-${grupo.key}`} coordinate={{ latitude: grupo.latitude, longitude: grupo.longitude }} anchor={{ x: 0.5, y: 0.5 }} onPress={(event) => {
            event.stopPropagation(); setSelectedId(null); setPainelExpandido(false);
            const samePoint = grupo.items.every((item) => item.latitude === grupo.items[0].latitude && item.longitude === grupo.items[0].longitude);
            if (samePoint || Math.max(mapRegion.latitudeDelta, mapRegion.longitudeDelta) < 0.001) setClusterItems(grupo.items);
            else map.current?.animateToRegion({ latitude: grupo.latitude, longitude: grupo.longitude, latitudeDelta: Math.max(mapRegion.latitudeDelta * 0.35, 0.0005), longitudeDelta: Math.max(mapRegion.longitudeDelta * 0.35, 0.0005) });
          }}>
            <View style={styles.pinWrap}>
              <View style={styles.clusterPin}><Text style={styles.clusterPinText} accessibilityLabel={`${grupo.items.length} encontros próximos`}>{grupo.items.length}</Text></View>
            </View>
          </Marker>
        ))}
      </MapView>

      <SafeAreaView pointerEvents="box-none" style={styles.overlay}>
        <Animated.View pointerEvents="box-none" style={[styles.mapTop, mapControlsMotion]}>
          <View pointerEvents="none" style={styles.mapBrand}>
            <View style={styles.mapBrandIcon}><Ionicons name="people" size={14} color="#153728" /></View>
            <Text accessibilityRole="header" style={styles.mapBrandTitle}>friendszone<Text style={styles.mapBrandDot}>.</Text></Text>
          </View>
          <View style={styles.mapSearchBar}>
            <Pressable accessibilityRole="button" accessibilityLabel={buscaAberta ? "Fechar busca" : "Abrir busca"} onPress={() => setBuscaAberta(!buscaAberta)} style={styles.searchIconButton}>
              <Ionicons name={buscaAberta ? "arrow-back" : "search"} size={22} color={friendsZoneTheme.colors.primary} />
            </Pressable>
            {buscaAberta ? <TextInput autoFocus accessibilityLabel="Buscar encontros" value={busca} onChangeText={setBusca} placeholder="Busque encontros ou bairros" placeholderTextColor={friendsZoneTheme.colors.textMuted} style={styles.mapSearchInput} /> : <Pressable accessibilityRole="button" accessibilityLabel="Buscar encontros" onPress={() => setBuscaAberta(true)} style={styles.mapSearchPrompt}><Text style={styles.mapSearchPlaceholder} numberOfLines={1}>{busca.trim() || (discoveryCity ? `Encontros em ${discoveryCity}` : "Encontre seu próximo encontro")}</Text></Pressable>}
            {busca.trim() ? <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" onPress={() => setBusca("")} style={styles.searchIconButton}><Ionicons name="close-circle" size={20} color={friendsZoneTheme.colors.textMuted} /></Pressable> : null}
            <Pressable accessibilityRole="button" accessibilityLabel="Abrir filtros" onPress={() => setModalFiltroAberto(true)} style={styles.searchIconButton}><Ionicons name="options-outline" size={22} color={friendsZoneTheme.colors.text} />{totalFiltrosAtivos > 0 ? <View style={styles.searchIndicator} /> : null}</Pressable>
          </View>
          {buscaAberta ? <View style={styles.discoveryPanel}><DiscoveryControls /></View> : null}
          <View style={styles.periodBar}>
            <ScrollView horizontal accessibilityLabel="Filtrar o mapa por data" showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.filterScroll} contentContainerStyle={styles.periodOptions}>
              {discoveryPeriods.map(({ value, label }) => {
                const selected = !hasCustomDates && periodoFiltro === value;
                return (
                  <ScalePressable key={value} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setPeriodoFiltro(value)} style={[styles.periodChip, selected && styles.quickChipActive]}>
                    <Text style={[styles.quickChipText, selected && styles.quickChipTextActive]}>{label}</Text>
                  </ScalePressable>
                );
              })}
            </ScrollView>
          </View>
          <ScrollView horizontal accessibilityLabel="Filtrar o mapa por categoria" showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.filterScroll} contentContainerStyle={styles.quickFilters}>
            {tipos.map((tipo) => <Pressable key={tipo} accessibilityRole="button" accessibilityState={{ selected: tipoFiltro === tipo }} onPress={() => setTipoFiltro(tipo)} style={[styles.quickChip, tipoFiltro === tipo && styles.categoryChipActive]}><Text style={[styles.quickChipText, tipoFiltro === tipo && styles.categoryChipTextActive]}>{labelsTipo[tipo]}</Text></Pressable>)}
            <Pressable accessibilityRole="button" accessibilityState={{ selected: distanciaMaxKm === 10 }} onPress={() => { if (distanciaMaxKm === 10) { setDistanciaMaxKm(null); return; } if (!userLocation) { Alert.alert("Localização indisponível", "Ative a localização para filtrar por distância."); return; } setDistanciaMaxKm(10); }} style={[styles.quickChip, distanciaMaxKm === 10 && styles.categoryChipActive]}><Text style={[styles.quickChipText, distanciaMaxKm === 10 && styles.categoryChipTextActive]}>Até 10 km</Text></Pressable>
          </ScrollView>
          {discovery.initialized && hasMoreResults ? <Pressable accessibilityRole="button" disabled={discovery.loading} onPress={() => void loadDiscovery(true)} style={styles.loadedNotice}><Text style={styles.loadedNoticeText}>{`${encontros.length} de ${discovery.totalItems} encontros carregados · ${discovery.loading ? "Carregando..." : "Carregar mais"}`}</Text></Pressable> : null}
          {!buscaAberta && discovery.error ? (
            <View style={styles.mapNotice}>
              <Ionicons name="cloud-offline-outline" size={20} color={friendsZoneTheme.colors.textMuted} />
              <Text accessibilityRole="alert" style={styles.noticeCopy}>Não deu pra carregar os encontros.</Text>
              <Pressable accessibilityRole="button" onPress={() => void loadDiscovery(discovery.failedMore)} style={styles.noticeButton}>
                <Text style={styles.noticeButtonText}>Tentar de novo</Text>
              </Pressable>
            </View>
          ) : !buscaAberta && discovery.loading && !discovery.initialized ? (
            <View style={styles.loadedNotice}><Text accessibilityLiveRegion="polite" style={styles.loadedNoticeText}>Buscando encontros…</Text></View>
          ) : !buscaAberta && discovery.initialized && !discovery.loading ? (
            encontrosFiltrados.length > 0 ? (
              <View pointerEvents="none" style={styles.loadedNotice}><Text accessibilityLiveRegion="polite" style={styles.loadedNoticeText}>{encontrosFiltrados.length === 1 ? "1 encontro no mapa" : `${encontrosFiltrados.length} encontros no mapa`}</Text></View>
            ) : (
              <View style={styles.mapNotice}>
                <Ionicons name="map-outline" size={20} color={friendsZoneTheme.colors.textMuted} />
                <Text accessibilityLiveRegion="polite" style={styles.noticeCopy}>{hasMoreResults ? "Nenhum resultado nos encontros carregados." : totalFiltrosAtivos > 0 || busca.trim() ? "Nada com esses filtros." : "Nenhum encontro por aqui ainda."}</Text>
                <Pressable accessibilityRole="button" onPress={() => {
                  if (totalFiltrosAtivos > 0 || busca.trim()) { resetDiscoveryFilters(); setBusca(""); }
                  else setBuscaAberta(true);
                }} style={styles.noticeButton}>
                  <Text style={styles.noticeButtonText}>{totalFiltrosAtivos > 0 || busca.trim() ? "Limpar filtros" : "Buscar cidade"}</Text>
                </Pressable>
              </View>
            )
          ) : null}
          {distanciaMaxKm !== null && !userLocation ? <Pressable accessibilityRole="button" accessibilityLabel="Remover filtro de distância" onPress={() => setDistanciaMaxKm(null)} style={styles.loadedNotice}><Text accessibilityRole="alert" style={styles.loadedNoticeText}>Localização indisponível · Remover distância</Text></Pressable> : null}
        </Animated.View>
      </SafeAreaView>
      {!selecionado && <View pointerEvents="box-none" style={styles.mapActions}>
        {userLocation ? <Pressable accessibilityRole="button" accessibilityLabel="Centralizar na minha localização" style={styles.mapAction} onPress={() => map.current?.animateToRegion({ ...userLocation, latitudeDelta: 0.04, longitudeDelta: 0.04 })}><Ionicons name="locate-outline" size={24} color={friendsZoneTheme.colors.primary} /></Pressable> : null}
        <ScalePressable accessibilityRole="button" accessibilityLabel="Criar encontro" style={[styles.mapAction, styles.mapAdd]} onPress={() => router.push("/criar-encontro")} pressedScale={0.94}><Ionicons name="add" size={26} color={friendsZoneTheme.colors.onAction} /></ScalePressable>
      </View>}
      {selecionado ? <View style={styles.mapSheet}>
        <View {...gestoPainel.panHandlers} accessible accessibilityRole="button" accessibilityLabel={painelExpandido ? "Recolher detalhes do encontro" : "Expandir detalhes do encontro"} accessibilityHint="Toque ou arraste para alterar o tamanho do painel" onAccessibilityTap={() => setPainelExpandido((atual) => !atual)} style={styles.sheetHandleTouch}><View style={styles.sheetHandle} /></View>
        <View style={styles.sheetSelected}>
          <View style={styles.sheetEmoji}><Text style={styles.sheetEmojiText}>{selecionado.pinEmoji || "📍"}</Text></View>
          <View style={styles.sheetCopy}><Text numberOfLines={1} style={styles.sheetTitle}>{selecionado.titulo}</Text><Text numberOfLines={1} style={styles.sheetSubtitle}>{`${selecionado.bairro} · ${meetupDateLabel(selecionado.data)} às ${selecionado.hora}`}</Text><Text style={styles.sheetSubtitle}>{`${selecionado.participantes}/${selecionado.capacidade} participantes`}</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Fechar resumo" onPress={() => { setSelectedId(null); setPainelExpandido(false); }} style={styles.sheetClose}><Ionicons name="close" size={20} color={friendsZoneTheme.colors.textMuted} /></Pressable>
        </View>
        {selecionado && fotosEncontro.length > 0 ? <View style={styles.photoSection}>
          <Text style={styles.photoHeading}>Fotos do encontro</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Fotos do encontro" contentContainerStyle={styles.photoList}>
            {fotosEncontro.map((url, index) => <Image key={url} source={{ uri: url }} accessibilityLabel={`Foto ${index + 1} do encontro`} onError={() => setFotosComErro((anteriores) => [...anteriores, url])} style={[styles.photo, { width: Math.min(larguraTela * 0.56, 250) }]} />)}
          </ScrollView>
        </View> : null}
        {selecionado && painelExpandido ? <ScrollView style={{ maxHeight: Math.max(120, alturaTela * 0.38) }} showsVerticalScrollIndicator contentContainerStyle={styles.sheetDetails}>
          <Text style={styles.sheetDetailLabel}>Sobre o encontro</Text>
          <Text style={styles.sheetDetailText}>{selecionado.descricao}</Text>
          <View style={styles.sheetDetailRow}><Ionicons name="location-outline" size={19} color={friendsZoneTheme.colors.secondary} /><Text style={styles.sheetDetailText}>{selecionado.endereco} · {selecionado.bairro}, {selecionado.cidade}</Text></View>
          <View style={styles.sheetDetailRow}><Ionicons name="calendar-outline" size={19} color={friendsZoneTheme.colors.secondary} /><Text style={styles.sheetDetailText}>{selecionado.data} às {selecionado.hora}</Text></View>
          <View style={styles.sheetDetailRow}><Ionicons name="people-outline" size={19} color={friendsZoneTheme.colors.secondary} /><Text style={styles.sheetDetailText}>{selecionado.participantes}/{selecionado.capacidade} participantes · {labelsPreco[selecionado.preco]}</Text></View>
          <View style={styles.sheetDetailRow}><Ionicons name="person-outline" size={19} color={friendsZoneTheme.colors.secondary} /><Text style={styles.sheetDetailText}>Organizado por {selecionado.anfitriao}</Text></View>
        </ScrollView> : null}
        <View style={styles.sheetActions}>
          {mapActionOrder(selecionado).map((action, index) => {
            const directions = action === "directions";
            const primary = index === 0;
            return (
              <Pressable
                key={action}
                accessibilityRole="button"
                accessibilityLabel={directions ? "Como chegar pelo Google Maps" : "Ver detalhes"}
                onPress={directions ? () => void openDirections() : () => router.push({ pathname: "/detalhes", params: { id: selecionado.id } })}
                style={[styles.sheetActionButton, primary && styles.sheetActionPrimary]}
              >
                <Ionicons name={directions ? "navigate-outline" : "arrow-forward"} size={17} color={primary ? friendsZoneTheme.colors.onAction : friendsZoneTheme.colors.secondary} />
                <Text style={[styles.sheetActionText, primary && styles.sheetActionPrimaryText]}>{directions ? "Como chegar" : "Ver detalhes"}</Text>
              </Pressable>
            );
          })}
        </View>
      </View> : null}

      <Modal visible={clusterItems.length > 0} transparent animationType="fade" onRequestClose={() => setClusterItems([])}><View style={styles.modalBackdrop}><View style={styles.modalCard}><View style={styles.modalHeader}><Text style={styles.modalTitle}>Encontros neste local</Text><Pressable accessibilityRole="button" accessibilityLabel="Fechar encontros" onPress={() => setClusterItems([])}><Ionicons name="close" size={22} color="#334155" /></Pressable></View><ScrollView style={{ maxHeight: alturaTela * 0.5 }}>{clusterItems.map((item) => <Pressable key={item.id} accessibilityRole="button" style={styles.clusterItem} onPress={() => { setClusterItems([]); setSelectedId(item.id); setPainelExpandido(false); }}><Text style={styles.sheetEmojiText}>{item.pinEmoji || "📍"}</Text><View style={styles.sheetCopy}><Text style={styles.sheetTitle}>{item.titulo}</Text><Text style={styles.sheetSubtitle}>{meetupDateLabel(item.data)} às {item.hora}</Text></View></Pressable>)}</ScrollView></View></View></Modal>

      <Modal visible={modalFiltroAberto} transparent animationType="fade" onRequestClose={() => setModalFiltroAberto(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filtros</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Fechar filtros" style={styles.closeSearchButton} onPress={() => setModalFiltroAberto(false)}>
                <Ionicons name="close" size={22} color="#334155" />
              </Pressable>
            </View>

            <ScrollView style={styles.filterBody} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            <Text style={styles.modalSectionTitle}>Tipo de encontro</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {tipos.map((tipo) => (
                <Pressable
                  key={tipo}
                  onPress={() => setTipoFiltro(tipo)}
                  style={[styles.chip, tipoFiltro === tipo && styles.chipActive]}
                >
                  <Text style={[styles.chipText, tipoFiltro === tipo && styles.chipTextActive]}>
                    {labelsTipo[tipo]}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={styles.modalSectionTitle}>Preço</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {precos.map((preco) => (
                <Pressable
                  key={preco}
                  onPress={() => setPrecoFiltro(preco)}
                  style={[styles.chip, precoFiltro === preco && styles.chipActive]}
                >
                  <Text style={[styles.chipText, precoFiltro === preco && styles.chipTextActive]}>
                    {labelsPreco[preco]}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => setApenasComVaga((prev) => !prev)}
                style={[styles.chip, apenasComVaga && styles.chipActive]}
              >
                <Text style={[styles.chipText, apenasComVaga && styles.chipTextActive]}>Somente com vaga</Text>
              </Pressable>
            </ScrollView>

            <Text style={styles.modalSectionTitle}>Comunidades</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {comunidadesDisponiveis.map((tag) => {
                const selected = comunidadeFiltro.includes(tag);
                return (
                  <Pressable
                    key={tag}
                    onPress={() =>
                      setComunidadeFiltro((prev) =>
                        prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
                      )
                    }
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>{tag}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.modalSectionTitle}>Cidade ou bairro</Text>
            <TextInput
              value={cidadeFiltro}
              onChangeText={setCidadeFiltro}
              placeholder="Ex.: São Paulo ou Pinheiros"
              placeholderTextColor={friendsZoneTheme.colors.textMuted}
              style={styles.modalInput}
            />
            {cidadesDisponiveis.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
                {cidadesDisponiveis.map((cidade) => (
                  <Pressable key={cidade} onPress={() => setCidadeFiltro(cidade)} style={styles.chip}>
                    <Text style={styles.chipText}>{cidade}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            <Text style={styles.modalSectionTitle}>Distância do encontro</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {!userLocation ? <Text>Ative a localização para usar distância ou busque por cidade.</Text> : null}
              {distanceOptionsKm.map((km) => (
                <Pressable
                  disabled={!userLocation}
                  key={km}
                  onPress={() => setDistanciaMaxKm(km)}
                  style={[styles.chip, distanciaMaxKm === km && styles.chipActive]}
                >
                  <Text style={[styles.chipText, distanciaMaxKm === km && styles.chipTextActive]}>
                    {`Até ${km} km`}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={styles.modalSectionTitle}>Período</Text>
            <View style={styles.dateRow}>
              <Pressable style={[styles.modalInput, styles.dateInput, styles.datePickerButton]} onPress={() => openCalendar("inicio")}>
                <Ionicons name="calendar-outline" size={16} color="#64748B" />
                <Text style={[styles.datePickerText, !dataInicioFiltro && styles.datePickerPlaceholder]}>
                  {dataInicioFiltro || "Início"}
                </Text>
              </Pressable>
              <Pressable style={[styles.modalInput, styles.dateInput, styles.datePickerButton]} onPress={() => openCalendar("fim")}>
                <Ionicons name="calendar-outline" size={16} color="#64748B" />
                <Text style={[styles.datePickerText, !dataFimFiltro && styles.datePickerPlaceholder]}>
                  {dataFimFiltro || "Fim"}
                </Text>
              </Pressable>
            </View>

            </ScrollView>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.clearButton}
                onPress={resetDiscoveryFilters}
              >
                <Text style={styles.clearButtonText}>Limpar</Text>
              </Pressable>
              <Pressable style={styles.applyButton} onPress={() => setModalFiltroAberto(false)}>
                <Text style={styles.applyButtonText}>Aplicar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={calendarVisible} transparent animationType="fade" onRequestClose={() => setCalendarVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.calendarCard}>
            <View style={styles.calendarHeader}>
              <Pressable onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}>
                <Ionicons name="chevron-back" size={22} color="#334155" />
              </Pressable>
              <Text style={styles.calendarTitle}>
                {monthYearLabel.charAt(0).toUpperCase() + monthYearLabel.slice(1)}
              </Text>
              <Pressable onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}>
                <Ionicons name="chevron-forward" size={22} color="#334155" />
              </Pressable>
            </View>

            <View style={styles.weekRow}>
              {weekDays.map((day) => (
                <Text key={day} style={styles.weekDay}>{day}</Text>
              ))}
            </View>

            <View style={styles.daysGrid}>
              {calendarCells.map((day, idx) => {
                if (!day) {
                  return <View key={`empty-${idx}`} style={styles.dayCell} />;
                }
                const iso = localDateKey(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
                const selectedIso = calendarTarget === "inicio" ? dataInicioFiltro : dataFimFiltro;
                const selected = iso === selectedIso;
                return (
                  <Pressable key={iso} style={[styles.dayCell, selected && styles.dayCellSelected]} onPress={() => pickDate(day)}>
                    <Text style={[styles.dayText, selected && styles.dayTextSelected]}>{day}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable style={styles.calendarClose} onPress={() => setCalendarVisible(false)}>
              <Text style={styles.calendarCloseText}>Fechar calendário</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function createStyles() {
  return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: friendsZoneTheme.colors.background,
  },
  mapTop: { marginTop: 6, gap: 8 },
  mapBrand: { marginHorizontal: 16, alignSelf: "flex-start", backgroundColor: "#153728", padding: 4, paddingRight: 10, borderRadius: 11, flexDirection: "row", alignItems: "center", gap: 6 },
  mapBrandIcon: { width: 23, height: 23, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: "#D3F26D" },
  mapBrandTitle: { color: "#FCFFF8", fontSize: 14, fontWeight: "900", letterSpacing: -0.35 },
  mapBrandDot: { color: "#D3F26D" },
  filterBody: { flexGrow: 0, flexShrink: 1 },
  mapSearchBar: { marginHorizontal: 16, height: 54, borderWidth: 1, borderColor: friendsZoneTheme.colors.border, borderRadius: 28, backgroundColor: friendsZoneTheme.colors.surface, flexDirection: "row", alignItems: "center", paddingHorizontal: 4, ...friendsZoneTheme.shadows.card },
  searchIconButton: { width: 46, height: 48, alignItems: "center", justifyContent: "center" },
  mapSearchPrompt: { flex: 1, justifyContent: "center", alignSelf: "stretch" },
  mapSearchPlaceholder: { color: friendsZoneTheme.colors.textMuted, fontSize: 15 },
  mapSearchInput: { flex: 1, alignSelf: "stretch", fontSize: 15, color: friendsZoneTheme.colors.text },
  discoveryPanel: { marginHorizontal: 16, borderRadius: 22, ...friendsZoneTheme.shadows.card },
  periodBar: { marginHorizontal: 16, alignSelf: "center", maxWidth: "94%", backgroundColor: friendsZoneTheme.colors.surface, borderRadius: 24, borderWidth: 1, borderColor: friendsZoneTheme.colors.border, ...friendsZoneTheme.shadows.card },
  filterScroll: { flexGrow: 0, height: 50 },
  periodOptions: { paddingHorizontal: 3, paddingVertical: 2, gap: 2 },
  periodChip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 10, paddingVertical: 7, justifyContent: "center" },
  categoryChipActive: { backgroundColor: friendsZoneTheme.colors.secondarySoft, borderColor: friendsZoneTheme.colors.secondary },
  categoryChipTextActive: { color: friendsZoneTheme.colors.secondary },
  quickFilters: { paddingHorizontal: 16, gap: 8, paddingBottom: 4 },
  quickChip: { backgroundColor: friendsZoneTheme.colors.surface, paddingHorizontal: 14, minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: friendsZoneTheme.colors.border, justifyContent: "center", ...friendsZoneTheme.shadows.card },
  quickChipActive: { backgroundColor: friendsZoneTheme.colors.action },
  quickChipText: { fontSize: 13, fontWeight: "600", color: friendsZoneTheme.colors.text },
  quickChipTextActive: { color: friendsZoneTheme.colors.onAction },
  clusterPin: { width: 30, height: 30, borderRadius: 15, backgroundColor: friendsZoneTheme.colors.primary, borderWidth: 2, borderColor: friendsZoneTheme.colors.action, alignItems: "center", justifyContent: "center" },
  clusterPinText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800", includeFontPadding: false },
  clusterItem: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  loadedNotice: { marginHorizontal: 20, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: friendsZoneTheme.colors.surface },
  mapNotice: { marginHorizontal: 16, borderRadius: 16, paddingLeft: 10, paddingRight: 6, paddingVertical: 4, backgroundColor: friendsZoneTheme.colors.surface, flexDirection: "row", alignItems: "center", gap: 7, borderWidth: 1, borderColor: friendsZoneTheme.colors.border },
  noticeCopy: { flex: 1, color: friendsZoneTheme.colors.text, fontSize: 12, lineHeight: 16, fontWeight: "600" },
  noticeButton: { minHeight: 44, paddingHorizontal: 8, justifyContent: "center" },
  noticeButtonText: { color: friendsZoneTheme.colors.secondary, fontSize: 12, fontWeight: "800" },
  loadedNoticeText: { color: friendsZoneTheme.colors.text, fontSize: 12 },
  sheetActions: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 12 },
  sheetActionButton: { minHeight: 46, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: friendsZoneTheme.colors.border },
  sheetActionPrimary: { backgroundColor: friendsZoneTheme.colors.action, borderColor: friendsZoneTheme.colors.action },
  sheetActionText: { color: friendsZoneTheme.colors.secondary, fontWeight: "800", fontSize: 13, flexShrink: 1 },
  sheetActionPrimaryText: { color: friendsZoneTheme.colors.onAction },
  mapActions: { position: "absolute", right: 16, bottom: 90, gap: 10, alignItems: "center" },
  mapAdd: { backgroundColor: friendsZoneTheme.colors.action, borderColor: friendsZoneTheme.colors.action },
  mapAction: { width: 48, height: 48, borderRadius: 16, backgroundColor: friendsZoneTheme.colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: friendsZoneTheme.colors.border, ...friendsZoneTheme.shadows.card },
  mapSheet: { position: "absolute", bottom: 86, left: 12, right: 12, borderRadius: 25, paddingHorizontal: 19, paddingBottom: 16, paddingTop: 9, backgroundColor: friendsZoneTheme.colors.surface, borderWidth: 1, borderColor: friendsZoneTheme.colors.border, ...friendsZoneTheme.shadows.card },
  sheetHandleTouch: { minHeight: 32, alignItems: "center", justifyContent: "flex-start", paddingTop: 3 },
  sheetHandle: { width: 38, height: 4, borderRadius: 4, backgroundColor: friendsZoneTheme.colors.borderStrong },
  photoSection: { marginTop: 14, gap: 8 },
  photoHeading: { fontSize: 13, fontWeight: "700", color: friendsZoneTheme.colors.text },
  photoList: { gap: 8, paddingRight: 4 },
  photo: { height: 100, borderRadius: 14, backgroundColor: friendsZoneTheme.colors.surfaceAlt },
  sheetDetails: { paddingTop: 18, paddingBottom: 4, gap: 13 },
  sheetDetailLabel: { fontSize: 15, fontWeight: "700", color: friendsZoneTheme.colors.text },
  sheetDetailText: { flexShrink: 1, fontSize: 14, lineHeight: 20, color: friendsZoneTheme.colors.textMuted },
  sheetDetailRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  sheetHeading: { flexDirection: "row", alignItems: "center", gap: 12 },
  sheetCopy: { flex: 1, gap: 4 },
  sheetTitle: { fontSize: 17, fontWeight: "800", color: friendsZoneTheme.colors.text },
  sheetSubtitle: { fontSize: 12, lineHeight: 18, color: friendsZoneTheme.colors.textMuted },
  sheetIcon: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: friendsZoneTheme.colors.secondarySoft },
  sheetSelected: { flexDirection: "row", gap: 12, alignItems: "center" },
  sheetEmoji: { width: 46, height: 46, borderRadius: 15, backgroundColor: friendsZoneTheme.colors.secondarySoft, alignItems: "center", justifyContent: "center" },
  sheetEmojiText: { fontSize: 25 },
  sheetClose: { alignSelf: "flex-start", padding: 4 },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  searchButton: {
    marginLeft: 16,
    marginTop: 8,
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: friendsZoneTheme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
    ...friendsZoneTheme.shadows.card,
  },
  searchIndicator: {
    position: "absolute",
    right: 8,
    top: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: friendsZoneTheme.colors.secondary,
  },
  closeSearchButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  topPanel: {
    marginHorizontal: 14,
    marginTop: 6,
    borderRadius: 20,
    backgroundColor: friendsZoneTheme.colors.surface,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
    ...friendsZoneTheme.shadows.card,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: friendsZoneTheme.colors.text,
  },
  headerSubtitle: {
    fontSize: 13,
    color: friendsZoneTheme.colors.textMuted,
    marginTop: -4,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: friendsZoneTheme.colors.surfaceAlt,
    borderRadius: 12,
    paddingHorizontal: 10,
    minHeight: 42,
    gap: 8,
  },
  filterToggleButton: {
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
    backgroundColor: friendsZoneTheme.colors.surface,
    borderRadius: 999,
    minHeight: 36,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  filterToggleText: {
    fontSize: 12,
    fontWeight: "600",
    color: friendsZoneTheme.colors.text,
  },
  filterBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: friendsZoneTheme.colors.secondary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: friendsZoneTheme.colors.text,
  },
  mapHint: {
    marginTop: -2,
    color: friendsZoneTheme.colors.textSoft,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "600",
  },
  row: {
    gap: 8,
    paddingRight: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: "#D6DFEA",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#fff",
  },
  chipActive: {
    backgroundColor: friendsZoneTheme.colors.secondary,
    borderColor: friendsZoneTheme.colors.secondary,
  },
  chipText: {
    fontSize: 12,
    color: friendsZoneTheme.colors.text,
    fontWeight: "600",
  },
  chipTextActive: {
    color: "#fff",
  },
  modalInput: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    color: friendsZoneTheme.colors.text,
    backgroundColor: friendsZoneTheme.colors.surfaceAlt,
  },
  dateRow: {
    flexDirection: "row",
    gap: 8,
  },
  dateInput: {
    flex: 1,
  },
  datePickerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  datePickerText: {
    color: "#0F172A",
    fontWeight: "600",
  },
  datePickerPlaceholder: {
    color: "#94A3B8",
    fontWeight: "500",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: friendsZoneTheme.colors.overlay,
    justifyContent: "center",
    padding: 16,
  },
  modalCard: {
    maxHeight: "90%",
    backgroundColor: friendsZoneTheme.colors.surface,
    borderRadius: 22,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 2,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: friendsZoneTheme.colors.text,
  },
  modalSectionTitle: {
    marginTop: 8,
    marginBottom: 2,
    fontSize: 13,
    fontWeight: "700",
    color: friendsZoneTheme.colors.text,
  },
  modalActions: {
    marginTop: 14,
    flexDirection: "row",
    gap: 8,
  },
  clearButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
    borderRadius: 14,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: friendsZoneTheme.colors.surfaceAlt,
  },
  clearButtonText: {
    color: friendsZoneTheme.colors.text,
    fontWeight: "600",
  },
  applyButton: {
    flex: 1.2,
    backgroundColor: friendsZoneTheme.colors.secondary,
    borderRadius: 14,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  applyButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
  previewBackdrop: {
    flex: 1,
    backgroundColor: friendsZoneTheme.colors.overlay,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  previewCard: {
    backgroundColor: friendsZoneTheme.colors.surface,
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
    ...friendsZoneTheme.shadows.card,
  },
  previewImage: {
    width: "100%",
    height: 190,
    backgroundColor: "#E2E8F0",
  },
  previewBody: {
    padding: 14,
  },
  previewRatingRow: {
    marginTop: 2,
    marginBottom: 3,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  previewMedalha: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: friendsZoneTheme.colors.warningSoft,
    borderWidth: 1,
    borderColor: "#FCD34D",
  },
  previewMedalhaText: {
    fontSize: 11,
    color: "#92400E",
    fontWeight: "700",
  },
  bottomTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: friendsZoneTheme.colors.text,
    marginBottom: 3,
  },
  bottomText: {
    fontSize: 13,
    color: friendsZoneTheme.colors.textMuted,
  },
  bottomActions: {
    marginTop: 12,
    flexDirection: "row",
    gap: 8,
  },
  ghostButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
    borderRadius: 14,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: friendsZoneTheme.colors.surfaceAlt,
  },
  ghostButtonText: {
    color: friendsZoneTheme.colors.text,
    fontWeight: "600",
  },
  primaryButton: {
    flex: 1.4,
    backgroundColor: friendsZoneTheme.colors.secondary,
    borderRadius: 14,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
  customPin: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: friendsZoneTheme.colors.primary,
    elevation: 2,
    shadowColor: friendsZoneTheme.shadows.card.shadowColor,
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  pinWrap: {
    alignItems: "center",
    justifyContent: "center",
    width: 34,
    height: 34,
  },
  callout: {
    minWidth: 170,
    maxWidth: 220,
  },
  calloutTitle: {
    fontWeight: "700",
    color: friendsZoneTheme.colors.text,
  },
  calloutText: {
    color: friendsZoneTheme.colors.textMuted,
  },
  userPinWrap: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: "#fff",
    backgroundColor: "rgba(37,99,235,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  userPinInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#2563EB",
  },
  calendarCard: {
    backgroundColor: friendsZoneTheme.colors.surface,
    borderRadius: 20,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
  },
  calendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  calendarTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: friendsZoneTheme.colors.text,
  },
  weekRow: {
    flexDirection: "row",
  },
  weekDay: {
    flex: 1,
    textAlign: "center",
    color: "#64748B",
    fontSize: 12,
    fontWeight: "600",
  },
  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  dayCell: {
    width: "14.285%",
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  dayCellSelected: {
    backgroundColor: friendsZoneTheme.colors.secondary,
  },
  dayText: {
    color: friendsZoneTheme.colors.text,
    fontWeight: "600",
  },
  dayTextSelected: {
    color: "#fff",
  },
  calendarClose: {
    marginTop: 4,
    minHeight: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: friendsZoneTheme.colors.surfaceAlt,
  },
  calendarCloseText: {
    color: friendsZoneTheme.colors.text,
    fontWeight: "700",
  },
});
}
