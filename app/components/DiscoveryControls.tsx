import { useEffect, useState } from "react";
import { Button, Text, TextInput, View } from "react-native";
import { loadDiscovery, searchDiscoveryCity, useDiscovery } from "../data/discoveryStore";

export default function DiscoveryControls() {
  const discovery = useDiscovery();
  const [city, setCity] = useState(discovery.city);
  useEffect(() => setCity(discovery.city), [discovery.city]);
  return <View style={{ gap: 6 }}>
    <TextInput accessibilityLabel="Buscar cidade no Brasil" placeholder="Cidade no Brasil ou vazio para todas" value={city} onChangeText={setCity} onSubmitEditing={() => searchDiscoveryCity(city)} style={{ borderWidth: 1, borderColor: "#94A3B8", borderRadius: 8, padding: 8 }} />
    <Button title="Buscar cidade" onPress={() => searchDiscoveryCity(city)} disabled={discovery.loading} />
    <Text>{discovery.loading ? "Buscando encontros..." : `${discovery.items.length} de ${discovery.totalItems} encontros carregados. Filtros adicionais se aplicam aos carregados.`}</Text>
    {discovery.error ? <><Text accessibilityRole="alert">{discovery.error}</Text><Button title="Tentar novamente" onPress={() => void loadDiscovery(discovery.failedMore)} /></> : null}
    {discovery.page < discovery.totalPages && discovery.initialized ? <Button title="Carregar mais encontros" disabled={discovery.loading} onPress={() => void loadDiscovery(true)} /> : null}
  </View>;
}
