import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useDiscovery } from "../data/discoveryStore";
import DiscoveryControls from "../components/DiscoveryControls";
import { useDiscoveryClock } from "../hooks/useDiscoveryClock";
import { discoveryDateRange, localDateKey, matchesDiscoveryDate, discoveryPeriods } from "../../src/utils/discoveryPeriod";
import { resetDiscoveryFilters, useDiscoveryFilter } from "../data/discoveryFilters";
import { type Encontro, type EncontroPreco, type EncontroTipo } from "../data/mockEncontros";
import FloatingCreateButton from "../components/FloatingCreateButton";
import SkeletonBlock from "../components/SkeletonBlock";
import ScalePressable from "../components/ScalePressable";
import AvaliacaoInfo, { getMedalhaAvaliacao } from "../components/AvaliacaoInfo";
import { useUserLocation } from "../hooks/useUserLocation";
import { useEntranceAnimation } from "../hooks/useEntranceAnimation";
import { friendsZoneTheme, useThemeSettings } from "../theme";
import { MeetupHero } from "../../src/components/MeetupHero";

type TipoFiltro = "todos" | EncontroTipo;
type PrecoFiltro = "todos" | EncontroPreco;

const labelTipo: Record<EncontroTipo, string> = {
  esporte: "Esporte",
  networking: "Networking",
  games: "Games",
  musica: "Música",
  cafe: "Café",
};

const tipos: TipoFiltro[] = ["todos", "cafe", "esporte", "games", "musica", "networking"];
const categoryIcons: Record<TipoFiltro, keyof typeof Ionicons.glyphMap> = {
  todos: "apps-outline", esporte: "football-outline", networking: "people-outline",
  games: "game-controller-outline", musica: "musical-notes-outline", cafe: "cafe-outline",
};
const precos: PrecoFiltro[] = ["todos", "gratis", "pago"];

const labelTipoFiltro: Record<TipoFiltro, string> = {
  todos: "Todos",
  esporte: "Esporte",
  networking: "Networking",
  games: "Games",
  musica: "Música",
  cafe: "Café",
};

const labelPrecoFiltro: Record<PrecoFiltro, string> = {
  todos: "Qualquer preço",
  gratis: "Grátis",
  pago: "Pago",
};

const distanceOptionsKm = [2, 5, 10, 20, 50];

type CalendarTarget = "inicio" | "fim";

const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"];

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

const imageByTipo: Record<EncontroTipo, string> = {
  esporte: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1200&q=80",
  networking: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80",
  games: "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80",
  musica: "https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=1200&q=80",
  cafe: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80",
};

function CardEncontro({ item, index }: { item: Encontro; index: number }) {
  const styles = createStyles();
  const vagasRestantes = item.capacidade - item.participantes;
  const statusVaga = vagasRestantes > 0 ? `${vagasRestantes} ${vagasRestantes === 1 ? "vaga" : "vagas"}` : "Lotado";
  const [year, month, day] = item.data.split("-");
  const dateParts = year && month && day ? `${day}/${month}` : item.data;
  const medalha = getMedalhaAvaliacao(item.nota, item.totalAvaliacoes);
  const entrance = useEntranceAnimation({ delay: 80 + index * 70, distance: 22, scaleFrom: 0.985 });

  return (
    <Animated.View style={entrance}>
      <ScalePressable
        style={styles.card}
        accessibilityRole="button"
        accessibilityLabel={`${item.titulo}, ${item.bairro}, ${dateParts} às ${item.hora}, ${statusVaga}`}
        onPress={() =>
          router.push({
            pathname: "/detalhes",
            params: {
              id: item.id,
              nome: item.titulo,
              tipo: labelTipo[item.tipo],
              descricao: item.descricao,
            },
          })
        }
        pressedScale={0.985}
      >
        <View style={styles.imageWrap}><Image accessible={false} source={{ uri: item.imagemUrl?.startsWith("http") ? item.imagemUrl : imageByTipo[item.tipo] }} style={styles.image} /><View style={styles.imageBadge}><Ionicons name={categoryIcons[item.tipo]} size={13} color="#153728" /><Text style={styles.imageBadgeText}>{labelTipo[item.tipo]}</Text></View></View>
        <View style={styles.cardBody}>
          <View style={styles.badgeRow}>
            <View style={[styles.badge, item.preco === "gratis" ? styles.badgeFree : styles.badgePaid]}>
              <Text style={[styles.badgeText, item.preco === "gratis" ? styles.badgeFreeText : styles.badgePaidText]}>
                {item.preco === "gratis" ? "Grátis" : "Pago"}
              </Text>
            </View>
          </View>
          {item.totalAvaliacoes > 0 && <View style={styles.ratingRow}>
            <AvaliacaoInfo nota={item.nota} totalAvaliacoes={item.totalAvaliacoes} />
            {medalha && (
              <View style={styles.medalhaChip}>
                <Text style={styles.medalhaText}>{medalha}</Text>
              </View>
            )}
          </View>}

          <Text style={styles.title}>{item.titulo}</Text>
          <Text style={styles.description} numberOfLines={2}>
            {item.descricao}
          </Text>
          <View style={styles.communityRow}>
            {item.comunidadeTags.slice(0, 3).map((tag) => (
              <View key={`${item.id}-${tag}`} style={styles.communityChip}>
                <Text style={styles.communityText}>{tag}</Text>
              </View>
            ))}
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={14} color={friendsZoneTheme.colors.textMuted} />
            <Text style={styles.infoText}>{item.bairro}</Text>
            <Ionicons name="time-outline" size={14} color={friendsZoneTheme.colors.textMuted} />
            <Text style={styles.infoText}>{`${dateParts} às ${item.hora}`}</Text>
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.hostText}>{`Com ${item.anfitriao}`}</Text>
            <Text style={[styles.vagaText, vagasRestantes <= 2 && styles.vagaTextUrgente]}>{statusVaga}</Text>
          </View>
        </View>
      </ScalePressable>
    </Animated.View>
  );
}

export default function Home() {
  useThemeSettings();
  const styles = createStyles();
  const list = useRef<FlatList<Encontro>>(null);
  const headerAnimation = useEntranceAnimation({ delay: 40, distance: 20, scaleFrom: 0.995 });
  const discovery = useDiscovery();
  const encontros = discovery.items;
  const encontrosStatus = { error: discovery.error, isLoading: discovery.loading, isInitialized: discovery.initialized };
  const { location: userLocation } = useUserLocation();
  const pageSize = 4;
  const [modalFiltroAberto, setModalFiltroAberto] = useState(false);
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
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarTarget, setCalendarTarget] = useState<CalendarTarget>("inicio");
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const hoje = new Date();
    return new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  });
  const [paginaAtual, setPaginaAtual] = useState(1);

  const cidadesDisponiveis = useMemo(
    () => Array.from(new Set(encontros.map((item) => item.cidade))).sort(),
    [encontros]
  );
  const comunidadesDisponiveis = useMemo(
    () => Array.from(new Set(encontros.flatMap((item) => item.comunidadeTags))).sort(),
    [encontros]
  );

  const encontrosFiltrados = useMemo(() => {
    const range = periodoFiltro === "upcoming"
      ? { from: dataInicioFiltro, to: dataFimFiltro }
      : discoveryDateRange(periodoFiltro, discoveryNow);
    return encontros.filter((encontro) => {
      if (!matchesDiscoveryDate(encontro, discoveryNow, range)) return false;
      const okTipo = tipoFiltro === "todos" || encontro.tipo === tipoFiltro;
      const okPreco = precoFiltro === "todos" || encontro.preco === precoFiltro;
      const okVaga = !apenasComVaga || encontro.participantes < encontro.capacidade;
      const okComunidade =
        comunidadeFiltro.length === 0 ||
        encontro.comunidadeTags.some((tag) => comunidadeFiltro.includes(tag));
      const cidadeBusca = cidadeFiltro.trim().toLowerCase();
      const okCidade =
        !cidadeBusca ||
        encontro.cidade.toLowerCase().includes(cidadeBusca) ||
        encontro.bairro.toLowerCase().includes(cidadeBusca);
      const distanciaEvento = userLocation ? distanceInKm(userLocation, {
        latitude: encontro.latitude,
        longitude: encontro.longitude,
      }) : null;
      const okDistancia = distanciaMaxKm === null || distanciaEvento === null || distanciaEvento <= distanciaMaxKm;
      return okTipo && okPreco && okVaga && okComunidade && okCidade && okDistancia;
    });
  }, [
    apenasComVaga,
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

  const totalPaginas = Math.max(1, Math.ceil(encontrosFiltrados.length / pageSize));
  const encontrosPaginados = useMemo(() => {
    const inicio = (paginaAtual - 1) * pageSize;
    return encontrosFiltrados.slice(inicio, inicio + pageSize);
  }, [encontrosFiltrados, paginaAtual, pageSize]);

  useEffect(() => {
    setPaginaAtual(1);
  }, [tipoFiltro, precoFiltro, apenasComVaga, comunidadeFiltro, cidadeFiltro, dataInicioFiltro, dataFimFiltro, periodoFiltro, distanciaMaxKm]);

  useEffect(() => {
    if (paginaAtual > totalPaginas) {
      setPaginaAtual(totalPaginas);
    }
  }, [paginaAtual, totalPaginas]);

  const totalFiltrosAtivos =
    (tipoFiltro !== "todos" ? 1 : 0) +
    (precoFiltro !== "todos" ? 1 : 0) +
    (apenasComVaga ? 1 : 0) +
    (comunidadeFiltro.length > 0 ? 1 : 0) +
    (cidadeFiltro.trim() ? 1 : 0) +
    (periodoFiltro !== "upcoming" || dataInicioFiltro || dataFimFiltro ? 1 : 0) +
    (distanciaMaxKm !== null ? 1 : 0);

  const hasCustomDates = Boolean(dataInicioFiltro || dataFimFiltro);
  const resultsTitle = hasCustomDates
    ? "Rolês no período"
    : discoveryPeriods.find(({ value }) => value === periodoFiltro)?.title;
  const hasMoreResults = discovery.page < discovery.totalPages;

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

  const monthYearLabel = calendarMonth.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });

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
    <SafeAreaView style={styles.container}>
      <FlatList
        ref={list}
        data={encontrosStatus.isLoading && !encontrosStatus.isInitialized ? [] : encontrosPaginados}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => <CardEncontro item={item} index={index} />}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <Animated.View style={[styles.listHeader, headerAnimation]}>
            <View style={styles.topRow}>
              <View style={styles.brandIcon}><Ionicons name="people" size={17} color="#153728" /></View>
              <Text style={styles.wordmark}>friendszone<Text style={styles.wordmarkDot}>.</Text></Text>
            </View>
            <MeetupHero variant="discover" />
            <DiscoveryControls compact />
            <ScrollView horizontal accessibilityLabel="Filtrar por data" keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.periodRow}>
              {discoveryPeriods.map(({ value, label }) => {
                const selected = !hasCustomDates && periodoFiltro === value;
                return (
                  <ScalePressable key={value} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setPeriodoFiltro(value)} style={[styles.periodChip, selected && styles.periodChipActive]}>
                    <Text style={[styles.periodChipText, selected && styles.periodChipTextActive]}>{label}</Text>
                  </ScalePressable>
                );
              })}
            </ScrollView>
            <ScrollView horizontal accessibilityLabel="Filtrar por categoria" keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {tipos.map((tipo) => {
                const selected = tipoFiltro === tipo;
                return <ScalePressable key={tipo} accessibilityRole="button" accessibilityLabel={labelTipoFiltro[tipo]} accessibilityState={{ selected }} onPress={() => setTipoFiltro(tipo)} style={[styles.categoryChip, selected && styles.categoryChipActive]}>
                  <Ionicons name={categoryIcons[tipo]} size={16} color={selected ? friendsZoneTheme.colors.secondary : friendsZoneTheme.colors.textMuted} />
                  <Text style={[styles.chipText, selected && styles.categoryChipTextActive]}>{labelTipoFiltro[tipo]}</Text>
                </ScalePressable>;
              })}
            </ScrollView>
            <View style={styles.resultsHeader}>
              <View style={styles.headerCopy}>
                <Text accessibilityRole="header" style={styles.heading}>{resultsTitle}</Text>
                {encontrosStatus.isInitialized && !encontrosStatus.error && (!hasMoreResults || encontrosFiltrados.length > 0) && <Text accessibilityLiveRegion="polite" style={styles.subheading}>{encontrosFiltrados.length === 1 ? "1 encontro na lista" : `${encontrosFiltrados.length} encontros na lista`}</Text>}
              </View>
              <ScalePressable accessibilityRole="button" accessibilityLabel={totalFiltrosAtivos ? `Filtros, ${totalFiltrosAtivos} ativos` : "Filtros"} style={styles.filterButton} onPress={() => setModalFiltroAberto(true)}>
                <Ionicons name="options-outline" size={18} color={friendsZoneTheme.colors.text} />
                <Text style={styles.filterButtonText}>Filtros</Text>
                {totalFiltrosAtivos > 0 && <View style={styles.filterBadge}><Text style={styles.filterBadgeText}>{totalFiltrosAtivos}</Text></View>}
              </ScalePressable>
            </View>
          </Animated.View>
        }
        ListEmptyComponent={
          encontrosStatus.isLoading && !encontrosStatus.isInitialized ? (
            <View style={styles.skeletonList}>
              {Array.from({ length: 3 }, (_, index) => (
                <View key={`skeleton-${index}`} style={styles.skeletonCard}>
                  <SkeletonBlock style={styles.skeletonImage} />
                  <View style={styles.skeletonBody}>
                    <View style={styles.skeletonRow}>
                      <SkeletonBlock style={styles.skeletonChip} />
                      <SkeletonBlock style={[styles.skeletonChip, styles.skeletonChipShort]} />
                    </View>
                    <SkeletonBlock style={styles.skeletonTitle} />
                    <SkeletonBlock style={styles.skeletonLine} />
                    <SkeletonBlock style={[styles.skeletonLine, styles.skeletonLineShort]} />
                  </View>
                </View>
              ))}
            </View>
          ) : !encontrosStatus.error ? (
            <View style={styles.emptyState}><Ionicons name="sparkles-outline" size={28} color={friendsZoneTheme.colors.secondary} /><Text style={styles.emptyTitle}>{hasMoreResults ? "Nenhum encontro nos resultados carregados" : "Nenhum encontro por aqui"}</Text><Text style={styles.emptyText}>{hasMoreResults ? "Carregue mais encontros acima para continuar buscando." : totalFiltrosAtivos > 0 ? "Tente remover os filtros para ver mais opções." : "Busque outra cidade ou crie um rolê pra reunir a galera."}</Text>{totalFiltrosAtivos > 0 && <ScalePressable accessibilityRole="button" style={styles.filterButton} onPress={resetDiscoveryFilters}><Text style={styles.filterButtonText}>Limpar filtros</Text></ScalePressable>}</View>
          ) : null
        }
        ListFooterComponent={totalPaginas > 1 ? (
          <View style={styles.paginationWrap}>
            <Text style={styles.paginationInfo}>
              {`Página ${paginaAtual} de ${totalPaginas}`}
            </Text>
            <View style={styles.paginationActions}>
              <ScalePressable
                style={[styles.paginationButton, paginaAtual === 1 && styles.paginationButtonDisabled]}
                onPress={() => { setPaginaAtual(paginaAtual - 1); list.current?.scrollToOffset({ offset: 0, animated: false }); }}
                disabled={paginaAtual === 1}
                pressedScale={0.97}
              >
                <Text style={[styles.paginationButtonText, paginaAtual === 1 && styles.paginationButtonTextDisabled]}>
                  Anterior
                </Text>
              </ScalePressable>
              <ScalePressable
                style={[styles.paginationButtonPrimary, paginaAtual === totalPaginas && styles.paginationButtonDisabled]}
                onPress={() => { setPaginaAtual(paginaAtual + 1); list.current?.scrollToOffset({ offset: 0, animated: false }); }}
                disabled={paginaAtual === totalPaginas}
                pressedScale={0.97}
              >
                <Text style={[styles.paginationButtonPrimaryText, paginaAtual === totalPaginas && styles.paginationButtonTextDisabled]}>
                  Próxima
                </Text>
              </ScalePressable>
            </View>
          </View>
        ) : null}
      />
      <FloatingCreateButton />

      <Modal visible={modalFiltroAberto} transparent animationType="fade" onRequestClose={() => setModalFiltroAberto(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filtros</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Fechar filtros" style={styles.closeFilter} onPress={() => setModalFiltroAberto(false)}>
                <Ionicons name="close" size={22} color={friendsZoneTheme.colors.text} />
              </Pressable>
            </View>

            <ScrollView style={styles.filterBody} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            <Text style={styles.modalSectionTitle}>Tipo de encontro</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {tipos.map((tipo) => (
                <Pressable
                  key={tipo}
                  onPress={() => setTipoFiltro(tipo)}
                  style={[styles.chip, tipoFiltro === tipo && styles.chipActive]}
                >
                  <Text style={[styles.chipText, tipoFiltro === tipo && styles.chipTextActive]}>
                    {labelTipoFiltro[tipo]}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={styles.modalSectionTitle}>Preço</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {precos.map((preco) => (
                <Pressable
                  key={preco}
                  onPress={() => setPrecoFiltro(preco)}
                  style={[styles.chip, precoFiltro === preco && styles.chipActive]}
                >
                  <Text style={[styles.chipText, precoFiltro === preco && styles.chipTextActive]}>
                    {labelPrecoFiltro[preco]}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={styles.modalSectionTitle}>Vagas</Text>
            <Pressable
              onPress={() => setApenasComVaga((prev) => !prev)}
              style={[styles.chip, apenasComVaga && styles.chipActive, styles.singleChip]}
            >
              <Text style={[styles.chipText, apenasComVaga && styles.chipTextActive]}>Somente encontros com vaga</Text>
            </Pressable>

            <Text style={styles.modalSectionTitle}>Comunidades</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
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
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {cidadesDisponiveis.map((cidade) => (
                  <Pressable key={cidade} onPress={() => setCidadeFiltro(cidade)} style={styles.chip}>
                    <Text style={styles.chipText}>{cidade}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            <Text style={styles.modalSectionTitle}>Distância do encontro</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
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
            <View style={styles.distanceRow}>
              <Text style={styles.distanceInfo}>
                {!userLocation ? "Ative a localização para filtrar por distância. Você pode buscar por cidade." : distanciaMaxKm === null
                  ? "Sem limite de distância"
                  : `Mostrando eventos até ${distanciaMaxKm} km da sua localização`}
              </Text>
              {distanciaMaxKm !== null && (
                <Pressable onPress={() => setDistanciaMaxKm(null)}>
                  <Text style={styles.dateClearText}>Limpar</Text>
                </Pressable>
              )}
            </View>

            <Text style={styles.modalSectionTitle}>Período</Text>
            <View style={styles.dateRow}>
              <Pressable style={[styles.modalInput, styles.dateInput, styles.datePickerButton]} onPress={() => openCalendar("inicio")}>
                <Ionicons name="calendar-outline" size={16} color={friendsZoneTheme.colors.textMuted} />
                <Text style={[styles.datePickerText, !dataInicioFiltro && styles.datePickerPlaceholder]}>
                  {dataInicioFiltro || "Início"}
                </Text>
              </Pressable>
              <Pressable style={[styles.modalInput, styles.dateInput, styles.datePickerButton]} onPress={() => openCalendar("fim")}>
                <Ionicons name="calendar-outline" size={16} color={friendsZoneTheme.colors.textMuted} />
                <Text style={[styles.datePickerText, !dataFimFiltro && styles.datePickerPlaceholder]}>
                  {dataFimFiltro || "Fim"}
                </Text>
              </Pressable>
            </View>
            <View style={styles.dateClearRow}>
              <Pressable onPress={() => setDataInicioFiltro("")}>
                <Text style={styles.dateClearText}>Limpar início</Text>
              </Pressable>
              <Pressable onPress={() => setDataFimFiltro("")}>
                <Text style={styles.dateClearText}>Limpar fim</Text>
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
                <Ionicons name="chevron-back" size={22} color={friendsZoneTheme.colors.text} />
              </Pressable>
              <Text style={styles.calendarTitle}>
                {monthYearLabel.charAt(0).toUpperCase() + monthYearLabel.slice(1)}
              </Text>
              <Pressable onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}>
                <Ionicons name="chevron-forward" size={22} color={friendsZoneTheme.colors.text} />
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
    </SafeAreaView>
  );
}

function createStyles() { return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: friendsZoneTheme.colors.background,
  },
  listHeader: { gap: 13, marginBottom: 5 },
  topRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 2 },
  brandIcon: { height: 33, width: 33, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#D3F26D" },
  wordmark: { fontSize: 22, fontWeight: "900", letterSpacing: -0.9, color: friendsZoneTheme.colors.text },
  wordmarkDot: { color: friendsZoneTheme.colors.accent },
  resultsHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 3 },
  headerCopy: { flex: 1 },
  heading: { fontSize: 23, fontWeight: "900", letterSpacing: -0.5, color: friendsZoneTheme.colors.text },
  subheading: { fontSize: 12, color: friendsZoneTheme.colors.textMuted, marginTop: 2 },
  periodRow: { gap: 4, paddingVertical: 2 },
  periodChip: { minHeight: 44, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 20, justifyContent: "center" },
  periodChipActive: { backgroundColor: friendsZoneTheme.colors.action },
  periodChipText: { color: friendsZoneTheme.colors.text, fontSize: 13, fontWeight: "700" },
  periodChipTextActive: { color: friendsZoneTheme.colors.onAction },
  categoryChip: { minHeight: 44, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: friendsZoneTheme.colors.border, backgroundColor: friendsZoneTheme.colors.surface, flexDirection: "row", alignItems: "center", gap: 6 },
  categoryChipActive: { backgroundColor: friendsZoneTheme.colors.secondarySoft, borderColor: friendsZoneTheme.colors.secondary },
  categoryChipTextActive: { color: friendsZoneTheme.colors.secondary },
  filterBody: { flexGrow: 0, flexShrink: 1 },
  closeFilter: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  filterButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
    backgroundColor: friendsZoneTheme.colors.surface,
    minHeight: 44,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  filterButtonText: {
    fontSize: 13,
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
  emptyState: { padding: 25, alignItems: "center", gap: 9, borderRadius: 22, backgroundColor: friendsZoneTheme.colors.surface, borderWidth: 1, borderColor: friendsZoneTheme.colors.border },
  emptyTitle: { color: friendsZoneTheme.colors.text, fontSize: 16, fontWeight: "800", textAlign: "center" },
  emptyText: { color: friendsZoneTheme.colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: "center" },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 150,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    gap: 14,
  },
  paginationWrap: {
    marginTop: 8,
    marginBottom: 10,
    gap: 10,
  },
  skeletonList: {
    gap: 14,
  },
  skeletonCard: {
    borderRadius: 22,
    backgroundColor: friendsZoneTheme.colors.surface,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
  },
  skeletonImage: {
    width: "100%",
    height: 182,
    borderRadius: 0,
  },
  skeletonBody: {
    padding: 12,
    gap: 10,
  },
  skeletonRow: {
    flexDirection: "row",
    gap: 8,
  },
  skeletonChip: {
    width: 92,
    height: 28,
    borderRadius: 999,
  },
  skeletonChipShort: {
    width: 72,
  },
  skeletonTitle: {
    width: "72%",
    height: 20,
  },
  skeletonLine: {
    width: "100%",
    height: 14,
  },
  skeletonLineShort: {
    width: "58%",
  },
  paginationInfo: {
    textAlign: "center",
    fontSize: 12,
    color: friendsZoneTheme.colors.textMuted,
    fontWeight: "600",
  },
  paginationActions: {
    flexDirection: "row",
    gap: 8,
  },
  paginationButton: {
    flex: 1,
    minHeight: 40,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
    backgroundColor: friendsZoneTheme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  paginationButtonPrimary: {
    flex: 1,
    minHeight: 40,
    borderRadius: 14,
    backgroundColor: friendsZoneTheme.colors.action,
    alignItems: "center",
    justifyContent: "center",
  },
  paginationButtonDisabled: {
    opacity: 0.45,
  },
  paginationButtonText: {
    color: friendsZoneTheme.colors.text,
    fontWeight: "700",
    fontSize: 13,
  },
  paginationButtonPrimaryText: {
    color: friendsZoneTheme.colors.onAction,
    fontWeight: "700",
    fontSize: 13,
  },
  paginationButtonTextDisabled: {
    color: friendsZoneTheme.colors.textMuted,
  },
  card: {
    borderRadius: 22,
    backgroundColor: friendsZoneTheme.colors.surface,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
    ...friendsZoneTheme.shadows.card,
  },
  imageWrap: { position: "relative" },
  imageBadge: { position: "absolute", left: 12, top: 12, backgroundColor: "#F7FBEB", paddingHorizontal: 9, paddingVertical: 6, borderRadius: 20, flexDirection: "row", gap: 5, alignItems: "center" },
  imageBadgeText: { color: "#153728", fontWeight: "800", fontSize: 11 },
  image: {
    width: "100%",
    height: 154,
    backgroundColor: friendsZoneTheme.colors.surfaceAlt,
  },
  cardBody: {
    padding: 16,
    gap: 8,
  },
  badgeRow: {
    flexDirection: "row",
    gap: 8,
  },
  badge: {
    backgroundColor: friendsZoneTheme.colors.surfaceAlt,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: friendsZoneTheme.colors.text,
  },
  badgeFree: {
    backgroundColor: friendsZoneTheme.colors.accentSoft,
  },
  badgePaid: {
    backgroundColor: friendsZoneTheme.colors.secondarySoft,
  },
  badgeFreeText: {
    color: friendsZoneTheme.colors.accent,
  },
  badgePaidText: {
    color: friendsZoneTheme.colors.secondary,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: friendsZoneTheme.colors.text,
  },
  ratingRow: {
    marginTop: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  medalhaChip: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: friendsZoneTheme.colors.warningSoft,
    borderWidth: 1,
    borderColor: "#FCD34D",
  },
  medalhaText: {
    fontSize: 11,
    color: "#92400E",
    fontWeight: "700",
  },
  description: {
    fontSize: 13,
    color: friendsZoneTheme.colors.textMuted,
    lineHeight: 19,
  },
  communityRow: {
    marginTop: 2,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  communityChip: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: friendsZoneTheme.colors.secondarySoft,
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
  },
  communityText: {
    fontSize: 11,
    color: friendsZoneTheme.colors.secondary,
    fontWeight: "600",
  },
  infoRow: {
    marginTop: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexWrap: "wrap",
  },
  infoText: {
    fontSize: 12,
    color: friendsZoneTheme.colors.textMuted,
    marginRight: 8,
  },
  footerRow: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  hostText: {
    fontSize: 12,
    color: friendsZoneTheme.colors.text,
  },
  vagaText: {
    fontSize: 12,
    fontWeight: "700",
    color: friendsZoneTheme.colors.accent,
  },
  vagaTextUrgente: {
    color: "#B42318",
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
  chipsRow: {
    gap: 8,
    paddingRight: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: friendsZoneTheme.colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: friendsZoneTheme.colors.surface,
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
    color: friendsZoneTheme.colors.text,
    fontWeight: "600",
  },
  datePickerPlaceholder: {
    color: "#94A3B8",
    fontWeight: "500",
  },
  dateClearRow: {
    marginTop: 4,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  dateClearText: {
    fontSize: 12,
    color: friendsZoneTheme.colors.secondary,
    fontWeight: "600",
  },
  distanceRow: {
    marginTop: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  distanceInfo: {
    flex: 1,
    color: "#64748B",
    fontSize: 12,
  },
  singleChip: {
    alignSelf: "flex-start",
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
