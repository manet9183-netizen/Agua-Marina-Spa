import { useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icono } from '@/components/Icono';
import { Container } from '@/components/ui/Layout';
import { colors, shadow } from '@/constants/theme';
import { invalidar } from '@/lib/store';

/**
 * Marco común de cada pantalla (reemplaza al `PageShell` de la web): área con scroll,
 * margen inferior seguro (barra de gestos), teclado que no tapa los campos y botón
 * flotante "volver arriba" que aparece al bajar.
 *  - `completo`: sin contenedor central (la pantalla controla su propio ancho; lo usa la home).
 *  - Deslizar hacia abajo (jalar para actualizar) vuelve a pedir los datos al servidor.
 *  - `oscuro`: fondo oscuro de login/registro, igual que en la web y en la app original.
 * La cabecera y la navegación las ponen los layouts de Expo Router (Stack / Tabs).
 */
export function Pantalla({ children, oscuro, completo }: { children: ReactNode; oscuro?: boolean; completo?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const [mostrarArriba, setMostrarArriba] = useState(false);
  const [refrescando, setRefrescando] = useState(false);

  // `invalidar()` sube la revisión de los datos: todas las pantallas que dependen de ella los piden otra vez.
  const refrescar = () => {
    setRefrescando(true);
    invalidar();
    setTimeout(() => setRefrescando(false), 800);
  };

  const alDesplazar = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const visible = e.nativeEvent.contentOffset.y > 400;
    setMostrarArriba((v) => (v === visible ? v : visible));
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} colors={[colors.primario]} tintColor={colors.primario} />}
        onScroll={alDesplazar}
        scrollEventThrottle={64}
        style={[styles.raiz, oscuro && { backgroundColor: colors.fondoOscuro }]}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: completo ? 0 : bottom + 24 }}>
        {completo ? children : <Container style={{ paddingVertical: 20 }}>{children}</Container>}
      </ScrollView>
      {mostrarArriba ? <BotonArriba onPress={() => scroll.current?.scrollTo({ y: 0, animated: true })} /> : null}
    </KeyboardAvoidingView>
  );
}

/** Botón flotante circular "volver arriba". */
export function BotonArriba({ onPress }: { onPress: () => void }) {
  return (
    <View pointerEvents="box-none" style={styles.contenedorArriba}>
      <Pressable accessibilityRole="button" accessibilityLabel="Volver arriba" onPress={onPress} style={styles.arriba}>
        <Icono ios="chevron.up" material="keyboard_arrow_up" color="#fff" size={26} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: colors.fondoClaro },
  contenedorArriba: { position: 'absolute', right: 16, bottom: 20 },
  arriba: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primario, alignItems: 'center', justifyContent: 'center', ...shadow.tarjeta },
});
