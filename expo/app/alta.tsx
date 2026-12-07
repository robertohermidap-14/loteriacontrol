import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { darDeAlta } from "@/lib/almacen";
import { success } from "@/lib/haptics";
import { FRACCIONES_SERIE, leerNumero } from "@/lib/stock";
import { space } from "@/lib/theme";
import { mono } from "@/lib/tipos";

export default function Alta() {
  const params = useLocalSearchParams<{ numero?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [numero, setNumero] = useState(params.numero ?? "");
  const [desde, setDesde] = useState("1");
  const [hasta, setHasta] = useState("");
  const [error, setError] = useState<string | null>(null);

  const guardar = () => {
    const n = leerNumero(numero);
    if (!n) {
      setError("El número debe tener 5 cifras, o lee el código de barras completo.");
      return;
    }
    const d = Number(desde.replace(/\D/g, ""));
    const h = hasta.trim() ? Number(hasta.replace(/\D/g, "")) : d;
    try {
      darDeAlta(n, d, h);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
      return;
    }
    success();
    toast.show({ message: `${(h - d + 1) * FRACCIONES_SERIE} décimos añadidos al ${n}` });
    router.back();
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.margin, gap: space.item }}
    >
      <View className="gap-inline">
        <Text className="text-[15px] text-muted-foreground">Número</Text>
        <Input value={numero} onChangeText={(t) => { setNumero(t); setError(null); }} placeholder="00000" keyboardType="number-pad" autoFocus={!params.numero} accessibilityLabel="Número de 5 cifras" style={{ fontFamily: mono, fontSize: 22 }} />
      </View>
      <View className="flex-row gap-item">
        <View className="flex-1 gap-inline">
          <Text className="text-[15px] text-muted-foreground">Serie desde</Text>
          <Input value={desde} onChangeText={(t) => { setDesde(t); setError(null); }} keyboardType="number-pad" accessibilityLabel="Serie desde" style={{ fontFamily: mono, fontSize: 17 }} />
        </View>
        <View className="flex-1 gap-inline">
          <Text className="text-[15px] text-muted-foreground">Serie hasta</Text>
          <Input value={hasta} onChangeText={(t) => { setHasta(t); setError(null); }} placeholder={desde || "1"} keyboardType="number-pad" accessibilityLabel="Serie hasta" style={{ fontFamily: mono, fontSize: 17 }} />
        </View>
      </View>
      <Text className="text-[13px] text-muted-foreground">Cada serie entra con sus {FRACCIONES_SERIE} décimos.</Text>
      {error ? <Text className="text-[15px] text-destructive">{error}</Text> : null}
      <Button className="mt-item min-h-[52px]" onPress={guardar}>
        Guardar
      </Button>
    </ScrollView>
  );
}
