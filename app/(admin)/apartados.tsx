import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Pantalla } from '@/components/Pantalla';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Badge, Cargando, ErrorCarga, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { Card, PageHeader } from '@/components/ui/Layout';
import { colors } from '@/constants/theme';
import { useAsync } from '@/hooks/useAsync';
import { ApiError, cancelarApartado, entregarApartado, obtenerApartadosAdmin } from '@/lib/api';
import { dinero } from '@/lib/format';
import { useDb } from '@/lib/store';
import type { Apartado, EstadoApartado, MetodoPago } from '@/lib/types';

/**
 * Click & collect. Las clientas apartan productos desde la web; cuando los recogen en la clínica, la administradora
 * confirma aquí que pagaron: eso registra la venta y descuenta el inventario. Solo se confirma o se cancela (no se editan).
 */
const METODOS: MetodoPago[] = ['Efectivo', 'Terminal bancaria', 'Transferencia'];
const TIPO: Record<EstadoApartado, 'exito' | 'info' | 'error' | 'aviso'> = { Pendiente: 'aviso', Entregado: 'exito', Cancelado: 'error', Vencido: 'info' };
const diaLimite = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
const fecha = (iso: string) => new Date(iso).toLocaleString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function Apartados() {
  const db = useDb();
  const { datos, cargando, error, recargar } = useAsync(() => obtenerApartadosAdmin(), [db.revision]);
  const [aviso, setAviso] = useState<string>();
  const pendientes = (datos ?? []).filter((a) => a.estado === 'Pendiente');
  const historial = (datos ?? []).filter((a) => a.estado !== 'Pendiente');

  return (
    <Pantalla>
      <PageHeader sobretitulo="Administración" titulo="Apartados" descripcion="Productos que los clientes apartaron en la web. Confirma el pago cuando los recojan." />
      {aviso ? <Notice tipo="exito">{aviso}</Notice> : null}
      {error ? <ErrorCarga mensaje={error} onReintentar={recargar} /> : null}
      {cargando && !datos ? <Cargando /> : null}

      <Text style={styles.seccion}>Por entregar ({pendientes.length})</Text>
      {datos && !pendientes.length ? <Card><Text style={styles.sub}>No hay apartados pendientes.</Text></Card> : null}
      <View style={{ gap: 12 }}>
        {pendientes.map((a) => <Tarjeta key={a.id} apartado={a} alCambiar={(m) => { setAviso(m); recargar(); }} />)}
      </View>

      {historial.length ? <Text style={[styles.seccion, { marginTop: 24 }]}>Historial reciente</Text> : null}
      <View style={{ gap: 12 }}>
        {historial.map((a) => <Tarjeta key={a.id} apartado={a} alCambiar={() => undefined} />)}
      </View>
    </Pantalla>
  );
}

function Tarjeta({ apartado: a, alCambiar }: { apartado: Apartado; alCambiar: (mensaje?: string) => void }) {
  const [modo, setModo] = useState<'cobrar' | 'cancelar'>();
  const [metodo, setMetodo] = useState<MetodoPago>('Efectivo');
  const [motivo, setMotivo] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string>();

  const ejecutar = async (accion: () => Promise<unknown>, mensaje: string) => {
    setCargando(true);
    setError(undefined);
    try {
      await accion();
      alCambiar(mensaje);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo completar la acción.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <Card style={{ gap: 8 }}>
      <View style={styles.fila}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.titulo}>{a.cliente?.nombre ?? 'Cliente'}</Text>
          <Text style={styles.sub}>{[a.cliente?.telefono, a.cliente?.correo].filter(Boolean).join(' · ')}</Text>
        </View>
        <Badge tipo={TIPO[a.estado]} texto={a.estado === 'Vencido' ? 'Perdido' : a.estado} />
      </View>
      {a.lineas.map((l) => <Text key={l.idItem} style={styles.linea}>{l.cantidad} × {l.nombre} <Text style={styles.sub}>({dinero(l.precioUnitario)} c/u)</Text></Text>)}
      <Text style={styles.total}>Total {dinero(a.total)}</Text>
      <Text style={styles.sub}>{a.estado === 'Pendiente' ? `Vence ${diaLimite(a.venceEn)}` : `${a.estado === 'Vencido' ? 'Perdido (no se recogió a tiempo)' : a.estado} ${a.resueltoEn ? fecha(a.resueltoEn) : ''}${a.nota ? ` · ${a.nota}` : ''}`}</Text>
      {error ? <Notice tipo="error">{error}</Notice> : null}

      {a.estado === 'Pendiente' ? (
        modo === 'cobrar' ? (
          <View style={{ gap: 8 }}>
            <Text style={styles.sub}>¿Cómo pagó el cliente?</Text>
            <View style={styles.fila}>{METODOS.map((m) => <Chip key={m} texto={m} activo={metodo === m} onPress={() => setMetodo(m)} />)}</View>
            <View style={styles.fila}>
              <Button compacto titulo={`Confirmar pago de ${dinero(a.total)}`} cargando={cargando} onPress={() => ejecutar(() => entregarApartado(a.id, metodo), 'Entrega registrada: se creó la venta y se descontó el inventario.')} />
              <Button variante="secundario" compacto titulo="Volver" onPress={() => setModo(undefined)} />
            </View>
          </View>
        ) : modo === 'cancelar' ? (
          <View style={{ gap: 8 }}>
            <Field etiqueta="Motivo (se le avisa al cliente)" placeholder="Opcional" value={motivo} onChangeText={setMotivo} maxLength={200} />
            <View style={styles.fila}>
              <Button variante="peligro" compacto titulo="Cancelar apartado" cargando={cargando} onPress={() => ejecutar(() => cancelarApartado(a.id, motivo.trim() || undefined), 'Apartado cancelado.')} />
              <Button variante="secundario" compacto titulo="Volver" onPress={() => setModo(undefined)} />
            </View>
          </View>
        ) : (
          <View style={styles.fila}>
            <Button compacto titulo="Recogió y pagó" onPress={() => setModo('cobrar')} />
            <Button variante="secundario" compacto titulo="Cancelar…" onPress={() => setModo('cancelar')} />
          </View>
        )
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  seccion: { fontSize: 15, fontWeight: 'bold', color: colors.texto, marginVertical: 10 },
  titulo: { fontSize: 16, fontWeight: 'bold', color: colors.texto },
  linea: { fontSize: 14, color: colors.texto },
  total: { fontSize: 16, fontWeight: 'bold', color: colors.texto },
  sub: { fontSize: 13, color: colors.textoSecundario },
});
