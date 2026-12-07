import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeaderActions } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { deshacerVenta, quitarNumero, registrarVenta, useAlmacen } from "@/lib/almacen";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { decimosNumero, decimosSerie, FRACCIONES_SERIE, seriesDe } from "@/lib/stock";
import { space } from "@/lib/theme";
import { mono } from "@/lib/tipos";

export default function Numero() {
  const { numero = "" } = useLocalSearchParams<{ numero: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { stock } = useAlmacen();
  const series = seriesDe(stock, numero);
  const total = decimosNumero(stock, numero);

  const vender = (serie: string, completa: boolean) => {
    try {
      const venta = registrarVenta(numero, serie, completa);
      if (completa) success();
      else tick();
      const quedan = total - venta.fracciones.length;
      toast.show({
        message: `${completa ? "Serie" : "Décimo"} vendido · quedan ${quedan}`,
        action: { label: "Deshacer", onPress: () => deshacerVenta(venta) },
      });
    } catch (e) {
      toast.show({ message: e instanceof Error ? e.message : "No se pudo vender" });
    }
  };

  const eliminar = () => {
    const restaurar = quitarNumero(numero);
    router.back();
    toast.show({ message: `Número ${numero} eliminado`, action: { label: "Deshacer", onPress: restaurar } });
  };

  return (
    <>
      <Stack.Screen options={{ title: "" }} />
      <HeaderActions
        actions={[
          {
            icon: "ellipsis.circle",
            label: "Más",
            menu: [
              { label: "Añadir series", icon: "plus", onPress: () => router.push({ pathname: "/alta", params: { numero } }) },
              { label: "Eliminar número", icon: "trash", destructive: true, onPress: eliminar },
            ],
          },
        ]}
      />
      <FlatList
        data={series}
        keyExtractor={(s) => s}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group }}
        ListHeaderComponent={
          <View className="pb-group pt-inset">
            <Text style={{ fontFamily: mono, fontSize: 64, lineHeight: 76, letterSpacing: 4 }} className="font-bold text-primary" accessibilityLabel={`Número ${numero.split("").join(" ")}`}>
              {numero}
            </Text>
            <Text className="text-[17px] text-muted-foreground">
              {total} décimos · {series.length} series
            </Text>
          </View>
        }
        ItemSeparatorComponent={() => <View className="h-hairline bg-border" />}
        renderItem={({ item }) => {
          const quedan = decimosSerie(stock, numero, item);
          const completa = quedan === FRACCIONES_SERIE;
          return (
            <View className="min-h-[64px] flex-row items-center gap-item">
              <View className="flex-1">
                <Text className="text-[17px] font-semibold">Serie {item}</Text>
                <Text className="text-[13px] text-muted-foreground">
                  {quedan} de {FRACCIONES_SERIE} décimos
                </Text>
              </View>
              {completa ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Vender la serie ${item} completa`} onPress={() => vender(item, true)} className="min-h-[44px] items-center justify-center rounded-control bg-secondary px-inset active:opacity-70">
                  <Text className="text-[15px] font-semibold">Serie</Text>
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" accessibilityLabel={`Vender un décimo de la serie ${item}`} onPress={() => vender(item, false)} className="min-h-[44px] items-center justify-center rounded-control bg-primary px-inset active:opacity-80">
                <Text className="text-[15px] font-semibold text-primary-foreground">1 décimo</Text>
              </Pressable>
            </View>
          );
        }}
        ListEmptyComponent={<Text className="py-group text-center text-muted-foreground">No quedan décimos de este número.</Text>}
      />
    </>
  );
}
