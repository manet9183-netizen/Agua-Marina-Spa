import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radius } from '@/constants/theme';

interface Props {
  etiqueta: string;
  /** Texto del número (igual que los demás campos de formulario, se valida al guardar). */
  value: string;
  onChangeText: (v: string) => void;
  error?: string;
  ayuda?: string;
  min?: number;
}

/**
 * Contador de cantidades: botones − / + y el número editable a mano (para conteos grandes).
 * Evita teclear al contar existencias pieza por pieza.
 */
export function Contador({ etiqueta, value, onChangeText, error, ayuda, min = 0 }: Props) {
  const actual = Number.parseInt(value, 10);
  const n = Number.isFinite(actual) ? actual : min;
  const cambiar = (delta: number) => onChangeText(String(Math.max(min, n + delta)));
  return (
    <View style={styles.grupo}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      <View style={styles.fila}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Restar a ${etiqueta}`} onPress={() => cambiar(-1)} disabled={n <= min} style={[styles.boton, n <= min && { opacity: 0.4 }]}>
          <Text style={styles.simbolo}>−</Text>
        </Pressable>
        <TextInput
          accessibilityLabel={etiqueta}
          keyboardType="numeric"
          value={value}
          onChangeText={(t) => onChangeText(t.replace(/[^0-9]/g, ''))}
          style={[styles.input, !!error && { borderColor: colors.peligro }]}
          textAlign="center"
        />
        <Pressable accessibilityRole="button" accessibilityLabel={`Sumar a ${etiqueta}`} onPress={() => cambiar(1)} style={styles.boton}>
          <Text style={styles.simbolo}>+</Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : ayuda ? <Text style={styles.ayuda}>{ayuda}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grupo: { marginBottom: 15 },
  etiqueta: { fontSize: 13, fontWeight: '600', color: colors.textoEtiqueta, marginBottom: 6 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  boton: { width: 48, height: 48, borderRadius: radius.boton, backgroundColor: colors.primarioSuave, alignItems: 'center', justifyContent: 'center' },
  simbolo: { fontSize: 26, fontWeight: 'bold', color: colors.primario, lineHeight: 30 },
  input: { flex: 1, height: 48, borderWidth: 1, borderColor: colors.bordeInput, borderRadius: radius.input, fontSize: 20, fontWeight: 'bold', color: colors.texto },
  error: { fontSize: 12, color: colors.peligro, marginTop: 4 },
  ayuda: { fontSize: 12, color: colors.textoTenue, marginTop: 4 },
});
