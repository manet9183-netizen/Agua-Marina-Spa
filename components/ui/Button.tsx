import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { colors, radius } from '@/constants/theme';

type Variante = 'primario' | 'secundario' | 'peligro' | 'fantasma';

interface Props {
  titulo: string;
  onPress?: () => void;
  variante?: Variante;
  cargando?: boolean;
  deshabilitado?: boolean;
  /** `true` para que ocupe todo el ancho (formularios). */
  bloque?: boolean;
  compacto?: boolean;
  /** Icono a la izquierda del texto (recibe el color correcto vía render). */
  icono?: (color: string) => ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Botón único de la app. Copia el estilo del botón "Ingresar" de la app
 * (fondo púrpura, radio 12, texto blanco en negrita) y añade variantes para las
 * acciones secundarias/destructivas que la app todavía no tiene.
 * Pressable con estado `pressed` para el feedback táctil.
 */
export function Button({ titulo, onPress, variante = 'primario', cargando, deshabilitado, bloque, compacto, icono, style }: Props) {
  const inactivo = deshabilitado || cargando;
  // Microinteracción: el botón se encoge un poco al presionarlo y regresa con un resorte suave.
  const escala = useSharedValue(1);
  const animado = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));
  return (
    <Animated.View style={[bloque && styles.bloque, style, animado]}>
    <Pressable
      onPressIn={() => escala.set(withSpring(0.96, { damping: 15, stiffness: 300 }))}
      onPressOut={() => escala.set(withSpring(1, { damping: 12, stiffness: 220 }))}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactivo, busy: !!cargando }}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        compacto && styles.compacto,
        bloque && styles.bloque,
        fondo[variante],
        pressed && !inactivo && hover[variante],
        inactivo && styles.inactivo,
      ]}>
      {cargando ? (
        <ActivityIndicator color={variante === 'primario' || variante === 'peligro' ? '#fff' : colors.acento} />
      ) : (
        <View style={styles.contenido}>
          {icono ? icono(texto[variante].color) : null}
          <Text style={[styles.texto, texto[variante], compacto && styles.textoCompacto]}>{titulo}</Text>
        </View>
      )}
    </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: radius.boton,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  compacto: { paddingVertical: 8, paddingHorizontal: 14 },
  bloque: { alignSelf: 'stretch' },
  inactivo: { opacity: 0.5 },
  contenido: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  texto: { fontWeight: 'bold', fontSize: 15 },
  textoCompacto: { fontSize: 13 },
});

const fondo = StyleSheet.create({
  primario: { backgroundColor: colors.primario },
  secundario: { backgroundColor: colors.superficie, borderColor: colors.acento },
  peligro: { backgroundColor: colors.peligro },
  fantasma: { backgroundColor: 'transparent' },
});
const hover = StyleSheet.create({
  primario: { backgroundColor: colors.primarioOscuro },
  secundario: { backgroundColor: colors.acentoSuave },
  peligro: { opacity: 0.9 },
  fantasma: { backgroundColor: colors.primarioSuave },
});
const texto = StyleSheet.create({
  primario: { color: '#fff' },
  secundario: { color: colors.acentoOscuro },
  peligro: { color: '#fff' },
  fantasma: { color: colors.primario },
});
