import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icono } from '@/components/Icono';
import { Button } from '@/components/ui/Button';
import { colors, radius, shadow } from '@/constants/theme';
import { cerrarSesion } from '@/lib/api';

const OPCIONES = [
  { seccion: 'agenda', texto: 'Parámetros de agenda', ios: 'calendar.badge.clock', material: 'event_available' },
  { seccion: 'inventario', texto: 'Stock mínimo', ios: 'shippingbox', material: 'inventory_2' },
  { seccion: 'cuenta', texto: 'Mi cuenta', ios: 'person.crop.circle', material: 'account_circle' },
] as const;

/**
 * Botón de ajustes de la cabecera (esquina superior derecha): despliega un menú con las
 * opciones de configuración y, hasta abajo, el botón "Cerrar sesión".
 */
export function MenuAjustes() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const [abierto, setAbierto] = useState(false);

  const ir = (seccion: string) => {
    setAbierto(false);
    router.push({ pathname: '/ajustes', params: { seccion } });
  };
  const salir = () => {
    setAbierto(false);
    cerrarSesion();
    router.replace('/login');
  };

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Ajustes" hitSlop={8} onPress={() => setAbierto(true)} style={styles.gatillo}>
        <Icono ios="gearshape.fill" material="settings" color={colors.primario} size={26} />
      </Pressable>
      <Modal transparent visible={abierto} animationType="fade" onRequestClose={() => setAbierto(false)}>
        <Pressable accessibilityLabel="Cerrar menú" style={styles.fondo} onPress={() => setAbierto(false)}>
          <View style={[styles.menu, { top: top + 56 }]}>
            <Text style={styles.titulo}>Ajustes</Text>
            {OPCIONES.map((o) => (
              <Pressable key={o.seccion} accessibilityRole="menuitem" onPress={() => ir(o.seccion)} style={({ pressed }) => [styles.opcion, pressed && { backgroundColor: colors.primarioSuave }]}>
                <Icono ios={o.ios} material={o.material} color={colors.primario} size={22} />
                <Text style={styles.opcionTexto}>{o.texto}</Text>
              </Pressable>
            ))}
            <View style={styles.separador} />
            <Button bloque variante="peligro" titulo="Cerrar sesión" onPress={salir} icono={(c) => <Icono ios="rectangle.portrait.and.arrow.right" material="logout" color={c} size={20} />} />
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  gatillo: { marginRight: 14, padding: 4 },
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)' },
  menu: { position: 'absolute', right: 12, width: 270, backgroundColor: colors.superficie, borderRadius: radius.tarjeta, padding: 12, gap: 2, ...shadow.tarjeta },
  titulo: { fontSize: 12, fontWeight: 'bold', letterSpacing: 1, color: colors.textoTenue, paddingHorizontal: 8, paddingBottom: 6, textTransform: 'uppercase' },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 8, borderRadius: 12 },
  opcionTexto: { fontSize: 15, color: colors.texto, fontWeight: '500' },
  separador: { height: 1, backgroundColor: colors.borde, marginVertical: 8 },
});
