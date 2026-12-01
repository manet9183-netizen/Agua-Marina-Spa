import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { colors, fonts } from '@/constants/theme';

/** Pantalla de carga de marca: el nombre del spa respira suavemente mientras se prepara la sesión. */
export function PantallaCarga() {
  const brillo = useSharedValue(0.4);
  useEffect(() => {
    brillo.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, [brillo]);
  const animado = useAnimatedStyle(() => ({ opacity: brillo.value, transform: [{ scale: 0.97 + brillo.value * 0.03 }] }));
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Cargando" style={styles.raiz}>
      <Animated.View style={animado}>
        <Text style={styles.marca}>AGUA MARINA</Text>
        <Text style={styles.sub}>Clínica de Belleza & Spa</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: colors.fondoOscuro, alignItems: 'center', justifyContent: 'center' },
  marca: { color: '#fff', fontFamily: fonts.titulo, fontSize: 32, letterSpacing: 4, textAlign: 'center' },
  sub: { color: colors.agua, fontSize: 13, letterSpacing: 2, textAlign: 'center', marginTop: 6 },
});
