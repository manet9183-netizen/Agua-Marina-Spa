/**
 * Configuración pública de ejecución. `EXPO_PUBLIC_*` termina dentro del JavaScript del
 * navegador: aquí NUNCA va nada secreto (ver lib/http.ts).
 */
import Constants from 'expo-constants';

import local from '../config.json';

/**
 * Dirección de la API. Prioridad: EXPO_PUBLIC_API_URL → config.json.
 * En config.json, `"apiUrl": "auto"` (solo desarrollo) usa la MISMA computadora que sirve la app a Expo Go,
 * en el puerto 4000: así no hay que editar la IP cada vez que cambia de red.
 */
function resolver(): string {
  const valor = (process.env.EXPO_PUBLIC_API_URL || local.apiUrl || '').trim();
  if (valor !== 'auto') return valor.replace(/\/$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host ? `http://${host}:4000` : '';
}

export const API_URL = resolver();
