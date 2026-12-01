import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { Pantalla } from '@/components/Pantalla';
import { Button } from '@/components/ui/Button';
import { Cargando, Notice, Vacio, ErrorCarga } from '@/components/ui/Feedback';
import { Card, PageHeader } from '@/components/ui/Layout';
import { colors, radius } from '@/constants/theme';
import { useAsync } from '@/hooks/useAsync';
import { ApiError, cerrarCita, obtenerAgenda, obtenerExpediente, type CitaAgenda } from '@/lib/api';
import { claveDia, formatoFechaLarga, hhmm, sumarDias } from '@/lib/dates';
import { dinero } from '@/lib/format';
import { useDb } from '@/lib/store';
import type { EstadoCita } from '@/lib/types';

/**
 * INT-06 · Agenda de la administradora y expediente médico (CU-04; SAL-04, SAL-05;
 * ENT-09 cierre de cita). Historia de usuario 5: "visualizar la agenda de citas
 * organizadas del día".
 *  - Resumen del día en tres tarjetas y línea de tiempo con una franja de color por estado.
 *  - "Finalizar", "No se presentó" y "Cancelar" solo existen sobre citas Confirmadas y piden
 *    confirmación breve. "No se presentó" solo procede cuando ya pasó la hora de inicio
 *    (lo valida la API; la UI muestra su mensaje).
 *  - El expediente médico se pide a la API solo bajo demanda y solo la admin puede
 *    verlo (RF-M01-03, RNB-05): no se carga con la lista de la agenda.
 *  - Los parámetros de agenda viven en Ajustes (menú de la esquina superior derecha).
 */
const ESTADO: Record<EstadoCita, { texto: string; color: string; fondo: string; ios: string; material: string }> = {
  Confirmada: { texto: 'Por atender', color: colors.primario, fondo: colors.primarioSuave, ios: 'clock', material: 'schedule' },
  Finalizada: { texto: 'Finalizada', color: colors.exito, fondo: colors.exitoFondo, ios: 'checkmark.circle.fill', material: 'check_circle' },
  NoShow: { texto: 'No se presentó', color: colors.aviso, fondo: colors.avisoFondo, ios: 'person.slash', material: 'person_off' },
  Cancelada: { texto: 'Cancelada', color: colors.peligro, fondo: colors.peligroFondo, ios: 'xmark.circle.fill', material: 'cancel' },
};

export default function Agenda() {
  const router = useRouter();
  const db = useDb();
  const [dia, setDia] = useState(new Date());
  const clave = claveDia(dia);
  const { datos, cargando, error, recargar } = useAsync(() => obtenerAgenda(clave), [clave, db.revision]);

  const cuenta = (e: EstadoCita) => (datos ?? []).filter((c) => c.estado === e).length;
  const esHoy = clave === claveDia(new Date());

  return (
    <Pantalla>
      <PageHeader
        sobretitulo="Administración"
        titulo="Agenda del día"
        descripcion={formatoFechaLarga(dia)}
        acciones={<Button compacto titulo="Agendar cita" icono={(c) => <Icono ios="plus" material="add" color={c} size={18} />} onPress={() => router.push('/agendar-cita')} />}
      />

      <View style={styles.navegador}>
        <Pressable accessibilityRole="button" accessibilityLabel="Día anterior" onPress={() => setDia(sumarDias(dia, -1))} style={styles.flecha}>
          <Icono ios="chevron.left" material="chevron_left" color={colors.primario} size={22} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => setDia(new Date())} style={[styles.hoy, esHoy && { backgroundColor: colors.primario }]}>
          <Text style={[styles.hoyTexto, esHoy && { color: '#fff' }]}>{esHoy ? 'Hoy' : 'Ir a hoy'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Día siguiente" onPress={() => setDia(sumarDias(dia, 1))} style={styles.flecha}>
          <Icono ios="chevron.right" material="chevron_right" color={colors.primario} size={22} />
        </Pressable>
      </View>

      <View style={styles.resumen}>
        <Dato valor={datos?.length ?? 0} texto="Citas" color={colors.texto} fondo={colors.superficie} />
        <Dato valor={cuenta('Confirmada')} texto="Por atender" color={colors.primario} fondo={colors.primarioSuave} />
        <Dato valor={cuenta('Finalizada')} texto="Finalizadas" color={colors.exito} fondo={colors.exitoFondo} />
      </View>

      <View style={{ gap: 12 }}>
        {error ? <ErrorCarga mensaje={error} onReintentar={recargar} /> : null}
        {cargando && !datos ? <Cargando /> : null}
        {datos && !datos.length ? <Vacio titulo="Sin citas" detalle="No hay citas registradas para este día." /> : null}
        {(datos ?? []).map((c) => (
          <FilaCita key={c.id} cita={c} />
        ))}
      </View>
    </Pantalla>
  );
}

function Dato({ valor, texto, color, fondo }: { valor: number; texto: string; color: string; fondo: string }) {
  return (
    <View style={[styles.dato, { backgroundColor: fondo }]}>
      <Text style={[styles.datoValor, { color }]}>{valor}</Text>
      <Text style={styles.datoTexto}>{texto}</Text>
    </View>
  );
}

function FilaCita({ cita }: { cita: CitaAgenda }) {
  const [confirmando, setConfirmando] = useState<'Finalizada' | 'NoShow' | 'Cancelada' | null>(null);
  const [error, setError] = useState<string>();
  const [verExp, setVerExp] = useState(false);
  const [cargando, setCargando] = useState(false);
  const total = cita.servicios.reduce((a, s) => a + s.costo, 0);
  const e = ESTADO[cita.estado];

  const cerrar = async () => {
    if (!confirmando) return;
    setCargando(true);
    setError(undefined);
    try {
      await cerrarCita(cita.id, confirmando);
      setConfirmando(null);
    } catch (ex) {
      setError(ex instanceof ApiError ? ex.message : 'No se pudo cerrar la cita.');
      setConfirmando(null);
    } finally {
      setCargando(false);
    }
  };

  return (
    <Card style={styles.cita}>
      <View style={[styles.franja, { backgroundColor: e.color }]} />
      <View style={styles.cuerpo}>
        <View style={styles.cabecera}>
          <View>
            <Text style={styles.hora}>{hhmm(new Date(cita.inicio))}</Text>
            <Text style={styles.horaFin}>a {hhmm(new Date(cita.fin))}</Text>
          </View>
          <View style={[styles.estado, { backgroundColor: e.fondo }]}>
            <Icono ios={e.ios} material={e.material} color={e.color} size={16} />
            <Text style={[styles.estadoTexto, { color: e.color }]}>{e.texto}</Text>
          </View>
        </View>

        <View style={styles.fila}>
          <Icono ios="person.fill" material="person" color={colors.textoTenue} size={18} />
          <Text style={styles.cliente}>
            {cita.cliente.nombre} {cita.cliente.apellido}
          </Text>
        </View>
        {cita.cliente.telefono ? (
          <View style={styles.fila}>
            <Icono ios="phone.fill" material="call" color={colors.textoTenue} size={16} />
            <Text style={styles.sub}>{cita.cliente.telefono}</Text>
          </View>
        ) : null}
        <View style={styles.fila}>
          <Icono ios="sparkles" material="spa" color={colors.acento} size={18} />
          <Text style={[styles.sub, { flex: 1 }]}>{cita.servicios.map((s) => s.nombre).join(' + ')}</Text>
          <Text style={styles.precio}>{dinero(total)}</Text>
        </View>
        {cita.motivoCancelacion ? <Text style={styles.sub}>Motivo de cancelación: {cita.motivoCancelacion}</Text> : null}
        {error ? <Notice tipo="error">{error}</Notice> : null}

        <View style={styles.acciones}>
          {cita.estado === 'Confirmada' && !confirmando ? (
            <>
              <Button compacto titulo="Finalizar" icono={(c) => <Icono ios="checkmark" material="check" color={c} size={16} />} onPress={() => setConfirmando('Finalizada')} />
              <Button compacto variante="secundario" titulo="No llegó" icono={(c) => <Icono ios="person.slash" material="person_off" color={c} size={16} />} onPress={() => setConfirmando('NoShow')} />
              <Button compacto variante="fantasma" titulo="Cancelar" icono={(c) => <Icono ios="xmark" material="close" color={c} size={16} />} onPress={() => setConfirmando('Cancelada')} />
            </>
          ) : null}
          {confirmando ? (
            <>
              <Text style={styles.sub}>¿Marcar como {confirmando === 'Finalizada' ? 'finalizada' : confirmando === 'NoShow' ? 'no se presentó' : 'cancelada'}?</Text>
              <Button compacto titulo="Sí, confirmar" cargando={cargando} onPress={cerrar} />
              <Button compacto variante="secundario" titulo="No" onPress={() => setConfirmando(null)} />
            </>
          ) : null}
          {cita.idUsuario ? (
            <Button
              compacto
              variante="fantasma"
              titulo={verExp ? 'Ocultar expediente' : 'Expediente médico'}
              icono={(c) => <Icono ios="cross.case" material="medical_information" color={c} size={16} />}
              onPress={() => setVerExp(!verExp)}
            />
          ) : null}
        </View>
        {verExp && cita.idUsuario ? <Expediente idUsuario={cita.idUsuario} /> : null}
      </View>
    </Card>
  );
}

/** SAL-05 · Expediente médico del cliente. Solo se solicita al abrirlo. */
function Expediente({ idUsuario }: { idUsuario: string }) {
  const { datos, error, cargando } = useAsync(() => obtenerExpediente(idUsuario), [idUsuario]);
  if (cargando) return <Cargando />;
  if (error) return <Notice tipo="error">{error}</Notice>;
  const h = datos?.historial;
  if (!h) return <Notice tipo="aviso">Este cliente aún no llena su cuestionario.</Notice>;
  return (
    <View style={styles.expediente}>
      <Text style={styles.expTitulo}>Expediente · {datos.cliente.nombre} {datos.cliente.apellido}</Text>
      <Text style={styles.sub}>Alergias: {h.alergias}</Text>
      <Text style={styles.sub}>Lesiones o dolores: {h.lesionesODolores}</Text>
      <Text style={styles.sub}>Padecimientos crónicos: {h.padecimientosCronicos}</Text>
      {h.observacionesAdicionales ? <Text style={styles.sub}>Observaciones: {h.observacionesAdicionales}</Text> : null}
      <Text style={[styles.sub, { opacity: 0.7 }]}>Llenado: {new Date(h.fechaLlenado).toLocaleDateString('es-MX')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  navegador: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: 16 },
  flecha: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.superficie, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.borde },
  hoy: { paddingVertical: 10, paddingHorizontal: 28, borderRadius: radius.pill, backgroundColor: colors.primarioSuave },
  hoyTexto: { fontWeight: 'bold', color: colors.primario, fontSize: 14 },
  resumen: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  dato: { flex: 1, borderRadius: 16, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.borde },
  datoValor: { fontSize: 28, fontWeight: 'bold' },
  datoTexto: { fontSize: 12, color: colors.textoSecundario, marginTop: 2 },
  cita: { flexDirection: 'row', padding: 0, overflow: 'hidden' },
  franja: { width: 6 },
  cuerpo: { flex: 1, padding: 16, gap: 8 },
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  hora: { fontSize: 26, fontWeight: 'bold', color: colors.texto, lineHeight: 28 },
  horaFin: { fontSize: 12, color: colors.textoTenue },
  estado: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: radius.pill },
  estadoTexto: { fontSize: 12, fontWeight: 'bold' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cliente: { fontSize: 16, fontWeight: '600', color: colors.texto, flex: 1 },
  sub: { fontSize: 13, color: colors.textoSecundario },
  precio: { fontSize: 15, fontWeight: 'bold', color: colors.primario },
  acciones: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 },
  expediente: { backgroundColor: colors.primarioSuave, borderRadius: 12, padding: 12, gap: 4 },
  expTitulo: { fontSize: 14, fontWeight: 'bold', color: colors.texto, marginBottom: 8 },
});
