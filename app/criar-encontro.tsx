import { useEffect, useRef, useState } from "react";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import {
  ActivityIndicator,
  Animated,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import MapView from "../src/components/AppMap";
import { useAuthSession } from "./data/authStore";
import ScalePressable from "./components/ScalePressable";
import EventEmojiPicker from "./components/EventEmojiPicker";
import { isSingleEventEmoji } from "./utils/eventEmoji";
import { addEncontro } from "./data/encontrosStore";
import { uploadEventPhotos, type SelectedPhoto } from "./services/friendZoneApi";
import { useUserLocation } from "./hooks/useUserLocation";
import { useEntranceAnimation } from "./hooks/useEntranceAnimation";
import { type EncontroPreco, type EncontroTipo } from "./data/mockEncontros";
import { friendsZoneTheme, useThemeSettings } from "./theme";
import { eventTimeZones, eventWallTimeToDate } from "./utils/eventTimeZones";

const tipos: EncontroTipo[] = ["esporte", "networking", "games", "musica", "cafe"];
const precos: EncontroPreco[] = ["gratis", "pago"];
const comunidadeTagsDisponiveis = [
  "LGBTQIA+",
  "Nerd",
  "Geek",
  "Tech",
  "Empreendedorismo",
  "Maes e pais",
  "Universitarios",
  "Bem-estar",
  "Novos na cidade",
  "Artistas",
];

const labelsTipo: Record<EncontroTipo, string> = {
  esporte: "Esporte",
  networking: "Networking",
  games: "Games",
  musica: "Musica",
  cafe: "Cafe",
};

const labelsPreco: Record<EncontroPreco, string> = {
  gratis: "Gratis",
  pago: "Pago",
};

const DEFAULT_COORDINATE = {
  latitude: -23.5606,
  longitude: -46.6614,
};

const coverByType: Record<EncontroTipo, string> = {
  esporte: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1200&q=80",
  networking: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80",
  games: "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80",
  musica: "https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=1200&q=80",
  cafe: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80",
};

type FieldKey = "titulo" | "palavra" | "descricao" | "cidade" | "bairro" | "endereco" | "dataHora" | "comunidadeTags" | "local";

type SearchPlaceResult = {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    suburb?: string;
    neighbourhood?: string;
    road?: string;
    house_number?: string;
  };
};

const REVERSE_GEOCODE_TIMEOUT_MS = 8000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, timeoutMessage: string) {
  return new Promise<T>((resolve, reject) => {
    const timeoutId = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timeoutId);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timeoutId);
        reject(error);
      });
  });
}

function buildInitialDate() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(19, 0, 0, 0);
  return date;
}

function formatDateValue(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTimeValue(value: Date) {
  const hours = String(value.getHours()).padStart(2, "0");
  const minutes = String(value.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function buildValidationErrors(input: {
  titulo: string;
  palavra: string;
  descricao: string;
  cidade: string;
  bairro: string;
  endereco: string;
  dataHora: Date;
  comunidadeTags: string[];
  selectedCoordinate: { latitude: number; longitude: number } | null;
}) {
  const errors: Partial<Record<FieldKey, string>> = {};

  if (!/^[\p{L}\p{M}\p{N}_-]{2,40}$/u.test(input.palavra.trim())) errors.palavra = "Use uma palavra de 2 a 40 caracteres, sem espaços.";

  if (!input.titulo.trim()) {
    errors.titulo = "Escolha um titulo claro para o encontro.";
  }

  if (!input.descricao.trim()) {
    errors.descricao = "Descreva o clima do encontro para atrair as pessoas certas.";
  }

  if (!input.cidade.trim()) {
    errors.cidade = "Informe a cidade.";
  }

  if (!input.selectedCoordinate) {
    errors.local = "Escolha o local no mapa ou pela busca de endereco.";
  }

  if (input.comunidadeTags.length === 0) {
    errors.comunidadeTags = "Selecione pelo menos uma comunidade.";
  }

  if (input.dataHora.getTime() <= Date.now()) {
    errors.dataHora = "Escolha uma data e hora futuras.";
  }

  return errors;
}

async function searchPlaces(query: string): Promise<SearchPlaceResult[]> {
  if (Platform.OS === "web") throw new Error("A busca de endereços não está disponível aqui. Toque no mapa para marcar o local.");
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new Error("Ative a localização para pesquisar ou escolha o ponto diretamente no mapa.");
  const places = await withTimeout(Location.geocodeAsync(query), 8000, "A busca demorou demais. Tente novamente.");
  return places.slice(0, 1).map((place, index) => ({ place_id: index, lat: String(place.latitude), lon: String(place.longitude), display_name: query }));
}

function formatPlacePreview(place: SearchPlaceResult) {
  const road = [place.address?.road, place.address?.house_number].filter(Boolean).join(", ");
  const region = [place.address?.suburb || place.address?.neighbourhood, place.address?.city || place.address?.town || place.address?.village]
    .filter(Boolean)
    .join(" • ");

  return {
    title: road || place.display_name.split(",").slice(0, 2).join(", "),
    subtitle: region || "Resultado aproximado. Confira o ponto no mapa.",
  };
}

function buildMapRegion(latitude: number, longitude: number, zoom = 0.01) {
  return {
    latitude,
    longitude,
    latitudeDelta: zoom,
    longitudeDelta: zoom,
  };
}

function buildPendingLabels(errors: Partial<Record<FieldKey, string>>) {
  const labels: Record<FieldKey, string> = {
    titulo: "Titulo",
    palavra: "Palavra do encontro",
    descricao: "Descricao",
    cidade: "Cidade",
    bairro: "Bairro",
    endereco: "Endereco",
    dataHora: "Data e hora",
    comunidadeTags: "Comunidades",
    local: "Local no mapa",
  };

  return (Object.keys(errors) as FieldKey[]).map((field) => labels[field]);
}

export default function CriarEncontro() {
  useThemeSettings();
  const styles = createStyles();
  const { colors } = friendsZoneTheme;
  const session = useAuthSession();
  const heroAnimation = useEntranceAnimation({ delay: 40, distance: 24, scaleFrom: 0.99 });
  const progressAnimation = useEntranceAnimation({ delay: 110, distance: 26, scaleFrom: 0.985 });
  const sectionOneAnimation = useEntranceAnimation({ delay: 180, distance: 30, scaleFrom: 0.985 });
  const sectionTwoAnimation = useEntranceAnimation({ delay: 260, distance: 30, scaleFrom: 0.985 });
  const sectionThreeAnimation = useEntranceAnimation({ delay: 340, distance: 30, scaleFrom: 0.985 });
  const submitAnimation = useEntranceAnimation({ delay: 420, distance: 30, scaleFrom: 0.985 });
  const { location: userLocation, refreshLocation } = useUserLocation();
  const mapRef = useRef<MapView | null>(null);
  const geocodeVersion = useRef(0);
  const searchVersion = useRef(0);

  const [salvando, setSalvando] = useState(false);
  const [mapaAberto, setMapaAberto] = useState(false);
  const [resolvendoEndereco, setResolvendoEndereco] = useState(false);
  const [resolvendoPin, setResolvendoPin] = useState(false);
  const [buscandoLocais, setBuscandoLocais] = useState(false);
  const [localSearchError, setLocalSearchError] = useState<string | null>(null);
  const [titulo, setTitulo] = useState("");
  const [palavra, setPalavra] = useState("");
  const [descricao, setDescricao] = useState("");
  const [cidade, setCidade] = useState("");
  const [bairro, setBairro] = useState("");
  const [endereco, setEndereco] = useState("");
  const [fotos, setFotos] = useState<SelectedPhoto[]>([]);
  const [createdEventId, setCreatedEventId] = useState<string | null>(null);
  const [pinEmoji, setPinEmoji] = useState("📍");
  const [dataHora, setDataHora] = useState(buildInitialDate);
  const [timeZoneId, setTimeZoneId] = useState("America/Sao_Paulo");
  const [pickerMode, setPickerMode] = useState<"date" | "time" | null>(null);
  const [tipo, setTipo] = useState<EncontroTipo>("networking");
  const [comunidadeTags, setComunidadeTags] = useState<string[]>(["Tech"]);
  const [preco, setPreco] = useState<EncontroPreco>("gratis");
  const [isPrivate, setIsPrivate] = useState(false);
  const [selectedCoordinate, setSelectedCoordinate] = useState<{ latitude: number; longitude: number } | null>(null);
  const [draftCoordinate, setDraftCoordinate] = useState(DEFAULT_COORDINATE);
  const [draftAddress, setDraftAddress] = useState("Procure um endereco ou mova o pin no mapa.");
  const [draftSearchQuery, setDraftSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchPlaceResult[]>([]);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const maxEventCapacity = session.user?.maxEventCapacity ?? 100;
  const [capacityText, setCapacityText] = useState("4");
  const capacity = Number(capacityText);
  const capacityValid = Number.isInteger(capacity) && capacity >= 2 && capacity <= maxEventCapacity;

  const fieldErrors = buildValidationErrors({
    titulo,
    palavra,
    descricao,
    cidade,
    bairro,
    endereco,
    dataHora: eventWallTimeToDate(dataHora, timeZoneId),
    comunidadeTags,
    selectedCoordinate,
  });

  const isFormValid = Object.keys(fieldErrors).length === 0 && capacityValid && isSingleEventEmoji(pinEmoji);
  const coverPreview = fotos[0]?.uri || coverByType[tipo];
  const data = formatDateValue(dataHora);
  const hora = formatTimeValue(dataHora);
  const requiredPendingCount = Object.keys(fieldErrors).length;
  const totalChecklistItems = 6;
  const completionRatio = (totalChecklistItems - requiredPendingCount) / totalChecklistItems;
  const completionPercent = Math.round(completionRatio * 100);
  const pendingLabels = buildPendingLabels(fieldErrors).slice(0, 4);
  const progressWidth = `${Math.max(8, completionPercent)}%` as const;

  async function applyCoordinateDetails(latitude: number, longitude: number) {
    const version = ++geocodeVersion.current;
    setResolvendoEndereco(true);
    setCidade("");
    setBairro("");
    setEndereco("");

    try {
      const [result] = await withTimeout(
        Location.reverseGeocodeAsync({ latitude, longitude }),
        REVERSE_GEOCODE_TIMEOUT_MS,
        "A identificacao do endereco demorou demais."
      );
      if (version !== geocodeVersion.current) return;
      if (result) {
        const streetParts = [result.street, result.streetNumber].filter(Boolean);
        const formattedAddress = streetParts.join(", ");

        if (formattedAddress) {
          setEndereco(formattedAddress);
        }
        if (result.city || result.subregion) {
          setCidade(result.city || result.subregion || "");
        }
        if (result.district || result.subregion) {
          setBairro(result.district || result.subregion || "");
        }
      }
    } catch {
      if (version === geocodeVersion.current) Alert.alert("Local marcado", "Não conseguimos identificar o endereço. Confira a cidade e, se quiser, adicione um ponto de referência.");
    } finally {
      if (version === geocodeVersion.current) setResolvendoEndereco(false);
    }
  }

  async function pickImageFromGallery() {
    if (createdEventId) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: 5, quality: 0.8 });
    if (!result.canceled) setFotos(result.assets.slice(0, 5).map((asset) => ({ uri: asset.uri, mimeType: asset.mimeType })));
  }

  function openPicker(mode: "date" | "time") {
    setPickerMode(mode);
  }

  function handleDateTimeChange(event: DateTimePickerEvent, selectedDate?: Date) {
    if (event.type === "dismissed") {
      setPickerMode(null);
      return;
    }

    if (selectedDate) {
      setDataHora((current) => {
        if (pickerMode === "time") {
          const next = new Date(current);
          next.setHours(selectedDate.getHours(), selectedDate.getMinutes(), 0, 0);
          return next;
        }

        const next = new Date(current);
        next.setFullYear(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
        return next;
      });
    }

    setPickerMode(null);
  }

  useEffect(() => {
    if (!mapaAberto) {
      return;
    }

    let isActive = true;
    const timeoutId = setTimeout(async () => {
      try {
        setResolvendoPin(true);
        const [result] = await withTimeout(
          Location.reverseGeocodeAsync({
            latitude: draftCoordinate.latitude,
            longitude: draftCoordinate.longitude,
          }),
          REVERSE_GEOCODE_TIMEOUT_MS,
          "A identificacao do endereco demorou demais."
        );

        if (!isActive) {
          return;
        }

        if (!result) {
          setDraftAddress("Endereco nao identificado. Voce pode confirmar mesmo assim.");
          return;
        }

        const primaryLine = [result.street, result.streetNumber].filter(Boolean).join(", ");
        const secondaryParts = [result.district, result.city || result.subregion].filter(Boolean).join(" • ");
        const formatted = [primaryLine, secondaryParts].filter(Boolean).join("\n");
        setDraftAddress(formatted || "Endereco nao identificado. Voce pode confirmar mesmo assim.");
      } catch {
        if (isActive) {
          setDraftAddress("Nao foi possivel identificar o endereco deste pin.");
        }
      } finally {
        if (isActive) {
          setResolvendoPin(false);
        }
      }
    }, 250);

    return () => {
      isActive = false;
      clearTimeout(timeoutId);
    };
  }, [draftCoordinate, mapaAberto]);

  async function handleSearchPlaces() {
    const query = draftSearchQuery.trim();
    if (query.length < 3) { setLocalSearchError("Digite pelo menos três caracteres para pesquisar."); return; }
    const version = ++searchVersion.current;
    setBuscandoLocais(true);
    setLocalSearchError(null);
    setSearchResults([]);
    try {
      const results = await searchPlaces(query);
      if (version !== searchVersion.current) return;
      setSearchResults(results);
      if (!results.length) setLocalSearchError("Nenhum local encontrado. Você pode tocar no mapa para escolher.");
    } catch (error) {
      if (version === searchVersion.current) setLocalSearchError(error instanceof Error ? error.message : "Não foi possível pesquisar agora.");
    } finally {
      if (version === searchVersion.current) setBuscandoLocais(false);
    }
  }

  function openMapPicker() {
    const baseCoordinate = selectedCoordinate ?? userLocation ?? DEFAULT_COORDINATE;
    setDraftCoordinate(baseCoordinate);
    setDraftAddress(endereco || "Procure um endereco ou mova o mapa por baixo do pin.");
    searchVersion.current++;
    setBuscandoLocais(false);
    setDraftSearchQuery(endereco || "");
    setSearchResults([]);
    setLocalSearchError(null);
    setMapaAberto(true);
  }

  async function pickCurrentLocation() {
    const current = await refreshLocation();
    if (!current) {
      Alert.alert("Localização indisponível", "Não foi possível obter sua localização. Você pode escolher o ponto diretamente no mapa.");
      return;
    }
    setDraftCoordinate(current);
    mapRef.current?.animateToRegion(buildMapRegion(current.latitude, current.longitude));
  }

  async function confirmMapSelection() {
    setSelectedCoordinate(draftCoordinate);
    setMapaAberto(false);
    await applyCoordinateDetails(draftCoordinate.latitude, draftCoordinate.longitude);
  }

  function handleSelectSearchResult(result: SearchPlaceResult) {
    const latitude = Number(result.lat);
    const longitude = Number(result.lon);
    const nextCoordinate = { latitude, longitude };
    const preview = formatPlacePreview(result);

    setDraftCoordinate(nextCoordinate);
    setDraftAddress([preview.title, preview.subtitle].filter(Boolean).join("\n"));
    searchVersion.current++;
    setDraftSearchQuery("");
    setSearchResults([]);
    setLocalSearchError(null);
    mapRef.current?.animateToRegion(buildMapRegion(latitude, longitude, 0.008));
  }

  function getFieldState(field: FieldKey) {
    const message = fieldErrors[field];
    return {
      invalid: submitAttempted && !!message,
      message,
    };
  }

  async function salvarEncontro() {
    setSubmitAttempted(true);

    if (!isFormValid || resolvendoEndereco) {
      Alert.alert("Falta ajustar alguns pontos", "Revise os campos destacados antes de publicar o encontro.");
      return;
    }

    const coord = selectedCoordinate!;

    try {
      setSalvando(true);
      const novo = createdEventId ? null : await addEncontro({
        attendanceWord: palavra.trim(),
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        tipo,
        comunidadeTags,
        pinEmoji,
        isPrivate,
        preco,
        data: data.trim(),
        hora: hora.trim(),
        timeZoneId,
        anfitriao: session.user?.fullName ?? "Voce",
        cidade: cidade.trim(),
        bairro: bairro.trim() || "Não informado",
        endereco: endereco.trim() || "Local marcado no mapa",
        participantes: 1,
        capacidade: capacity,
        latitude: coord.latitude,
        longitude: coord.longitude,
      });

      const eventId = createdEventId ?? novo!.id;
      setCreatedEventId(eventId);
      if (fotos.length) {
        try { await uploadEventPhotos(eventId, fotos); }
        catch { Alert.alert("Encontro criado", "Não foi possível enviar as fotos. Toque em publicar para tentar novamente."); return; }
      }
      Alert.alert("Encontro criado", "Seu encontro foi publicado com sucesso.", [
        {
          text: "OK",
          onPress: () => router.replace("/tabs/locais"),
        },
      ]);
    } catch (error) {
      Alert.alert(createdEventId ? "Encontro criado" : "Falha ao publicar", createdEventId ? "O encontro foi criado, mas as fotos não foram enviadas. Toque em publicar para tentar novamente." : error instanceof Error ? error.message : "Não foi possível publicar o encontro.");
    } finally {
      setSalvando(false);
    }
  }

  const tituloState = getFieldState("titulo");
  const descricaoState = getFieldState("descricao");
  const cidadeState = getFieldState("cidade");
  const bairroState = getFieldState("bairro");
  const enderecoState = getFieldState("endereco");
  const dataHoraState = getFieldState("dataHora");
  const comunidadeState = getFieldState("comunidadeTags");
  const localState = getFieldState("local");

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        <Animated.View style={[styles.header, heroAnimation]}>
          <ScalePressable style={styles.backButton} onPress={() => router.back()} pressedScale={0.94}>
            <Ionicons name="arrow-back" size={18} color={colors.text} />
          </ScalePressable>
          <View style={styles.headerText}>
            <Text style={styles.title}>Criar encontro</Text>
            <Text style={styles.subtitle}>Fluxo rapido, claro e com local facil de escolher.</Text>
          </View>
        </Animated.View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Animated.View style={[styles.coverCard, heroAnimation]}>
            <Image source={{ uri: coverPreview }} style={styles.coverPreview} />
            <View style={styles.coverOverlay} />
            <ScalePressable style={styles.coverEditButton} onPress={() => void pickImageFromGallery()} pressedScale={0.94}>
              <Ionicons name="image-outline" size={16} color={colors.text} />
            </ScalePressable>
            <View style={styles.coverContent}>
              <View style={styles.coverBadge}>
                <Text style={styles.coverBadgeText}>{labelsTipo[tipo]}</Text>
              </View>
              <Text style={styles.coverTitle}>{titulo.trim() || "Seu encontro vai aparecer assim"}</Text>
              {fotos.length > 0 ? <Text style={styles.coverMeta}>{`${fotos.length} ${fotos.length === 1 ? "foto selecionada" : "fotos selecionadas"}`}</Text> : null}
              <Text style={styles.coverMeta}>
                {[bairro.trim() || "Bairro", data.trim(), hora.trim()].join(" • ")}
              </Text>
              <View style={styles.coverStatsRow}>
                <View style={styles.coverStatChip}>
                  <Ionicons name="people-outline" size={13} color={colors.white} />
                  <Text style={styles.coverStatText}>{`${capacityValid ? capacity : "—"} pessoas`}</Text>
                </View>
                <View style={styles.coverStatChip}>
                  <Ionicons name="location-outline" size={13} color={colors.white} />
                  <Text style={styles.coverStatText}>{bairro.trim() || cidade.trim() || "Escolha o local"}</Text>
                </View>
              </View>
            </View>
          </Animated.View>

          <Animated.View style={[styles.progressCard, progressAnimation]}>
            <View style={styles.progressIcon}>
              <Ionicons
                name={requiredPendingCount === 0 ? "checkmark-circle" : "alert-circle-outline"}
                size={18}
                color={requiredPendingCount === 0 ? colors.accent : colors.secondary}
              />
            </View>
            <View style={styles.progressContent}>
              <Text style={styles.progressTitle}>
                {requiredPendingCount === 0 ? "Tudo pronto para publicar" : `${requiredPendingCount} ajuste(s) pendente(s)`}
              </Text>
              <Text style={styles.progressText}>
                {requiredPendingCount === 0
                  ? "Seu encontro ja esta completo. Revise e publique quando quiser."
                  : "Os campos faltando ficam destacados automaticamente para voce terminar rapido."}
              </Text>
              <View style={styles.progressBarTrack}>
                <View style={[styles.progressBarFill, { width: progressWidth }]} />
              </View>
              <View style={styles.progressMetaRow}>
                <Text style={styles.progressMetaText}>{`${completionPercent}% completo`}</Text>
                <Text style={styles.progressMetaText}>{`${totalChecklistItems - requiredPendingCount}/${totalChecklistItems} itens ok`}</Text>
              </View>
              {pendingLabels.length > 0 ? (
                <View style={styles.pendingChipsRow}>
                  {pendingLabels.map((label) => (
                    <View key={label} style={styles.pendingChip}>
                      <Text style={styles.pendingChipText}>{label}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.successPill}>
                  <Ionicons name="sparkles-outline" size={14} color={colors.accent} />
                  <Text style={styles.successPillText}>Briefing completo e pronto para ir ao ar.</Text>
                </View>
              )}
            </View>
          </Animated.View>

          <Animated.View style={[styles.sectionCard, sectionOneAnimation]}>
            <Text style={styles.sectionTitle}>Identidade do encontro</Text>
            <Text style={styles.sectionDescription}>Capriche no nome e na descricao. Isso ajuda a atrair a turma certa.</Text>

            <Text style={styles.label}>Titulo</Text>
            <TextInput
              value={titulo}
              onChangeText={setTitulo}
              style={[styles.input, tituloState.invalid && styles.inputError]}
              placeholder="Ex: Cafe para conhecer gente nova"
              placeholderTextColor={colors.textSoft}
            />
            {tituloState.invalid ? <Text style={styles.errorText}>{tituloState.message}</Text> : null}

            <Text style={styles.label}>Palavra do encontro</Text>
            <TextInput accessibilityLabel="Palavra do encontro" value={palavra} onChangeText={setPalavra} style={styles.input} placeholder="Ex: amizade" placeholderTextColor={colors.textSoft} maxLength={40} autoCapitalize="none" />
            <Text style={styles.sectionDescription}>Os convidados verão a palavra após confirmar presença no dia.</Text>
            {submitAttempted && fieldErrors.palavra ? <Text style={styles.errorText}>{fieldErrors.palavra}</Text> : null}

            <Text style={styles.label}>Descricao</Text>
            <TextInput
              value={descricao}
              onChangeText={setDescricao}
              style={[styles.input, styles.multiline, descricaoState.invalid && styles.inputError]}
              placeholder="Explique o clima do encontro, para quem e como vai funcionar."
              placeholderTextColor={colors.textSoft}
              multiline
            />
            {descricaoState.invalid ? <Text style={styles.errorText}>{descricaoState.message}</Text> : null}
          </Animated.View>

          <Animated.View style={[styles.sectionCard, sectionTwoAnimation]}>
            <Text style={styles.sectionTitle}>Local e horario</Text>
            <Text style={styles.sectionDescription}>
              Escolha o ponto no mapa. Você não precisa saber o endereço de cabeça.
            </Text>

            <View style={styles.locationPickerCard}>
              <View style={styles.locationPickerHeader}>
                <View style={styles.locationPickerCopy}>
                  <Text style={styles.locationPickerTitle}>Escolha o local no mapa</Text>
                  <Text style={styles.locationPickerText}>
                    Arraste o pin até o ponto exato ou toque no mapa. Você também pode buscar um endereço.
                  </Text>
                </View>
                <ScalePressable style={styles.mapButton} onPress={openMapPicker} pressedScale={0.97}>
                  <Ionicons name="map-outline" size={16} color={colors.onAction} />
                  <Text style={styles.mapButtonText}>{selectedCoordinate ? "Alterar no mapa" : "Selecionar no mapa"}</Text>
                </ScalePressable>
              </View>
              <View style={styles.locationHighlights}>
                <View style={styles.locationHighlightCard}>
                  <Ionicons name="search-outline" size={16} color={colors.secondary} />
                  <Text style={styles.locationHighlightText}>Pesquise um lugar, se quiser.</Text>
                </View>
                <View style={styles.locationHighlightCard}>
                  <Ionicons name="pin-outline" size={16} color={colors.secondary} />
                  <Text style={styles.locationHighlightText}>Arraste o pin para marcar o ponto exato.</Text>
                </View>
              </View>
              {selectedCoordinate ? (
                <View style={styles.locationSummary}>
                  <Ionicons name="location" size={16} color={colors.secondary} />
                  <Text style={styles.locationSummaryText}>
                    {endereco.trim() || "Ponto marcado no mapa"}
                  </Text>
                </View>
              ) : null}
              {localState.invalid ? <Text style={styles.errorText}>{localState.message}</Text> : null}
            </View>

            <Text style={styles.label}>Cidade</Text>
            <TextInput
              value={cidade}
              onChangeText={setCidade}
              editable={!resolvendoEndereco}
              style={[styles.input, cidadeState.invalid && styles.inputError]}
              placeholder="Ex: Sao Paulo"
              placeholderTextColor={colors.textSoft}
            />
            {cidadeState.invalid ? <Text style={styles.errorText}>{cidadeState.message}</Text> : null}

            <Text style={styles.label}>Bairro (opcional)</Text>
            <TextInput
              value={bairro}
              onChangeText={setBairro}
              editable={!resolvendoEndereco}
              style={[styles.input, bairroState.invalid && styles.inputError]}
              placeholder="Ex: Pinheiros"
              placeholderTextColor={colors.textSoft}
            />
            {bairroState.invalid ? <Text style={styles.errorText}>{bairroState.message}</Text> : null}

            <Text style={styles.label}>Endereço ou ponto de referência (opcional)</Text>
            <TextInput
              value={endereco}
              onChangeText={setEndereco}
              editable={!resolvendoEndereco}
              style={[styles.input, enderecoState.invalid && styles.inputError]}
              placeholder="Ex: Rua dos Pinheiros, 220"
              placeholderTextColor={colors.textSoft}
            />
            {enderecoState.invalid ? <Text style={styles.errorText}>{enderecoState.message}</Text> : null}

            {resolvendoEndereco ? (
              <View style={styles.addressStatusRow}>
                <ActivityIndicator size="small" color={colors.secondary} />
                <Text style={styles.addressStatusText}>Atualizando endereco a partir do pin...</Text>
              </View>
            ) : null}

            <View style={styles.row}>
              <View style={styles.col}>
                <Text style={styles.label}>Data</Text>
                <ScalePressable style={[styles.inputButton, dataHoraState.invalid && styles.inputError]} onPress={() => openPicker("date")} pressedScale={0.985}>
                  <Ionicons name="calendar-outline" size={16} color={colors.textSoft} />
                  <Text style={styles.inputButtonText}>{data}</Text>
                </ScalePressable>
              </View>
              <View style={styles.col}>
                <Text style={styles.label}>Hora</Text>
                <ScalePressable style={[styles.inputButton, dataHoraState.invalid && styles.inputError]} onPress={() => openPicker("time")} pressedScale={0.985}>
                  <Ionicons name="time-outline" size={16} color={colors.textSoft} />
                  <Text style={styles.inputButtonText}>{hora}</Text>
                </ScalePressable>
              </View>
            </View>
            {dataHoraState.invalid ? <Text style={styles.errorText}>{dataHoraState.message}</Text> : null}
            <Text style={styles.label}>Fuso horário do local do encontro</Text>
            <View style={styles.chipsRow}>{eventTimeZones.map((zone) => <ScalePressable key={zone.id} onPress={() => setTimeZoneId(zone.id)} style={[styles.chip, timeZoneId === zone.id && styles.chipActive]}><Text style={[styles.chipText, timeZoneId === zone.id && styles.chipTextActive]}>{zone.label}</Text></ScalePressable>)}</View>
          </Animated.View>

          <Animated.View style={[styles.sectionCard, sectionThreeAnimation]}>
            <Text style={styles.sectionTitle}>Formato e comunidades</Text>
            <Text style={styles.sectionDescription}>Defina o tipo do encontro e marque as comunidades que combinam com ele.</Text>

            <Text style={styles.label}>Quantidade de pessoas</Text>
            <TextInput accessibilityLabel="Quantidade de pessoas incluindo o organizador" keyboardType="number-pad" value={capacityText} onChangeText={setCapacityText} style={styles.input} />
            {!capacityValid ? <Text style={styles.errorText}>{`Escolha de 2 a ${maxEventCapacity} pessoas.`}</Text> : null}
            <View style={styles.capacityInfoCard}>
              <Ionicons name="people-outline" size={16} color={colors.secondary} />
              <Text style={styles.capacityInfoText}>
                Inclua você na quantidade total. O encontro permite de 2 a {maxEventCapacity} pessoas.
              </Text>
            </View>

            <Text style={styles.label}>Emoji do encontro no mapa</Text>
            <EventEmojiPicker value={pinEmoji} onChange={setPinEmoji} />
            <Text style={styles.label}>Tipo</Text>
            <View style={styles.chipsRow}>
              {tipos.map((item) => (
                <ScalePressable key={item} onPress={() => setTipo(item)} style={[styles.chip, tipo === item && styles.chipActive]} pressedScale={0.96}>
                  <Text style={[styles.chipText, tipo === item && styles.chipTextActive]}>{labelsTipo[item]}</Text>
                </ScalePressable>
              ))}
            </View>

            <Text style={styles.label}>Comunidades</Text>
            <View style={styles.chipsRow}>
              {comunidadeTagsDisponiveis.map((tag) => {
                const selected = comunidadeTags.includes(tag);
                return (
                  <ScalePressable
                    key={tag}
                    onPress={() =>
                      setComunidadeTags((prev) =>
                        prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
                      )
                    }
                    style={[styles.chip, selected && styles.chipActive, comunidadeState.invalid && styles.chipError]}
                    pressedScale={0.96}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>{tag}</Text>
                  </ScalePressable>
                );
              })}
            </View>
            {comunidadeState.invalid ? <Text style={styles.errorText}>{comunidadeState.message}</Text> : null}

            <Text style={styles.label}>Quem pode participar?</Text>
            <View style={styles.chipsRow}>
              {[{ label: "Público", value: false }, { label: "Privado", value: true }].map((option) => <ScalePressable key={option.label} accessibilityRole="button" accessibilityState={{ selected: isPrivate === option.value }} onPress={() => setIsPrivate(option.value)} style={[styles.chip, isPrivate === option.value && styles.chipActive]}><Text style={[styles.chipText, isPrivate === option.value && styles.chipTextActive]}>{option.label}</Text></ScalePressable>)}
            </View>
            <Text style={styles.fieldHint}>{isPrivate ? "O encontro aparece no mapa. Você aprova ou recusa cada solicitação." : "Pessoas podem entrar diretamente enquanto houver vagas."}</Text>
            <Text style={styles.label}>Preco</Text>
            <View style={styles.chipsRow}>
              {precos.map((item) => (
                <ScalePressable key={item} onPress={() => setPreco(item)} style={[styles.chip, preco === item && styles.chipActive]} pressedScale={0.96}>
                  <Text style={[styles.chipText, preco === item && styles.chipTextActive]}>{labelsPreco[item]}</Text>
                </ScalePressable>
              ))}
            </View>
          </Animated.View>

          <Animated.View style={[styles.submitCard, submitAnimation]}>
            <View style={styles.submitSummary}>
              <Text style={styles.submitSummaryTitle}>Pronto para publicar?</Text>
              <Text style={styles.submitSummaryText}>
                {isFormValid
                  ? "Seu encontro esta redondo. Agora e so publicar."
                  : "Se faltar algo, eu vou te mostrar exatamente onde ajustar antes de publicar."}
              </Text>
              <View style={styles.submitStatusRow}>
                <Ionicons
                  name={isFormValid ? "checkmark-circle" : "flash-outline"}
                  size={15}
                  color={isFormValid ? colors.accent : colors.white}
                />
                <Text style={styles.submitStatusText}>
                  {isFormValid ? "Fluxo validado com sucesso." : "Revise os destaques em vermelho antes de publicar."}
                </Text>
              </View>
            </View>
            <ScalePressable
              style={[styles.saveButton, salvando && styles.saveButtonDisabled]}
              onPress={() => void salvarEncontro()}
              disabled={salvando}
              pressedScale={0.97}
            >
              <Text style={styles.saveButtonText}>{salvando ? "Publicando..." : "Publicar encontro"}</Text>
            </ScalePressable>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      {pickerMode ? (
        <DateTimePicker
          value={dataHora}
          mode={pickerMode}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={handleDateTimeChange}
        />
      ) : null}

      <Modal visible={mapaAberto} animationType="slide" onRequestClose={() => setMapaAberto(false)}>
        <SafeAreaView style={styles.mapModalContainer}>
          <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={{
              latitude: draftCoordinate.latitude,
              longitude: draftCoordinate.longitude,
              latitudeDelta: 0.02,
              longitudeDelta: 0.02,
            }}
            onMapReady={() => mapRef.current?.animateToRegion(buildMapRegion(draftCoordinate.latitude, draftCoordinate.longitude))}
            onPress={(event) => { const point = event.nativeEvent.coordinate; setDraftCoordinate(point); mapRef.current?.animateToRegion(buildMapRegion(point.latitude, point.longitude, 0.008)); }}
            onRegionChangeComplete={(region, details) => { if (details?.isGesture !== false) setDraftCoordinate({ latitude: region.latitude, longitude: region.longitude }); }}
          />

          <View pointerEvents="none" style={styles.mapCenterPin}><Ionicons name="location" size={40} color={colors.secondary} /></View>

          <View pointerEvents="box-none" style={styles.mapOverlay}>
            <View style={styles.mapTopChrome}>
              <View style={styles.mapModalHeader}>
                <ScalePressable style={styles.backButton} onPress={() => setMapaAberto(false)} pressedScale={0.94}>
                  <Ionicons name="arrow-back" size={18} color={colors.text} />
                </ScalePressable>
                <View style={styles.mapModalHeaderText}>
                  <Text style={styles.title}>Escolher local do encontro</Text>
                  <Text style={styles.mapModalSubtitle}>Mova o mapa até o pin ficar no local desejado.</Text>
                </View>
              </View>

              <View style={styles.searchPanel}>
                <View style={styles.searchInputWrap}>
                  <ScalePressable accessibilityRole="button" accessibilityLabel="Pesquisar endereço" onPress={() => void handleSearchPlaces()}><Ionicons name="search" size={20} color={colors.secondary} /></ScalePressable>
                  <TextInput
                    value={draftSearchQuery}
                    onChangeText={(value) => { searchVersion.current++; setBuscandoLocais(false); setDraftSearchQuery(value); setSearchResults([]); setLocalSearchError(null); }}
                    onSubmitEditing={() => void handleSearchPlaces()}
                    returnKeyType="search"
                    style={styles.searchInput}
                    placeholder="Ex: Rua dos Pinheiros 220, Sao Paulo"
                    placeholderTextColor={colors.textSoft}
                  />
                  {draftSearchQuery.trim().length > 0 ? (
                    <ScalePressable accessibilityRole="button" accessibilityLabel="Limpar pesquisa" onPress={() => { searchVersion.current++; setBuscandoLocais(false); setDraftSearchQuery(""); setSearchResults([]); setLocalSearchError(null); }} pressedScale={0.9}>
                      <Ionicons name="close-circle" size={18} color={colors.textSoft} />
                    </ScalePressable>
                  ) : null}
                </View>
                <View style={styles.searchHintRow}>
                  <Ionicons name="sparkles-outline" size={14} color={colors.secondary} />
                  <Text style={styles.searchHintText}>Digite um lugar ou endereço e toque na lupa para pesquisar.</Text>
                </View>

                {buscandoLocais ? (
                  <View style={styles.searchFeedbackRow}>
                    <ActivityIndicator size="small" color={colors.secondary} />
                    <Text style={styles.searchFeedbackText}>Buscando enderecos...</Text>
                  </View>
                ) : null}

                {localSearchError ? <Text style={styles.errorText}>{localSearchError}</Text> : null}

                {searchResults.length > 0 ? (
                  <ScrollView style={styles.searchResultsList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                    {searchResults.map((result) => {
                      const preview = formatPlacePreview(result);
                      return (
                        <ScalePressable
                          key={result.place_id}
                          style={styles.searchResultItem}
                          onPress={() => handleSelectSearchResult(result)}
                          pressedScale={0.985}
                        >
                          <Ionicons name="location-outline" size={18} color={colors.secondary} />
                          <View style={styles.searchResultCopy}>
                            <Text style={styles.searchResultTitle}>{preview.title}</Text>
                            <Text style={styles.searchResultSubtitle}>{preview.subtitle}</Text>
                          </View>
                        </ScalePressable>
                      );
                    })}
                  </ScrollView>
                ) : null}
              </View>
            </View>

            <View style={styles.mapFloatingActions}>
              <ScalePressable style={styles.locateFloatingButton} onPress={() => void pickCurrentLocation()} pressedScale={0.94}>
                <Ionicons name="locate-outline" size={18} color={colors.text} />
              </ScalePressable>
            </View>
          </View>

          <View style={styles.mapSheet}>
            <View style={styles.mapSheetHandle} />
            <Text style={styles.mapSheetTitle}>Local selecionado</Text>
            {resolvendoPin ? (
              <View style={styles.mapAddressLoadingRow}>
                <ActivityIndicator size="small" color={colors.secondary} />
                <Text style={styles.mapAddressLoadingText}>Buscando endereco do pin...</Text>
              </View>
            ) : (
              <Text style={styles.mapSheetAddress}>{draftAddress}</Text>
            )}
            <Text style={styles.mapSheetHint}>
              Segure e arraste o pin ou toque no ponto desejado. Depois, confirme o local.
            </Text>
            <View style={styles.mapSheetActions}>
              <Pressable style={styles.primaryActionButton} onPress={() => void confirmMapSelection()}>
                <Text style={styles.primaryActionButtonText}>Confirmar local</Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function createStyles() {
  const { colors, shadows } = friendsZoneTheme;
  return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
  },
  headerText: {
    flex: 1,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
  },
  subtitle: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: 13,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  coverCard: {
    height: 214,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: colors.surfaceMuted,
    ...shadows.card,
  },
  coverPreview: {
    width: "100%",
    height: "100%",
  },
  coverOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
  },
  coverContent: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 16,
    gap: 8,
  },
  coverEditButton: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.94)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.6)",
  },
  coverBadge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.36)",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  coverBadgeText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "700",
  },
  coverTitle: {
    color: colors.white,
    fontSize: 26,
    lineHeight: 31,
    fontWeight: "800",
  },
  coverMeta: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 13,
    fontWeight: "600",
  },
  coverStatsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  coverStatChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.24)",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  coverStatText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "700",
  },
  progressCard: {
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    ...shadows.card,
  },
  progressIcon: {
    marginTop: 1,
  },
  progressContent: {
    flex: 1,
    gap: 4,
  },
  progressTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
  },
  progressText: {
    color: colors.textMuted,
    lineHeight: 19,
    fontSize: 13,
  },
  progressBarTrack: {
    marginTop: 2,
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.surfaceMuted,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: colors.secondary,
  },
  progressMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  progressMetaText: {
    color: colors.textSoft,
    fontSize: 11,
    fontWeight: "700",
  },
  pendingChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  pendingChip: {
    borderRadius: 999,
    backgroundColor: colors.secondarySoft,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pendingChipText: {
    color: colors.secondary,
    fontSize: 11,
    fontWeight: "700",
  },
  successPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    borderRadius: 999,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  successPillText: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: "700",
  },
  sectionCard: {
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 8,
    ...shadows.card,
  },
  fieldHint: { fontSize: 12, color: colors.textMuted, lineHeight: 18, marginTop: 6 },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  sectionDescription: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  label: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: "700",
    color: colors.textSoft,
  },
  input: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.backgroundSoft,
    paddingHorizontal: 12,
    color: colors.text,
  },
  inputError: {
    borderColor: colors.danger,
    backgroundColor: colors.surfaceAlt,
  },
  errorText: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: "600",
  },
  inputButton: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.backgroundSoft,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  inputButtonText: {
    color: colors.text,
    fontWeight: "600",
  },
  locationPickerCard: {
    marginTop: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    padding: 12,
    gap: 10,
  },
  locationPickerHeader: {
    gap: 12,
  },
  locationHighlights: {
    gap: 8,
  },
  locationHighlightCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  locationHighlightText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
  },
  locationPickerCopy: {
    gap: 4,
  },
  locationPickerTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
  },
  locationPickerText: {
    color: colors.textMuted,
    lineHeight: 18,
    fontSize: 12,
  },
  mapButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.action,
  },
  mapButtonText: {
    color: colors.onAction,
    fontWeight: "700",
    fontSize: 13,
  },
  locationSummary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  locationSummaryText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },
  addressStatusRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  addressStatusText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  multiline: {
    minHeight: 110,
    textAlignVertical: "top",
    paddingTop: 12,
  },
  row: {
    flexDirection: "row",
    gap: 8,
  },
  col: {
    flex: 1,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4,
  },
  planList: {
    gap: 10,
    marginTop: 2,
    marginBottom: 6,
  },
  planCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.backgroundSoft,
    padding: 14,
    gap: 6,
  },
  planCardActive: {
    borderColor: colors.secondary,
    backgroundColor: colors.secondarySoft,
  },
  planHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  planName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  planNameActive: {
    color: colors.secondary,
  },
  planBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  planBadgeActive: {
    backgroundColor: colors.surface,
  },
  planBadgeLocked: {
    backgroundColor: colors.surfaceMuted,
  },
  planBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  planBadgeTextActive: {
    color: colors.secondary,
  },
  planBadgeTextLocked: {
    color: colors.textMuted,
  },
  planCapacity: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "800",
  },
  planCapacityActive: {
    color: colors.secondary,
  },
  planDescription: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  capacityInfoCard: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    borderRadius: 14,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  capacityInfoText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.surface,
  },
  chipActive: {
    backgroundColor: colors.action,
    borderColor: colors.action,
  },
  chipError: {
    borderColor: colors.danger,
  },
  chipText: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: "600",
  },
  chipTextActive: {
    color: colors.onAction,
  },
  saveButton: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: colors.action,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: colors.onAction,
    fontSize: 15,
    fontWeight: "700",
  },
  submitCard: {
    borderRadius: 22,
    backgroundColor: colors.text,
    padding: 16,
    gap: 12,
    ...shadows.card,
  },
  submitSummary: {
    gap: 4,
  },
  submitSummaryTitle: {
    color: colors.white,
    fontSize: 17,
    fontWeight: "700",
  },
  submitSummaryText: {
    color: "rgba(255,255,255,0.74)",
    lineHeight: 19,
    fontSize: 13,
  },
  submitStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  submitStatusText: {
    flex: 1,
    color: "rgba(255,255,255,0.86)",
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
  },
  mapModalContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  mapOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "space-between",
  },
  mapCenterPin: { position: "absolute", top: "50%", left: "50%", marginLeft: -20, marginTop: -40, zIndex: 1 },
  mapTopChrome: {
    paddingTop: 8,
    gap: 10,
  },
  mapModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    marginHorizontal: 16,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  mapModalHeaderText: {
    flex: 1,
  },
  mapModalSubtitle: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: 12,
  },
  searchPanel: {
    paddingHorizontal: 16,
    gap: 8,
  },
  searchInputWrap: {
    minHeight: 48,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(255,255,255,0.98)",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    ...shadows.card,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
  },
  searchFeedbackRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchFeedbackText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  searchHintRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  searchHintText: {
    flex: 1,
    color: colors.textSoft,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "600",
  },
  searchResultsList: {
    maxHeight: 220,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.98)",
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    ...shadows.card,
  },
  searchResultItem: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchResultCopy: {
    flex: 1,
    gap: 3,
  },
  searchResultTitle: {
    color: colors.text,
    fontWeight: "700",
    fontSize: 13,
  },
  searchResultSubtitle: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  map: {
    flex: 1,
  },
  centerPinWrap: {
    position: "absolute",
    top: "47%",
    left: "50%",
    marginLeft: -20,
    marginTop: -50,
    width: 40,
    alignItems: "center",
  },
  centerPinShadow: {
    position: "absolute",
    bottom: 2,
    width: 22,
    height: 8,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.18)",
  },
  centerPinStem: {
    width: 4,
    height: 14,
    borderRadius: 999,
    backgroundColor: colors.secondary,
    marginTop: 28,
  },
  centerPinHead: {
    position: "absolute",
    top: 0,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.white,
    ...shadows.card,
  },
  mapFloatingActions: {
    position: "absolute",
    right: 16,
    bottom: 250,
    gap: 10,
  },
  locateFloatingButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.98)",
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  mapSheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    padding: 16,
    paddingBottom: 24,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    gap: 10,
    borderTopWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  mapSheetHandle: {
    alignSelf: "center",
    width: 42,
    height: 5,
    borderRadius: 999,
    backgroundColor: colors.borderStrong,
    marginBottom: 4,
  },
  mapSheetTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  mapSheetAddress: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "600",
  },
  mapAddressLoadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  mapAddressLoadingText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  mapCoordinateChip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    backgroundColor: colors.secondarySoft,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  mapCoordinateText: {
    color: colors.secondary,
    fontSize: 11,
    fontWeight: "700",
  },
  mapSheetHint: {
    color: colors.textMuted,
    lineHeight: 18,
    fontSize: 12,
  },
  mapSheetActions: {
    flexDirection: "row-reverse",
    gap: 8,
    marginTop: 4,
  },
  secondaryActionButton: {
    flex: 0.95,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
  },
  secondaryActionButtonText: {
    color: colors.text,
    fontWeight: "700",
    fontSize: 13,
  },
  primaryActionButton: {
    flex: 1.3,
    minHeight: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.action,
  },
  primaryActionButtonText: {
    color: colors.onAction,
    fontWeight: "700",
    fontSize: 13,
  },
});
}
