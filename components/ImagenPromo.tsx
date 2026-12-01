import { Image, StyleSheet, type ImageStyle, type StyleProp } from 'react-native';

import { imagenes } from '@/lib/imagenes';
import type { ImagenKey } from '@/lib/types';

/** Imagen de una promoción: foto subida (data URI) o imagen del sitio web (clave de lib/imagenes.ts). */
export function ImagenPromo({ valor, style }: { valor?: string; style?: StyleProp<ImageStyle> }) {
  const fuente = valor?.startsWith('data:') ? { uri: valor } : imagenes[(valor as ImagenKey) ?? 'promociones'] ?? imagenes.promociones;
  return <Image source={fuente} style={[styles.imagen, style]} resizeMode="cover" />;
}

const styles = StyleSheet.create({ imagen: { width: '100%', height: 160, borderRadius: 14, backgroundColor: '#e7e4ea' } });
