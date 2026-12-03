import { Image, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';

/** Foto de perfil: la de la persona si subió una; si no, círculo con la inicial de su primer nombre (igual que en la web). */
export function Avatar({ usuario, tam = 36 }: { usuario: { nombre: string; foto?: string }; tam?: number }) {
  const caja = { width: tam, height: tam, borderRadius: tam / 2 };
  if (usuario.foto) return <Image source={{ uri: usuario.foto }} accessibilityLabel={`Foto de ${usuario.nombre}`} style={[caja, styles.foto]} />;
  const inicial = (usuario.nombre.trim().charAt(0) || '?').toLocaleUpperCase();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[caja, styles.inicial]}>
      <Text style={[styles.letra, { fontSize: Math.round(tam * 0.44), lineHeight: tam }]}>{inicial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  foto: { backgroundColor: colors.primarioSuave },
  inicial: { backgroundColor: colors.primario, alignItems: 'center', justifyContent: 'center' },
  letra: { color: '#fff', fontWeight: '700', textAlign: 'center' },
});
