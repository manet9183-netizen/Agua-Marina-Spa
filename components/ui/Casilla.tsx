import { Pressable, StyleSheet, Text } from 'react-native';

import { Icono } from '@/components/Icono';
import { colors } from '@/constants/theme';

/** Casilla de verificación real: toda la fila es el botón (rol checkbox para lectores de pantalla). */
export function Casilla({ texto, marcada, onChange }: { texto: string; marcada: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: marcada }}
      hitSlop={8}
      onPress={() => onChange(!marcada)}
      style={styles.fila}>
      <Icono
        ios={marcada ? 'checkmark.square.fill' : 'square'}
        material={marcada ? 'check_box' : 'check_box_outline_blank'}
        color={marcada ? colors.primario : colors.textoTenue}
        size={24}
      />
      <Text style={styles.texto}>{texto}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  texto: { fontSize: 14, color: colors.textoEtiqueta },
});
