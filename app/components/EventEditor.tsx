import { useRef, useState } from "react";
import { Button, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { type Encontro } from "../data/mockEncontros";
import { editEncontro } from "../data/encontrosStore";
import { ApiError } from "../services/friendZoneApi";
import { friendsZoneTheme } from "../theme";

export default function EventEditor({ event, onClose, onSaved }: { event: Encontro; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(event.titulo);
  const [description, setDescription] = useState(event.descricao);
  const [date, setDate] = useState(event.data);
  const [time, setTime] = useState(event.hora);
  const [capacity, setCapacity] = useState(String(event.capacidade));
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);

  async function save() {
    if (saving.current || conflict) return;
    const count = Number(capacity);
    const parsed = new Date(`${date}T${time}:00Z`);
    if (!title.trim() || !description.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || !Number.isInteger(count) || count < Math.max(2, event.participantes) || count > 100) {
      setError("Confira título, descrição, data (AAAA-MM-DD), horário (HH:MM) e capacidade, incluindo os participantes confirmados.");
      return;
    }
    if (!event.version) { setError("Reabra o encontro para atualizar sua versão."); return; }
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await editEncontro(event.id, { version: event.version, title: title.trim(), description: description.trim(), date, time: `${time}:00`, capacity: count, address: event.endereco, latitude: event.latitude, longitude: event.longitude });
      onSaved();
    } catch (cause) {
      const stale = cause instanceof ApiError && cause.status === 409;
      setConflict(stale);
      setError(stale ? "O encontro mudou. Feche e reabra os detalhes antes de editar novamente." : cause instanceof Error ? cause.message : "Não foi possível salvar.");
    } finally { saving.current = false; setBusy(false); }
  }

  return <Modal visible animationType="slide" onRequestClose={() => { if (!saving.current) onClose(); }}>
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Editar encontro</Text>
          <Text>Horário do local: {event.timeZoneId ?? "America/Sao_Paulo"}. Participantes receberão um aviso das mudanças.</Text>
          <Text>Título</Text><TextInput accessibilityLabel="Título" style={styles.input} value={title} onChangeText={setTitle} maxLength={120} editable={!busy} />
          <Text>Descrição</Text><TextInput accessibilityLabel="Descrição" style={styles.input} value={description} onChangeText={setDescription} maxLength={1000} multiline editable={!busy} />
          <Text>Data (AAAA-MM-DD)</Text><TextInput accessibilityLabel="Data" style={styles.input} value={date} onChangeText={setDate} maxLength={10} editable={!busy} />
          <Text>Horário (HH:MM)</Text><TextInput accessibilityLabel="Horário" style={styles.input} value={time} onChangeText={setTime} maxLength={5} editable={!busy} />
          <Text>Capacidade, incluindo você</Text><TextInput accessibilityLabel="Capacidade" style={styles.input} value={capacity} onChangeText={setCapacity} keyboardType="number-pad" editable={!busy} />
          <Text>Local: {event.endereco}. A alteração do local ainda não está disponível nesta tela.</Text>
          {error ? <Text accessibilityRole="alert">{error}</Text> : null}
          <Button title={busy ? "Salvando..." : "Salvar alterações"} onPress={() => void save()} disabled={busy || conflict} />
          <Button title="Fechar" onPress={onClose} disabled={busy} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: friendsZoneTheme.colors.background }, content: { padding: 20, gap: 14 }, title: { fontSize: 24, fontWeight: "700" }, input: { borderWidth: 1, borderColor: friendsZoneTheme.colors.border, backgroundColor: friendsZoneTheme.colors.surface, padding: 12, borderRadius: 10, color: friendsZoneTheme.colors.text } });
