import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icono } from '@/components/Icono';
import { ListaResenas } from '@/components/ListaResenas';
import { ContenidoAjustes, TITULOS, type Seccion } from '@/components/PanelAjustes';
import { Button } from '@/components/ui/Button';
import { colors, radius, shadow } from '@/constants/theme';
import { cerrarSesion } from '@/lib/api';

const OPCIONES = [
  { seccion: 'agenda', texto: 'Parámetros de agenda', ios: 'calendar.badge.clock', material: 'event_available' },
  { seccion: 'inventario', texto: 'Stock mínimo', ios: 'shippingbox', material: 'inventory_2' },
  { seccion: 'resenas', texto: 'Reseñas de clientes', ios: 'star.bubble', material: 'reviews' },
  { seccion: 'cuenta', texto: 'Mi perfil', ios: 'person.crop.circle', material: 'account_circle' },
] as const;

type Vista = 'menu' | Seccion | 'resenas';

/**
 * Botón de ajustes de la cabecera (esquina superior derecha): despliega un menú y cada opción se abre
 * en una ventana con ✕ arriba a la derecha, sin salir de la pantalla en la que estás. Hasta abajo, «Cerrar sesión».
 * Todo vive en UNA sola ventana (el menú y la opción elegida se cambian entre sí): abrir otra ventana encima
 * mientras la primera se cierra es poco fiable en Android.
 */
export function MenuAjustes() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const [vista, setVista] = useState<Vista | null>(null);

  const cerrar = () => setVista(null);
  const salir = () => {
    cerrar();
    cerrarSesion();
    router.replace('/login');
  };

  const titulo = vista && vista !== 'menu' ? (vista === 'resenas' ? 'Reseñas de clientes' : TITULOS[vista].titulo) : '';
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Ajustes" hitSlop={8} onPress={() => setVista('menu')} style={styles.gatillo}>
        <Icono ios="gearshape.fill" material="settings" color={colors.primario} size={37} />
      </Pressable>
      <Modal transparent visible={vista !== null} animationType="fade" onRequestClose={() => (vista === 'menu' ? cerrar() : setVista('menu'))}>
        {vista === 'menu' ? (
          <Pressable accessibilityLabel="Cerrar menú" style={styles.fondo} onPress={cerrar}>
            <Pressable style={[styles.menu, { top: top + 56 }]} onPress={() => undefined}>
              <Text style={styles.encabezado}>Ajustes</Text>
              {OPCIONES.map((o) => (
                <Pressable key={o.seccion} accessibilityRole="menuitem" onPress={() => setVista(o.seccion)} style={({ pressed }) => [styles.opcion, pressed && { backgroundColor: colors.primarioSuave }]}>
                  <Icono ios={o.ios} material={o.material} color={colors.primario} size={24} />
                  <Text style={styles.opcionTexto}>{o.texto}</Text>
                </Pressable>
              ))}
              <View style={styles.separador} />
              <Button bloque variante="peligro" titulo="Cerrar sesión" onPress={salir} icono={(c) => <Icono ios="rectangle.portrait.and.arrow.right" material="logout" color={c} size={20} />} />
            </Pressable>
          </Pressable>
        ) : vista ? (
          <View style={styles.fondoCentro}>
            <Pressable accessibilityLabel="Cerrar" style={StyleSheet.absoluteFill} onPress={cerrar} />
            <View style={styles.caja}>
              <View style={styles.cabecera}>
                <Pressable accessibilityRole="button" accessibilityLabel="Volver al menú" hitSlop={10} onPress={() => setVista('menu')} style={styles.boton}><Text style={styles.botonTexto}>‹</Text></Pressable>
                <Text style={styles.titulo} numberOfLines={1}>{titulo}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" hitSlop={10} onPress={cerrar} style={styles.boton}><Text style={styles.botonTexto}>✕</Text></Pressable>
              </View>
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>
                {vista === 'resenas' ? <ListaResenas /> : <ContenidoAjustes seccion={vista} />}
              </ScrollView>
            </View>
          </View>
        ) : null}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  gatillo: { marginRight: 14, padding: 4 },
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)' },
  menu: { position: 'absolute', right: 12, width: 290, backgroundColor: colors.superficie, borderRadius: radius.tarjeta, padding: 12, gap: 2, ...shadow.tarjeta },
  encabezado: { fontSize: 12, fontWeight: 'bold', letterSpacing: 1, color: colors.textoTenue, paddingHorizontal: 8, paddingBottom: 6, textTransform: 'uppercase' },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 8, borderRadius: 12 },
  opcionTexto: { fontSize: 16, color: colors.texto, fontWeight: '500' },
  separador: { height: 1, backgroundColor: colors.borde, marginVertical: 8 },
  fondoCentro: { flex: 1, backgroundColor: 'rgba(8,6,14,0.6)', alignItems: 'center', justifyContent: 'center', padding: 12 },
  caja: { width: '100%', maxWidth: 520, maxHeight: '92%', backgroundColor: colors.fondoClaro, borderRadius: radius.tarjeta, padding: 14, ...shadow.tarjeta },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  titulo: { flex: 1, fontSize: 18, fontWeight: 'bold', color: colors.texto, textAlign: 'center' },
  boton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.superficie, borderWidth: 1, borderColor: colors.borde },
  botonTexto: { fontSize: 18, color: colors.textoSecundario, fontWeight: '600' },
});
