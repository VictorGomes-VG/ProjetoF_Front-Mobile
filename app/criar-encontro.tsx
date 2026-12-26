import { useEffect, useRef, useState } from "react";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import {
  ActivityIndicator,
  Animated,
  Alert,
  Image,
  Keyboard,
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
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import MapView from "../src/components/AppMap";
import { useAuthSession } from "./data/authStore";
import ScalePressable from "./components/ScalePressable";
import EventEmojiPicker from "./components/EventEmojiPicker";
import { isSingleEventEmoji } from "./utils/eventEmoji";
import { addEncontro } from "./data/encontrosStore";
import { getGroup, uploadEventPhotos, type Community, type SelectedPhoto } from "./services/friendZoneApi";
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
  musica: "Música",
  cafe: "Café",
};

const labelsPreco: Record<EncontroPreco, string> = {
  gratis: "Grátis",
  pago: "Pago",
};

const DEFAULT_COORDINATE = {
  latitude: -23.5606,
  longitude: -46.6614,
};

function formatSelectedAddress(placeName: string | null, street?: string) {
  // The API accepts at most 160 UTF-16 units; avoid cutting a surrogate pair.
  return [placeName, street].filter(Boolean).join(" · ").slice(0, 160).replace(/[\uD800-\uDBFF]$/, "");
}

const coverByType: Record<EncontroTipo, string> = {
  esporte: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1200&q=80",
  networking: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80",
  games: "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80",
  musica: "https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=1200&q=80",
  cafe: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80",
};

type FieldKey = "titulo" | "palavra" | "descricao" | "cidade" | "dataHora" | "comunidadeTags" | "local" | "capacity" | "pinEmoji";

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

function parseEventDateTime(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return new Date(NaN);
  const parsed = new Date(`${date}T${time}:00`);
  if (!Number.isFinite(parsed.getTime()) || formatDateValue(parsed) !== date || formatTimeValue(parsed) !== time) return new Date(NaN);
  return parsed;
}

function localizedDate(date: string) {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function buildValidationErrors(input: {
  titulo: string;
  palavra: string;
  descricao: string;
  cidade: string;
  dataHora: Date;
  comunidadeTags: string[];
  selectedCoordinate: { latitude: number; longitude: number } | null;
}) {
  const errors: Partial<Record<FieldKey, string>> = {};

  if (!/^[\p{L}\p{M}\p{N}_-]{2,40}$/u.test(input.palavra.trim())) errors.palavra = "Use uma palavra de 2 a 40 caracteres, sem espaços.";

  if (!input.titulo.trim()) {
    errors.titulo = "Informe o título do encontro.";
  }

  if (!input.descricao.trim()) {
    errors.descricao = "Descreva o clima do encontro para atrair as pessoas certas.";
  }

  if (!input.cidade.trim()) {
    errors.cidade = "Informe a cidade.";
  }

  if (!input.selectedCoordinate) {
    errors.local = "Marque o local no mapa.";
  }

  if (input.comunidadeTags.length === 0) {
    errors.comunidadeTags = "Selecione pelo menos um interesse.";
  }

  if (!Number.isFinite(input.dataHora.getTime()) || input.dataHora.getTime() <= Date.now()) {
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
    titulo: "Título",
    palavra: "Palavra do encontro",
    descricao: "Descrição",
    cidade: "Cidade",
    dataHora: "Data e hora",
    comunidadeTags: "Interesses",
    local: "Local no mapa",
    capacity: "Quantidade de pessoas",
    pinEmoji: "Emoji",
  };

  return (Object.keys(errors) as FieldKey[]).map((field) => labels[field]);
}

export default function CriarEncontro() {
  const params = useLocalSearchParams<{ communityId?: string }>();
  const communityId = typeof params.communityId === "string" ? params.communityId : undefined;
  const [community, setCommunity] = useState<Community | null>(null);
  const [communityError, setCommunityError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setCommunity(null);
    setCommunityError(null);
    if (communityId) void getGroup(communityId).then(group => {
      if (!active) return;
      if (!group.isMember || !group.canCreateEvents) setCommunityError("Você não tem permissão para criar encontros nesta comunidade.");
      else setCommunity(group);
    }).catch(() => { if (active) setCommunityError("Não foi possível verificar a comunidade. Volte e tente novamente."); });
    return () => { active = false; };
  }, [communityId]);
  useThemeSettings();
  const styles = createStyles();
  const { colors } = friendsZoneTheme;
  const session = useAuthSession();
  const heroAnimation = useEntranceAnimation({ delay: 40, distance: 24, scaleFrom: 0.99 });
  const sectionOneAnimation = useEntranceAnimation({ delay: 180, distance: 30, scaleFrom: 0.985 });
  const sectionTwoAnimation = useEntranceAnimation({ delay: 260, distance: 30, scaleFrom: 0.985 });
  const sectionThreeAnimation = useEntranceAnimation({ delay: 340, distance: 30, scaleFrom: 0.985 });
  const { location: userLocation, refreshLocation } = useUserLocation();
  const mapRef = useRef<MapView | null>(null);
  const formScroll = useRef<ScrollView | null>(null);
  const saving = useRef(false);
  const geocodeVersion = useRef(0);
  const searchVersion = useRef(0);
  const mapWasDragged = useRef(false);

  const [salvando, setSalvando] = useState(false);
  const [step, setStep] = useState<"form" | "review" | "done">("form");
  const [publishError, setPublishError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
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
  const [webDate, setWebDate] = useState(() => formatDateValue(dataHora));
  const [webTime, setWebTime] = useState(() => formatTimeValue(dataHora));
  const [timeZoneId, setTimeZoneId] = useState("America/Sao_Paulo");
  const [pickerMode, setPickerMode] = useState<"date" | "time" | null>(null);
  const [tipo, setTipo] = useState<EncontroTipo>("networking");
  const [comunidadeTags, setComunidadeTags] = useState<string[]>(["Tech"]);
  const [preco, setPreco] = useState<EncontroPreco>("gratis");
  const [isPrivate, setIsPrivate] = useState(false);
  const [selectedCoordinate, setSelectedCoordinate] = useState<{ latitude: number; longitude: number } | null>(null);
  const [draftCoordinate, setDraftCoordinate] = useState(DEFAULT_COORDINATE);
  const [draftPlaceName, setDraftPlaceName] = useState<string | null>(null);
  const [selectedPlaceName, setSelectedPlaceName] = useState<string | null>(null);
  const [draftAddress, setDraftAddress] = useState("Procure um endereco ou mova o pin no mapa.");
  const [draftSearchQuery, setDraftSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchPlaceResult[]>([]);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const maxEventCapacity = session.user?.maxEventCapacity ?? 100;
  const [capacityText, setCapacityText] = useState("4");
  const capacity = Number(capacityText);
  const capacityValid = Number.isInteger(capacity) && capacity >= 2 && capacity <= maxEventCapacity;

  const data = Platform.OS === "web" ? webDate : formatDateValue(dataHora);
  const hora = Platform.OS === "web" ? webTime : formatTimeValue(dataHora);
  const reviewTime = parseEventDateTime(data, hora);
  const fieldErrors = buildValidationErrors({
    titulo,
    palavra,
    descricao,
    cidade,
    dataHora: eventWallTimeToDate(reviewTime, timeZoneId),
    comunidadeTags,
    selectedCoordinate,
  });

  if (!capacityValid) fieldErrors.capacity = `Escolha de 2 a ${maxEventCapacity} pessoas.`;
  if (!isSingleEventEmoji(pinEmoji)) fieldErrors.pinEmoji = "Escolha um único emoji.";
  const isFormValid = Object.keys(fieldErrors).length === 0;
  const pendingLabels = buildPendingLabels(fieldErrors);
  const zoneLabel = eventTimeZones.find((zone) => zone.id === timeZoneId)?.label;
  const coverPreview = fotos[0]?.uri || coverByType[tipo];

  async function applyCoordinateDetails(latitude: number, longitude: number, placeName: string | null) {
    const version = ++geocodeVersion.current;
    setEndereco(formatSelectedAddress(placeName));
    if (Platform.OS === "web") return;
    setResolvendoEndereco(true);
    setCidade("");
    setBairro("");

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

        if (formattedAddress) setEndereco(formatSelectedAddress(placeName, formattedAddress));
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
    setPhotoError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: 5, quality: 0.8 });
      if (!result.canceled) setFotos(result.assets.slice(0, 5).map((asset) => ({ uri: asset.uri, mimeType: asset.mimeType })));
    } catch {
      setPhotoError("Não foi possível abrir suas fotos. Tente novamente.");
    }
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
    if (!mapaAberto || Platform.OS === "web") {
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
    geocodeVersion.current++;
    setResolvendoEndereco(false);
    mapWasDragged.current = false;
    setDraftCoordinate(baseCoordinate);
    setDraftPlaceName(selectedCoordinate ? selectedPlaceName : null);
    setDraftAddress(endereco || (Platform.OS === "web" ? "Marque o ponto no mapa. Você poderá preencher o endereço depois." : "Procure um endereço ou mova o mapa por baixo do pin."));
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
    setDraftPlaceName(null);
    setDraftCoordinate(current);
    mapRef.current?.animateToRegion(buildMapRegion(current.latitude, current.longitude));
  }

  async function confirmMapSelection() {
    setSelectedCoordinate(draftCoordinate);
    setSelectedPlaceName(draftPlaceName);
    setMapaAberto(false);
    await applyCoordinateDetails(draftCoordinate.latitude, draftCoordinate.longitude, draftPlaceName);
  }

  function handleSelectSearchResult(result: SearchPlaceResult) {
    const latitude = Number(result.lat);
    const longitude = Number(result.lon);
    const nextCoordinate = { latitude, longitude };
    const preview = formatPlacePreview(result);

    setDraftPlaceName(null);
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

  function reviewEvent() {
    setSubmitAttempted(true);
    if (!isFormValid || resolvendoEndereco) {
      formScroll.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    Keyboard.dismiss();
    setPublishError(null);
    setStep("review");
  }

  function goBack() {
    if (saving.current) return;
    if (step === "review" && !createdEventId) setStep("form");
    else if (createdEventId) router.replace("/tabs/locais");
    else router.back();
  }

  async function salvarEncontro() {
    if (saving.current || step !== "review") return;
    if (communityId && (!community || communityError)) { setPublishError(communityError ?? "Aguarde a verificação da comunidade."); return; }
    if (!createdEventId && (!isFormValid || resolvendoEndereco || !selectedCoordinate)) {
      setSubmitAttempted(true);
      setStep("form");
      return;
    }

    saving.current = true;
    setSalvando(true);
    setPublishError(null);
    let eventId = createdEventId;
    try {
      if (!eventId && selectedCoordinate) {
        const novo = await addEncontro({
          communityId,
          attendanceWord: palavra.trim(),
          titulo: titulo.trim(),
          descricao: descricao.trim(),
          tipo,
          comunidadeTags,
          pinEmoji,
          isPrivate,
          preco,
          data,
          hora,
          timeZoneId,
          anfitriao: session.user?.fullName ?? "Você",
          cidade: cidade.trim(),
          bairro: bairro.trim() || "Não informado",
          endereco: endereco.trim() || "Local marcado no mapa",
          participantes: 1,
          capacidade: capacity,
          latitude: selectedCoordinate.latitude,
          longitude: selectedCoordinate.longitude,
        });
        eventId = novo.id;
        setCreatedEventId(eventId);
      }
      if (!eventId) return;
      if (fotos.length) await uploadEventPhotos(eventId, fotos);
      setStep("done");
    } catch (error) {
      setPublishError(eventId
        ? "O encontro já foi criado, mas as fotos não foram enviadas. Você pode tentar de novo ou ir para Meus encontros."
        : error instanceof Error ? error.message : "Não foi possível publicar o encontro. Tente novamente.");
    } finally {
      saving.current = false;
      setSalvando(false);
    }
  }

  const tituloState = getFieldState("titulo");
  const descricaoState = getFieldState("descricao");
  const cidadeState = getFieldState("cidade");
  const dataHoraState = getFieldState("dataHora");
  const comunidadeState = getFieldState("comunidadeTags");
  const localState = getFieldState("local");

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        <Animated.View style={[styles.header, heroAnimation]}>
          <ScalePressable accessibilityRole="button" accessibilityLabel="Voltar" disabled={salvando} style={styles.backButton} onPress={goBack} pressedScale={0.94}>
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </ScalePressable>
          <View style={styles.headerText}>
            <Text accessibilityRole="header" style={styles.title}>{step === "form" ? "Criar encontro" : step === "review" ? "Revisar encontro" : "Encontro publicado"}</Text>
            {step !== "done" && <Text style={styles.subtitle}>{step === "form" ? "1 de 2 · Preencha os detalhes" : "2 de 2 · Confira antes de publicar"}</Text>}
          </View>
        </Animated.View>

        <ScrollView ref={formScroll} style={[styles.flex, step !== "form" && styles.hidden]} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {communityId && <View style={styles.validation}><Text>{communityError ?? (community ? `Exclusivo para membros de ${community.name}.` : "Verificando comunidade...")}</Text></View>}
          {submitAttempted && !isFormValid && <View style={styles.validation}>
            <Text accessibilityRole="alert" style={styles.validationTitle}>Revise os campos abaixo</Text>
            <Text style={styles.sectionDescription}>{pendingLabels.join(" · ")}</Text>
          </View>}
          <Animated.View style={[styles.sectionCard, sectionOneAnimation]}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Sobre o encontro</Text>

            <Text style={styles.sectionDescription}>Campos marcados com * são obrigatórios.</Text>
            <Text style={styles.label}>Título *</Text>
            <TextInput
              accessibilityLabel="Título"
              maxLength={120}
              value={titulo}
              onChangeText={setTitulo}
              style={[styles.input, tituloState.invalid && styles.inputError]}
              placeholder="Ex.: Café para conhecer gente nova"
              placeholderTextColor={colors.textSoft}
            />
            {tituloState.invalid ? <Text style={styles.errorText}>{tituloState.message}</Text> : null}

            <Text style={styles.label}>Palavra do encontro *</Text>
            <TextInput accessibilityLabel="Palavra do encontro" value={palavra} onChangeText={setPalavra} style={[styles.input, submitAttempted && fieldErrors.palavra && styles.inputError]} placeholder="Ex.: amizade" placeholderTextColor={colors.textSoft} maxLength={40} autoCapitalize="none" />
            <Text style={styles.sectionDescription}>Os convidados verão a palavra após confirmar presença no dia.</Text>
            {submitAttempted && fieldErrors.palavra ? <Text style={styles.errorText}>{fieldErrors.palavra}</Text> : null}

            <Text style={styles.label}>Descrição *</Text>
            <TextInput
              accessibilityLabel="Descrição"
              maxLength={1000}
              value={descricao}
              onChangeText={setDescricao}
              style={[styles.input, styles.multiline, descricaoState.invalid && styles.inputError]}
              placeholder="O que vocês vão fazer juntos?"
              placeholderTextColor={colors.textSoft}
              multiline
            />
            {descricaoState.invalid ? <Text style={styles.errorText}>{descricaoState.message}</Text> : null}
            <Pressable accessibilityRole="button" accessibilityLabel="Escolher fotos" style={styles.photoButton} onPress={() => void pickImageFromGallery()}>
              <Ionicons name="image-outline" size={20} color={colors.secondary} />
              <Text style={styles.inputButtonText}>{fotos.length ? `${fotos.length} de 5 fotos selecionadas` : "Adicionar fotos (opcional)"}</Text>
            </Pressable>
            {fotos.length > 0 && <Pressable accessibilityRole="button" onPress={() => setFotos([])} style={styles.clearPhotos}>
              <Text style={styles.inputButtonText}>Remover fotos</Text>
            </Pressable>}
            {photoError && <Text accessibilityRole="alert" style={styles.errorText}>{photoError}</Text>}
          </Animated.View>

          <Animated.View style={[styles.sectionCard, sectionTwoAnimation]}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Onde e quando</Text>
            <ScalePressable accessibilityRole="button" accessibilityLabel={selectedCoordinate ? "Alterar local no mapa" : "Selecionar no mapa"} accessibilityHint="Campo obrigatório" style={[styles.mapButton, localState.invalid && styles.inputError]} onPress={openMapPicker} pressedScale={0.97}>
              <Ionicons name={selectedCoordinate ? "location" : "map-outline"} size={18} color={colors.text} />
              <Text style={styles.locationLabel}>{selectedCoordinate ? "Local marcado · alterar no mapa" : "Selecionar no mapa *"}</Text>
            </ScalePressable>
            {localState.invalid && <Text style={styles.errorText}>{localState.message}</Text>}
            <Text style={styles.label}>Cidade *</Text>
            <TextInput
              accessibilityLabel="Cidade"
              value={cidade}
              onChangeText={setCidade}
              editable={!resolvendoEndereco}
              style={[styles.input, cidadeState.invalid && styles.inputError]}
              placeholder="Ex.: São Paulo"
              placeholderTextColor={colors.textSoft}
            />
            {cidadeState.invalid ? <Text style={styles.errorText}>{cidadeState.message}</Text> : null}

            <Text style={styles.label}>Bairro (opcional)</Text>
            <TextInput
              accessibilityLabel="Bairro (opcional)"
              value={bairro}
              onChangeText={setBairro}
              editable={!resolvendoEndereco}
              style={styles.input}
              placeholder="Ex: Pinheiros"
              placeholderTextColor={colors.textSoft}
            />

            <Text style={styles.label}>Endereço ou ponto de referência (opcional)</Text>
            <TextInput
              accessibilityLabel="Endereço ou ponto de referência (opcional)"
              value={endereco}
              onChangeText={setEndereco}
              editable={!resolvendoEndereco}
              style={styles.input}
              placeholder="Ex: Rua dos Pinheiros, 220"
              placeholderTextColor={colors.textSoft}
            />

            {resolvendoEndereco ? (
              <View style={styles.addressStatusRow}>
                <ActivityIndicator size="small" color={colors.secondary} />
                <Text style={styles.addressStatusText}>Buscando o endereço do ponto marcado…</Text>
              </View>
            ) : null}

            <View style={styles.row}>
              <View style={styles.col}>
                <Text style={styles.label}>{Platform.OS === "web" ? "Data (AAAA-MM-DD) *" : "Data *"}</Text>
                {Platform.OS === "web"
                  ? <TextInput accessibilityLabel="Data (AAAA-MM-DD)" value={webDate} onChangeText={setWebDate} maxLength={10} style={[styles.input, dataHoraState.invalid && styles.inputError]} />
                  : <ScalePressable accessibilityRole="button" accessibilityLabel={`Data: ${localizedDate(data)}`} style={[styles.inputButton, dataHoraState.invalid && styles.inputError]} onPress={() => openPicker("date")} pressedScale={0.985}>
                    <Ionicons name="calendar-outline" size={16} color={colors.textSoft} />
                    <Text style={styles.inputButtonText}>{localizedDate(data)}</Text>
                  </ScalePressable>}
              </View>
              <View style={styles.col}>
                <Text style={styles.label}>{Platform.OS === "web" ? "Hora (HH:MM) *" : "Hora *"}</Text>
                {Platform.OS === "web"
                  ? <TextInput accessibilityLabel="Hora (HH:MM)" value={webTime} onChangeText={setWebTime} maxLength={5} style={[styles.input, dataHoraState.invalid && styles.inputError]} />
                  : <ScalePressable accessibilityRole="button" accessibilityLabel={`Hora: ${hora}`} style={[styles.inputButton, dataHoraState.invalid && styles.inputError]} onPress={() => openPicker("time")} pressedScale={0.985}>
                    <Ionicons name="time-outline" size={16} color={colors.textSoft} />
                    <Text style={styles.inputButtonText}>{hora}</Text>
                  </ScalePressable>}
              </View>
            </View>
            {dataHoraState.invalid ? <Text style={styles.errorText}>{dataHoraState.message}</Text> : null}
            <Text style={styles.label}>Fuso horário do local do encontro</Text>
            <View style={styles.chipsRow}>{eventTimeZones.map((zone) => <ScalePressable key={zone.id} accessibilityRole="button" accessibilityState={{ selected: timeZoneId === zone.id }} onPress={() => setTimeZoneId(zone.id)} style={[styles.chip, timeZoneId === zone.id && styles.chipActive]}><Text style={[styles.chipText, timeZoneId === zone.id && styles.chipTextActive]}>{zone.label}</Text></ScalePressable>)}</View>
          </Animated.View>

          <Animated.View style={[styles.sectionCard, sectionThreeAnimation]}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Formato do encontro</Text>

            <Text style={styles.label}>Quantidade de pessoas *</Text>
            <TextInput accessibilityLabel="Quantidade de pessoas incluindo o organizador" keyboardType="number-pad" value={capacityText} onChangeText={setCapacityText} style={styles.input} />
            <Text style={styles.fieldHint}>Inclua você na contagem. Limite: {maxEventCapacity} pessoas.</Text>
            {!capacityValid && submitAttempted && <Text style={styles.errorText}>{fieldErrors.capacity}</Text>}
            <Text style={styles.label}>Emoji do encontro no mapa</Text>
            <EventEmojiPicker value={pinEmoji} onChange={setPinEmoji} />
            {fieldErrors.pinEmoji && submitAttempted && <Text style={styles.errorText}>{fieldErrors.pinEmoji}</Text>}
            <Text style={styles.label}>Tipo</Text>
            <View style={styles.chipsRow}>
              {tipos.map((item) => (
                <ScalePressable key={item} accessibilityRole="button" accessibilityState={{ selected: tipo === item }} onPress={() => setTipo(item)} style={[styles.chip, tipo === item && styles.chipActive]} pressedScale={0.96}>
                  <Text style={[styles.chipText, tipo === item && styles.chipTextActive]}>{labelsTipo[item]}</Text>
                </ScalePressable>
              ))}
            </View>

            <Text style={styles.label}>Interesses *</Text>
            <View style={styles.chipsRow}>
              {comunidadeTagsDisponiveis.map((tag) => {
                const selected = comunidadeTags.includes(tag);
                return (
                  <ScalePressable
                    key={tag}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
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
            <Text style={styles.label}>Preço</Text>
            <View style={styles.chipsRow}>
              {precos.map((item) => (
                <ScalePressable key={item} accessibilityRole="button" accessibilityState={{ selected: preco === item }} onPress={() => setPreco(item)} style={[styles.chip, preco === item && styles.chipActive]} pressedScale={0.96}>
                  <Text style={[styles.chipText, preco === item && styles.chipTextActive]}>{labelsPreco[item]}</Text>
                </ScalePressable>
              ))}
            </View>
          </Animated.View>

        </ScrollView>

        {step === "review" && <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.sectionDescription}>Veja o cartão e confira os dados antes de publicar.</Text>
          <View style={styles.previewCard}>
            <View style={styles.previewCover}>
              <Image accessible={false} source={{ uri: coverPreview }} style={styles.previewImage} />
              <View style={styles.previewBadge}>
                <Text style={styles.previewBadgeText}>{pinEmoji}  {labelsTipo[tipo]}</Text>
              </View>
            </View>
            <View style={styles.previewBody}>
              <View style={styles.chipsRow}>
                <Text style={styles.previewPill}>{labelsPreco[preco]}</Text>
                <Text style={styles.previewPill}>{isPrivate ? "Privado · requer aprovação" : "Público"}</Text>
              </View>
              <Text accessibilityRole="header" style={styles.previewTitle}>{titulo.trim()}</Text>
              <Text numberOfLines={2} style={styles.previewText}>{descricao.trim()}</Text>
              <View style={styles.chipsRow}>
                {comunidadeTags.slice(0, 3).map((tag) => <Text key={tag} style={styles.previewTag}>{tag}</Text>)}
              </View>
              <View style={styles.previewDetail}>
                <Ionicons name="calendar-outline" size={17} color={colors.secondary} />
                <Text style={styles.previewText}>{localizedDate(data)} às {hora} · {zoneLabel}</Text>
              </View>
              <View style={styles.previewDetail}>
                <Ionicons name="location-outline" size={17} color={colors.secondary} />
                <Text style={styles.previewText}>{[bairro.trim(), cidade.trim()].filter(Boolean).join(", ")}</Text>
              </View>
              <View style={styles.previewFooter}>
                <Text style={styles.previewText}>Com {session.user?.fullName ?? "você"}</Text>
                <Text style={styles.previewPill}>{capacity - 1} {capacity === 2 ? "vaga" : "vagas"}</Text>
              </View>
            </View>
          </View>
          <View style={styles.sectionCard}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Antes de publicar</Text>
            <Text style={styles.sectionDescription}>{isPrivate ? "O encontro aparece no mapa. Você aprova ou recusa as solicitações de participação." : "Qualquer pessoa pode entrar enquanto houver vagas."}</Text>
            <Text style={styles.sectionDescription}>Local marcado: {endereco.trim() || "ponto no mapa"}</Text>
            {fotos.length > 0 && <Text style={styles.sectionDescription}>Fotos selecionadas: {fotos.length}</Text>}
          </View>
          {publishError && <View style={styles.validation}><Text accessibilityRole="alert" style={styles.validationTitle}>{publishError}</Text></View>}
        </ScrollView>}
        {step === "done" && <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
          <View style={styles.sectionCard}>
            <Ionicons name="checkmark-circle" size={34} color={colors.secondary} />
            <Text accessibilityLiveRegion="polite" style={styles.sectionTitle}>Tudo pronto!</Text>
            <Text style={styles.sectionDescription}>Seu encontro foi publicado. Você pode acompanhá-lo em Meus encontros.</Text>
          </View>
        </ScrollView>}

        <View style={styles.actionFooter}>
          {step === "review" && !createdEventId && <Pressable accessibilityRole="button" style={styles.backToForm} disabled={salvando} onPress={() => setStep("form")}>
            <Text style={styles.inputButtonText}>Voltar e editar</Text>
          </Pressable>}
          {step === "review" && createdEventId && !salvando && <Pressable accessibilityRole="button" style={styles.backToForm} onPress={() => router.replace("/tabs/locais")}>
            <Text style={styles.inputButtonText}>Ir para Meus encontros</Text>
          </Pressable>}
          <ScalePressable
            accessibilityRole="button"
            accessibilityState={{ disabled: salvando || resolvendoEndereco, busy: salvando || resolvendoEndereco }}
            style={[styles.saveButton, (salvando || resolvendoEndereco) && styles.saveButtonDisabled]}
            disabled={salvando || resolvendoEndereco}
            onPress={step === "form" ? reviewEvent : step === "review" ? () => void salvarEncontro() : () => router.replace("/tabs/locais")}
            pressedScale={0.98}
          >
            {salvando && <ActivityIndicator color={colors.onAction} />}
            <Text style={styles.saveButtonText}>{step === "form" ? "Revisar encontro" : step === "done" ? "Abrir Meus encontros" : salvando ? (createdEventId ? "Enviando fotos..." : "Publicando...") : createdEventId ? "Tentar enviar fotos novamente" : "Publicar encontro"}</Text>
            {!salvando && <Ionicons name={step === "review" ? "checkmark" : "arrow-forward"} size={18} color={colors.onAction} />}
          </ScalePressable>
        </View>
      </KeyboardAvoidingView>

      {pickerMode ? (
        <DateTimePicker
          value={dataHora}
          mode={pickerMode}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={handleDateTimeChange}
        />
      ) : null}

      {mapaAberto && <Modal visible animationType="slide" onRequestClose={() => setMapaAberto(false)}>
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
            onPress={(event) => { const point = event.nativeEvent.coordinate; setDraftPlaceName(null); setDraftCoordinate(point); mapRef.current?.animateToRegion(buildMapRegion(point.latitude, point.longitude, 0.008)); }}
            onPoiClick={(event) => { const { coordinate, name } = event.nativeEvent; setDraftPlaceName(name?.trim() || null); setDraftCoordinate(coordinate); setDraftAddress(""); mapRef.current?.animateToRegion(buildMapRegion(coordinate.latitude, coordinate.longitude, 0.008)); }}
            onPanDrag={() => { mapWasDragged.current = true; }}
            onRegionChangeComplete={(region, details) => { if (details?.isGesture === true || mapWasDragged.current) { mapWasDragged.current = false; setDraftPlaceName(null); setDraftCoordinate({ latitude: region.latitude, longitude: region.longitude }); } }}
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

              {Platform.OS !== "web" && <View style={styles.searchPanel}>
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
              </View>}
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
            {draftPlaceName && <Text accessibilityLiveRegion="polite" style={styles.mapSheetTitle}>{draftPlaceName}</Text>}
            {resolvendoPin ? (
              <View style={styles.mapAddressLoadingRow}>
                <ActivityIndicator size="small" color={colors.secondary} />
                <Text style={styles.mapAddressLoadingText}>Buscando endereco do pin...</Text>
              </View>
            ) : (
              <Text style={styles.mapSheetAddress}>{draftAddress}</Text>
            )}
            <Text style={styles.mapSheetHint}>
              Mova o mapa, toque em um ponto ou selecione um estabelecimento. Depois, confirme o local.
            </Text>
            <View style={styles.mapSheetActions}>
              <Pressable accessibilityRole="button" style={styles.primaryActionButton} onPress={() => void confirmMapSelection()}>
                <Text style={styles.primaryActionButtonText}>Confirmar local</Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </Modal>}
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
    alignSelf: "center",
    width: "100%",
    maxWidth: 640,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
  },
  headerText: {
    flex: 1,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 16,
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
    paddingBottom: 20,
    gap: 14,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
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
    flexShrink: 1,
    color: colors.text,
    fontWeight: "600",
  },
  mapButton: { minHeight: 48, borderRadius: 14, padding: 12, gap: 8, flexDirection: "row", alignItems: "center", backgroundColor: colors.secondarySoft, borderWidth: 1, borderColor: colors.border },
  locationLabel: { color: colors.text, flex: 1, fontWeight: "700" },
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
  chip: {
    minHeight: 44,
    justifyContent: "center",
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
    padding: 10,
    flexDirection: "row",
    gap: 8,
    borderRadius: 14,
    backgroundColor: colors.action,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    flexShrink: 1,
    textAlign: "center",
    color: colors.onAction,
    fontSize: 15,
    fontWeight: "700",
  },
  hidden: { display: "none" },
  validation: { borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.surface, borderRadius: 14, padding: 14, gap: 5 },
  validationTitle: { color: colors.danger, fontWeight: "700", lineHeight: 21 },
  photoButton: { alignItems: "center", flexDirection: "row", gap: 8, minHeight: 46, paddingHorizontal: 12, marginTop: 4, borderRadius: 14, borderColor: colors.border, borderWidth: 1, backgroundColor: colors.surfaceAlt },
  clearPhotos: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: 10 },
  previewCard: { borderRadius: 22, overflow: "hidden", borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  previewCover: { height: 165, backgroundColor: colors.secondarySoft },
  previewImage: { width: "100%", height: "100%" },
  previewBadge: { position: "absolute", left: 14, top: 14, backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 11, paddingVertical: 6 },
  previewBadgeText: { color: colors.text, fontWeight: "800", fontSize: 13 },
  previewBody: { padding: 16, gap: 10 },
  previewTitle: { color: colors.text, fontSize: 23, fontWeight: "800" },
  previewText: { color: colors.textMuted, fontSize: 14, lineHeight: 21, flexShrink: 1 },
  previewPill: { backgroundColor: colors.secondarySoft, color: colors.text, fontSize: 13, fontWeight: "700", borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5, maxWidth: "100%" },
  previewTag: { backgroundColor: colors.surfaceAlt, color: colors.text, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4, fontSize: 12, maxWidth: "100%" },
  previewDetail: { flexDirection: "row", alignItems: "center", gap: 8 },
  previewFooter: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 },
  actionFooter: { alignSelf: "center", width: "100%", maxWidth: 640, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 10, backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.border },
  backToForm: { minHeight: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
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
