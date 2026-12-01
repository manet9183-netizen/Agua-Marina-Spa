import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Pantalla } from '@/components/Pantalla';
import { Button } from '@/components/ui/Button';
import { Contador } from '@/components/ui/Contador';
import { Field } from '@/components/ui/Field';
import { Notice } from '@/components/ui/Feedback';
import { Card, PageHeader } from '@/components/ui/Layout';
import { colors } from '@/constants/theme';
import { useSession } from '@/hooks/useSession';
import { ApiError, actualizarConfiguracion } from '@/lib/api';

/**
 * Ajustes de la administradora, a los que se llega desde el menú de la esquina superior derecha:
 *  - agenda: anticipación mínima para cancelar y horario de atención (RNB-08).
 *  - inventario: existencia mínima (alerta) de los productos de venta. Los operativos siempre avisan en 1.
 *  - cuenta: datos de la sesión.
 */
type Seccion = 'agenda' | 'inventario' | 'cuenta';
const TITULOS: Record<Seccion, { titulo: string; descripcion: string }> = {
  agenda: { titulo: 'Parámetros de agenda', descripcion: 'Horario de atención y margen de cancelación.' },
  inventario: { titulo: 'Stock mínimo', descripcion: 'Cuándo avisar que un producto de venta se está acabando.' },
  cuenta: { titulo: 'Mi cuenta', descripcion: 'La cuenta con la que iniciaste sesión.' },
};

export default function Ajustes() {
  const { seccion } = useLocalSearchParams<{ seccion?: string }>();
  const s: Seccion = seccion === 'inventario' || seccion === 'cuenta' ? seccion : 'agenda';
  return (
    <Pantalla>
      <PageHeader sobretitulo="Ajustes" titulo={TITULOS[s].titulo} descripcion={TITULOS[s].descripcion} />
      {s === 'agenda' ? <Agenda /> : s === 'inventario' ? <StockMinimo /> : <Cuenta />}
    </Pantalla>
  );
}

function Agenda() {
  const { configuracion: c } = useSession();
  const [margen, setMargen] = useState(String(c.margenCancelacionHoras));
  const [apertura, setApertura] = useState(String(c.horaApertura));
  const [cierre, setCierre] = useState(String(c.horaCierre));
  const [msg, setMsg] = useState<{ tipo: 'exito' | 'error'; texto: string }>();

  const guardar = async () => {
    const m = Number(margen), a = Number(apertura), z = Number(cierre);
    if (![m, a, z].every(Number.isInteger) || m < 0 || a < 0 || z > 24 || a >= z) {
      return setMsg({ tipo: 'error', texto: 'Revisa los valores: enteros, y la apertura debe ser menor al cierre (0–24).' });
    }
    try {
      await actualizarConfiguracion({ margenCancelacionHoras: m, horaApertura: a, horaCierre: z });
      setMsg({ tipo: 'exito', texto: 'Parámetros guardados.' });
    } catch (e) {
      setMsg({ tipo: 'error', texto: e instanceof ApiError ? e.message : 'No se pudo guardar.' });
    }
  };

  return (
    <Card>
      <Field etiqueta="Anticipación mínima para cancelar (horas)" keyboardType="numeric" value={margen} onChangeText={setMargen} />
      <Field etiqueta="Hora de apertura (0–23)" keyboardType="numeric" value={apertura} onChangeText={setApertura} />
      <Field etiqueta="Hora de cierre (1–24)" keyboardType="numeric" value={cierre} onChangeText={setCierre} />
      {msg ? <Notice tipo={msg.tipo}>{msg.texto}</Notice> : null}
      <Button bloque titulo="Guardar parámetros" onPress={guardar} />
    </Card>
  );
}

function StockMinimo() {
  const { configuracion: c } = useSession();
  const [minimo, setMinimo] = useState(String(c.stockMinimoVenta ?? 3));
  const [msg, setMsg] = useState<{ tipo: 'exito' | 'error'; texto: string }>();

  const guardar = async () => {
    const n = Number(minimo);
    if (!Number.isInteger(n) || n < 1 || n > 1000) return setMsg({ tipo: 'error', texto: 'El mínimo debe ser un entero de 1 a 1000.' });
    try {
      await actualizarConfiguracion({ stockMinimoVenta: n });
      setMsg({ tipo: 'exito', texto: 'Listo: se aplicó a todos los productos de venta.' });
    } catch (e) {
      setMsg({ tipo: 'error', texto: e instanceof ApiError ? e.message : 'No se pudo guardar.' });
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <Card>
        <Contador etiqueta="Stock mínimo de productos de venta" value={minimo} onChangeText={setMinimo} min={1} ayuda="Se aplica a todos los productos que se venden." />
        {msg ? <Notice tipo={msg.tipo}>{msg.texto}</Notice> : null}
        <Button bloque titulo="Guardar" onPress={guardar} />
      </Card>
      <Notice tipo="info">Los productos operativos (guantes, papel, jabón…) no se venden y siempre avisan cuando queda 1.</Notice>
    </View>
  );
}

function Cuenta() {
  const { usuario } = useSession();
  return (
    <Card style={{ gap: 6 }}>
      <Text style={styles.etiqueta}>Nombre</Text>
      <Text style={styles.valor}>{usuario ? `${usuario.nombre} ${usuario.apellido}`.trim() : '—'}</Text>
      <Text style={[styles.etiqueta, { marginTop: 10 }]}>Correo</Text>
      <Text style={styles.valor}>{usuario?.correo ?? '—'}</Text>
      <Text style={[styles.etiqueta, { marginTop: 10 }]}>Rol</Text>
      <Text style={styles.valor}>Administradora</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  etiqueta: { fontSize: 12, fontWeight: '600', color: colors.textoTenue },
  valor: { fontSize: 16, color: colors.texto },
});
