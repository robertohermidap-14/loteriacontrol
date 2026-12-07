import { useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, HeaderActions } from "@/components/native";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useAlmacen } from "@/lib/almacen";
import { readable } from "@/lib/layout";
import { decimosNumero, leerNumero, numerosDe, seriesDe, totalDecimos, vendidoHoy } from "@/lib/stock";
import { space } from "@/lib/theme";
import { mono } from "@/lib/tipos";

export default function Inicio() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { stock, ventas, cargado } = useAlmacen();
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);

  const cifras = texto.replace(/\D/g, "");
  const todos = numerosDe(stock);
  const numeros = cifras.length > 0 && cifras.length <= 5 ? todos.filter((n) => n.includes(cifras)) : todos;
  const hoy = vendidoHoy(ventas, new Date());

  const buscar = () => {
    const numero = leerNumero(texto);
    if (!numero) {
      setAviso("Escribe las 5 cifras o lee el código de barras completo.");
      return;
    }
    setTexto("");
    if (decimosNumero(stock, numero) > 0) {
      setAviso(null);
      router.push({ pathname: "/numero/[numero]", params: { numero } });
    } else setAviso(`No hay stock del ${numero}.`);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <HeaderActions actions={[{ icon: "plus", label: "Añadir", onPress: () => router.push("/alta") }]} />
      <FlatList
        data={numeros}
        keyExtractor={(n) => n}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group, flexGrow: 1 }}
        ListHeaderComponent={
          <View className="pb-item pt-inset">
            <Text className="text-[15px] text-muted-foreground">En stock</Text>
            <View className="flex-row items-baseline gap-stack">
              <Text style={{ fontFamily: mono, fontSize: 72, lineHeight: 84, fontVariant: ["tabular-nums"] }} className="font-bold text-primary">
                {totalDecimos(stock)}
              </Text>
              <Text className="text-[17px] text-muted-foreground">décimos</Text>
            </View>
            <Text className="text-[15px] text-muted-foreground">Vendido hoy: {hoy} €</Text>
            <Input
              className="mt-group"
              value={texto}
              onChangeText={(t) => {
                setTexto(t);
                setAviso(null);
              }}
              onSubmitEditing={buscar}
              placeholder="Número o código de barras"
              keyboardType="number-pad"
              returnKeyType="search"
              accessibilityLabel="Número o código de barras"
              style={{ fontFamily: mono, fontSize: 17 }}
            />
            {aviso ? <Text className="mt-stack text-[15px] text-destructive">{aviso}</Text> : null}
          </View>
        }
        ItemSeparatorComponent={() => <View className="h-hairline bg-border" />}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Número ${item.split("").join(" ")}, ${decimosNumero(stock, item)} décimos`}
            className="min-h-[64px] flex-row items-center justify-between active:bg-secondary"
            onPress={() => router.push({ pathname: "/numero/[numero]", params: { numero: item } })}
          >
            <View>
              <Text style={{ fontFamily: mono, fontSize: 28, lineHeight: 34, letterSpacing: 2 }} className="font-bold">
                {item}
              </Text>
              <Text className="text-[13px] text-muted-foreground">{seriesDe(stock, item).length} series</Text>
            </View>
            <Text style={{ fontFamily: mono, fontSize: 22, fontVariant: ["tabular-nums"] }} className="font-semibold">
              {decimosNumero(stock, item)}
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={
          !cargado ? undefined : todos.length ? (
            <Text className="py-group text-center text-muted-foreground">Ningún número coincide.</Text>
          ) : (
            <EmptyState title="Aún no hay lotería" description="Añade un número y sus series para empezar a vender." action={{ label: "Añadir lotería", onPress: () => router.push("/alta") }} />
          )
        }
      />
    </KeyboardAvoidingView>
  );
}
