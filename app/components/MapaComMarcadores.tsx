import { View, Text } from "react-native";
import MapView, { Callout, Marker } from "../../src/components/AppMap";
import { useEncontros } from "../data/encontrosStore";

import { eventCategories } from "../data/eventCategories";

export default function MapaComMarcadores() {
  const encontros = useEncontros();

  return (
    <MapView
      style={{ flex: 1 }}
      initialRegion={{
        latitude: -23.5606,
        longitude: -46.6614,
        latitudeDelta: 0.12,
        longitudeDelta: 0.12,
      }}
    >
      {encontros.map((encontro) => (
        <Marker
          key={encontro.id}
          coordinate={{ latitude: encontro.latitude, longitude: encontro.longitude }}
          pinColor={eventCategories[encontro.tipo].color}
        >
          <View style={{ backgroundColor: "white", borderRadius: 20, padding: 5, borderWidth: 2, borderColor: eventCategories[encontro.tipo].color }}><Text style={{ fontSize: 26 }}>{encontro.pinEmoji || "📍"}</Text></View>
          <Callout>
            <View>
              <Text style={{ fontWeight: "700" }}>{encontro.titulo}</Text>
              <Text>{encontro.descricao}</Text>
            </View>
          </Callout>
        </Marker>
      ))}
    </MapView>
  );
}
