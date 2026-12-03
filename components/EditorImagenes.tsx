import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { ImagenPromo } from '@/components/ImagenPromo';
import { Button } from '@/components/ui/Button';
import { colors } from '@/constants/theme';

/**
 * Editor de fotos para promociones (hasta 4), servicios (hasta 6) y productos (1): miniaturas con ✕ y fotos de la galería
 * (se reducen antes de guardarse). Solo fotos propias de la clínica; no se reutilizan las imágenes de la página. Con `max = 1`, elegir otra foto reemplaza la actual.
 */
export function EditorImagenes({ valor, onChange, onError, max, sinFotos }: { valor: string[]; onChange: (v: string[]) => void; onError: (m: string) => void; max: number; sinFotos?: string }) {
  const lleno = valor.length >= max;
  const quitar = (i: number) => onChange(valor.filter((_, j) => j !== i));
  const agregar = (x: string) => onChange(max === 1 ? [x] : [...valor, x]);

  const deGaleria = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (r.canceled || !r.assets[0]) return;
    try {
      const chica = await ImageManipulator.manipulateAsync(r.assets[0].uri, [{ resize: { width: 900 } }], { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG, base64: true });
      if (!chica.base64) throw new Error('sin datos');
      agregar(`data:image/jpeg;base64,${chica.base64}`);
    } catch {
      onError('No se pudo preparar la imagen. Prueba con otra.');
    }
  };

  return (
    <View style={{ gap: 10, marginBottom: 14 }}>
      {valor.length ? (
        <View style={styles.miniaturas}>
          {valor.map((v, i) => (
            <View key={`${i}-${v.slice(-12)}`} style={styles.miniatura}>
              <ImagenPromo valor={v} style={{ height: 90, borderRadius: 10 }} />
              <Pressable accessibilityRole="button" accessibilityLabel="Quitar imagen" onPress={() => quitar(i)} style={styles.quitar}>
                <Icono ios="xmark" material="close" color="#fff" size={14} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : sinFotos ? (
        <Text style={styles.sub}>{sinFotos}</Text>
      ) : null}
      <Button bloque variante="secundario" titulo={max === 1 && valor.length ? 'Cambiar foto de la galería' : 'Agregar foto de la galería'} deshabilitado={max > 1 && lleno} icono={(c) => <Icono ios="photo.badge.plus" material="add_photo_alternate" color={c} size={20} />} onPress={deGaleria} />
    </View>
  );
}

const styles = StyleSheet.create({
  sub: { fontSize: 12, color: colors.textoSecundario },
  miniaturas: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  miniatura: { width: '47%' },
  quitar: { position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
});
