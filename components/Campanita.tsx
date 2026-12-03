import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Linking, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icono } from '@/components/Icono';
import { Button } from '@/components/ui/Button';
import { colors, radius, shadow } from '@/constants/theme';
import { ApiError, borrarAviso, borrarAvisos, destacarResena, marcarAvisosLeidos, obtenerAvisos, obtenerResenasAdmin, type Aviso, type ResenaAdmin } from '@/lib/api';

const ICONO: Record<Aviso['tipo'], { glifo: string; fondo: string; color: string }> = {
  contacto: { glifo: '✉', fondo: colors.infoFondo, color: colors.info },
  cita: { glifo: '✚', fondo: colors.exitoFondo, color: colors.exito },
  cancelacion: { glifo: '✕', fondo: colors.peligroFondo, color: colors.peligro },
  resena: { glifo: '★', fondo: colors.avisoFondo, color: colors.aviso },
  apartado: { glifo: '🛍', fondo: colors.infoFondo, color: colors.info },
};

/** "hace 5 min", "hace 2 h", "ayer" o la fecha. */
function hace(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  if (min < 1440) return `hace ${Math.round(min / 60)} h`;
  if (min < 2880) return 'ayer';
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

/** Un mensaje de contacto trae el correo en la primera línea y el mensaje desde la tercera. */
function partes(a: Aviso) {
  if (a.tipo !== 'contacto') return { correo: undefined, texto: a.detalle };
  const [correo, , ...resto] = a.detalle.split('\n');
  return { correo, texto: resto.join('\n') };
}

/**
 * Campanita de la administradora: avisos de mensajes de contacto, citas nuevas o canceladas y reseñas nuevas.
 *  - Tocar un aviso lo abre en una ventana (con ✕ arriba a la derecha) y lo marca como leído.
 *  - Se quita con la ✕ de su fila o deslizándolo hacia un lado; «Limpiar todo» vacía la lista.
 *  - Se actualiza sola cada minuto y al volver a la app.
 */
export function Campanita() {
  const { top } = useSafeAreaInsets();
  const [abierto, setAbierto] = useState(false);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [detalle, setDetalle] = useState<Aviso | null>(null);
  const router = useRouter();

  const cargar = useCallback(() => {
    obtenerAvisos().then((r) => { setAvisos(r.avisos); setNoLeidas(r.noLeidas); }).catch(() => undefined);
  }, []);
  useEffect(() => {
    cargar();
    const cada = setInterval(cargar, 60_000);
    const sub = AppState.addEventListener('change', (e) => { if (e === 'active') cargar(); });
    return () => { clearInterval(cada); sub.remove(); };
  }, [cargar]);

  const leer = (a: Aviso) => {
    if (a.leida) return;
    setAvisos((l) => l.map((x) => (x.id === a.id ? { ...x, leida: true } : x)));
    setNoLeidas((n) => Math.max(0, n - 1));
    marcarAvisosLeidos(a.id).catch(cargar);
  };
  const leerTodas = () => {
    setAvisos((l) => l.map((x) => ({ ...x, leida: true })));
    setNoLeidas(0);
    marcarAvisosLeidos().catch(cargar);
  };
  const quitar = (a: Aviso) => {
    setAvisos((l) => l.filter((x) => x.id !== a.id));
    if (!a.leida) setNoLeidas((n) => Math.max(0, n - 1));
    setDetalle((d) => (d?.id === a.id ? null : d));
    borrarAviso(a.id).catch(cargar);
  };
  const limpiar = () => {
    setAvisos([]);
    setNoLeidas(0);
    setDetalle(null);
    borrarAvisos().catch(cargar);
  };
  const ver = (a: Aviso) => { leer(a); setDetalle({ ...a, leida: true }); };

  // Pantallas de la app a las que lleva un aviso (los avisos de contacto no tienen destino aquí).
  // Cada tipo de aviso ofrece SU acción: cita → agenda, apartado → apartados, reseña → la reseña misma, contacto → responder.
  const DESTINOS: Record<string, string> = { '/agenda': 'Ver en mi agenda', '/apartados': 'Ver apartados' };
  const rutaDe = (enlace?: string) => enlace?.split('?')[0] ?? '';
  const ir = (enlace: string) => { setDetalle(null); setAbierto(false); router.navigate(rutaDe(enlace) as never); };

  const d = detalle ? partes(detalle) : null;
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={noLeidas ? `Avisos, ${noLeidas} sin leer` : 'Avisos'} hitSlop={8} onPress={() => { cargar(); setAbierto(true); }} style={styles.gatillo}>
        <Icono ios="bell.fill" material="notifications" color={colors.primario} size={37} />
        {noLeidas ? <View style={styles.contador}><Text style={styles.contadorTexto}>{noLeidas > 9 ? '9+' : noLeidas}</Text></View> : null}
      </Pressable>
      <Modal transparent visible={abierto} animationType="fade" onRequestClose={() => (detalle ? setDetalle(null) : setAbierto(false))}>
        <Pressable accessibilityLabel="Cerrar avisos" style={styles.fondo} onPress={() => setAbierto(false)}>
          <Pressable style={[styles.panel, { top: top + 56 }]} onPress={() => undefined}>
            <View style={styles.cabecera}>
              <Text style={styles.titulo}>Avisos</Text>
              <View style={styles.acciones}>
                {noLeidas ? <Pressable accessibilityRole="button" hitSlop={6} onPress={leerTodas}><Text style={styles.enlace}>Marcar leído</Text></Pressable> : null}
                {avisos.length ? <Pressable accessibilityRole="button" hitSlop={6} onPress={limpiar}><Text style={[styles.enlace, { color: colors.peligro }]}>Limpiar todo</Text></Pressable> : null}
              </View>
            </View>
            <ScrollView style={{ maxHeight: 420 }}>
              {!avisos.length ? <Text style={styles.vacio}>Todo al día, aún no hay avisos.</Text> : null}
              {avisos.map((a) => <Fila key={a.id} aviso={a} alTocar={() => ver(a)} alQuitar={() => quitar(a)} />)}
            </ScrollView>
          </Pressable>
        </Pressable>

        {detalle && d ? (
          <View style={styles.fondoDetalle}>
            <Pressable accessibilityLabel="Cerrar aviso" style={StyleSheet.absoluteFill} onPress={() => setDetalle(null)} />
            <View style={styles.caja}>
              <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" hitSlop={10} onPress={() => setDetalle(null)} style={styles.x}><Text style={styles.xTexto}>✕</Text></Pressable>
              <View style={[styles.icono, { backgroundColor: ICONO[detalle.tipo].fondo, marginBottom: 10 }]}><Text style={{ color: ICONO[detalle.tipo].color, fontSize: 16, fontWeight: '700' }}>{ICONO[detalle.tipo].glifo}</Text></View>
              <Text style={[styles.detalleTitulo, { paddingRight: 36 }]}>{detalle.titulo}</Text>
              {d.correo ? <Text style={styles.hace}>{d.correo}</Text> : null}
              <ScrollView style={{ maxHeight: 260, marginTop: 8 }}>
                <Text style={styles.detalleTexto}>{d.texto || 'Sin más detalles.'}</Text>
              </ScrollView>
              {detalle.tipo === 'resena' ? <ReseñaDelAviso idResena={new URLSearchParams(detalle.enlace?.split('?')[1] ?? '').get('r')} alAbrirLista={() => ir('/resenas')} /> : null}
              <Text style={[styles.hace, { marginTop: 10 }]}>{new Date(detalle.fecha).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })} · {hace(detalle.fecha)}</Text>
              <View style={{ height: 14 }} />
              {d.correo ? <><Button bloque titulo="Responder por correo" onPress={() => void Linking.openURL(`mailto:${d.correo}`)} /><View style={{ height: 8 }} /></> : null}
              {DESTINOS[rutaDe(detalle.enlace)] ? <Button bloque titulo={DESTINOS[rutaDe(detalle.enlace)]} onPress={() => ir(detalle.enlace!)} /> : null}
            </View>
          </View>
        ) : null}
      </Modal>
    </>
  );
}

/**
 * La reseña dentro del aviso: estrellas, quién, comentario y el corazón para destacarla EN el mismo popup.
 * El corazón cambia al instante con un pequeño "latido" y se guarda en segundo plano, sin recargar nada; si falla, vuelve a como estaba.
 */
function ReseñaDelAviso({ idResena, alAbrirLista }: { idResena: string | null; alAbrirLista: () => void }) {
  const [resena, setResena] = useState<ResenaAdmin | null | undefined>(undefined); // undefined = cargando, null = no se encontró
  const [error, setError] = useState<string>();
  const [escala] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!idResena) return;
    obtenerResenasAdmin().then((r) => setResena(r.resenas.find((x) => x.id === idResena) ?? null)).catch(() => setResena(null));
  }, [idResena]);

  if (idResena && resena === undefined) return <Text style={styles.hace}>Cargando reseña…</Text>;
  if (!resena) return <Button bloque variante="secundario" titulo="Ver reseñas" onPress={alAbrirLista} />;

  const alternar = async () => {
    const nueva = !resena.destacada;
    setError(undefined);
    setResena({ ...resena, destacada: nueva });
    Animated.sequence([
      Animated.timing(escala, { toValue: 1.35, duration: 120, useNativeDriver: true }),
      Animated.spring(escala, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    try {
      await destacarResena(resena.id, nueva, false);
    } catch (e) {
      setResena((r) => (r ? { ...r, destacada: !nueva } : r));
      setError(e instanceof ApiError ? e.message : 'No se pudo actualizar la reseña.');
    }
  };

  return (
    <View style={styles.resena}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: colors.aviso, fontSize: 18 }} accessibilityLabel={`${resena.calificacion} de 5 estrellas`}>{'★'.repeat(resena.calificacion)}{'☆'.repeat(5 - resena.calificacion)}</Text>
        <Text style={styles.resenaNombre}>{resena.cliente}</Text>
        <Text style={styles.hace}>{resena.servicios.join(', ')}</Text>
        {resena.destacada ? <Text style={[styles.hace, { color: colors.exito }]}>Destacada en el inicio de la web</Text> : null}
        {error ? <Text style={[styles.hace, { color: colors.peligro }]}>{error}</Text> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={resena.destacada ? 'Quitar de destacadas' : 'Destacar en la página de inicio'} accessibilityState={{ selected: resena.destacada }} hitSlop={8} onPress={() => void alternar()} style={styles.corazon}>
        <Animated.View style={{ transform: [{ scale: escala }] }}>
          <Icono ios={resena.destacada ? 'heart.fill' : 'heart'} material={resena.destacada ? 'favorite' : 'favorite_border'} color={resena.destacada ? colors.peligro : colors.textoSecundario} size={34} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

/** Fila de aviso: se toca para abrirla, se quita con su ✕ o deslizándola hacia un lado. */
function Fila({ aviso: a, alTocar, alQuitar }: { aviso: Aviso; alTocar: () => void; alQuitar: () => void }) {
  const [x] = useState(() => new Animated.Value(0));
  const quitando = useRef(false);
  const quitar = useRef(alQuitar);
  useEffect(() => { quitar.current = alQuitar; });

  // Los refs solo se leen dentro de los manejadores del gesto (nunca al dibujar); el lint no distingue el inicializador perezoso.
  /* eslint-disable react-hooks/refs */
  const [gesto] = useState(() =>
    PanResponder.create({
      // Solo arranca con un deslizamiento claramente horizontal; así no estorba al desplazamiento vertical de la lista.
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove: (_e, g) => x.setValue(g.dx),
      onPanResponderRelease: (_e, g) => {
        if (Math.abs(g.dx) > 110 && !quitando.current) {
          quitando.current = true;
          Animated.timing(x, { toValue: g.dx > 0 ? 500 : -500, duration: 160, useNativeDriver: true }).start(() => quitar.current());
        } else {
          Animated.spring(x, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
        }
      },
      onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
    }),
  );
  /* eslint-enable react-hooks/refs */

  const { texto } = partes(a);
  const i = ICONO[a.tipo];
  return (
    <View style={styles.contenedorFila}>
      <View style={styles.fondoBorrar}><Text style={styles.fondoBorrarTexto}>Eliminar</Text></View>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...gesto.panHandlers}>
        <Pressable accessibilityRole="button" accessibilityHint="Desliza hacia un lado para eliminar" onPress={alTocar} style={[styles.aviso, !a.leida && { backgroundColor: colors.primarioSuave }]}>
          <View style={[styles.icono, { backgroundColor: i.fondo }]}><Text style={{ color: i.color, fontSize: 15, fontWeight: '700' }}>{i.glifo}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.avisoTitulo, !a.leida && { fontWeight: '800' }]}>{a.titulo}</Text>
            <Text numberOfLines={2} style={styles.detalleCorto}>{texto}</Text>
            <Text style={styles.hace}>{hace(a.fecha)}</Text>
          </View>
          {!a.leida ? <View style={styles.punto} /> : null}
          <Pressable accessibilityRole="button" accessibilityLabel="Quitar este aviso" hitSlop={8} onPress={alQuitar} style={styles.quitar}><Text style={styles.quitarTexto}>✕</Text></Pressable>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  gatillo: { marginRight: 6, padding: 4 },
  contador: { position: 'absolute', top: -2, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.peligro, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  contadorTexto: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)' },
  panel: { position: 'absolute', right: 12, left: 12, maxWidth: 400, alignSelf: 'flex-end', backgroundColor: colors.superficie, borderRadius: radius.tarjeta, padding: 12, ...shadow.tarjeta },
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 8, gap: 8 },
  acciones: { flexDirection: 'row', gap: 14 },
  titulo: { fontSize: 17, fontWeight: 'bold', color: colors.texto },
  resena: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, padding: 12, borderRadius: radius.input, borderWidth: 1, borderColor: colors.borde, backgroundColor: colors.primarioSuave },
  resenaNombre: { fontSize: 14, fontWeight: '600', color: colors.texto },
  corazon: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  enlace: { fontSize: 13, color: colors.primario, fontWeight: '600' },
  vacio: { padding: 20, color: colors.textoSecundario, fontSize: 14, textAlign: 'center' },
  contenedorFila: { marginBottom: 4, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.peligro },
  fondoBorrar: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, justifyContent: 'center', alignItems: 'center' },
  fondoBorrarTexto: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  aviso: { flexDirection: 'row', gap: 10, padding: 10, alignItems: 'flex-start', backgroundColor: colors.superficie },
  icono: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  avisoTitulo: { fontSize: 14, fontWeight: '600', color: colors.texto },
  detalleCorto: { fontSize: 13, lineHeight: 18, color: colors.textoSecundario, marginTop: 2 },
  hace: { fontSize: 12, color: colors.textoTenue, marginTop: 2 },
  punto: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primario, marginTop: 4 },
  quitar: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  quitarTexto: { fontSize: 14, color: colors.textoSecundario, fontWeight: '600' },
  fondoDetalle: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(8,6,14,0.6)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  caja: { width: '100%', maxWidth: 420, backgroundColor: colors.superficie, borderRadius: radius.tarjeta, padding: 20, ...shadow.tarjeta },
  x: { position: 'absolute', top: 10, right: 10, width: 34, height: 34, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  xTexto: { fontSize: 18, color: colors.textoSecundario, fontWeight: '600' },
  detalleTitulo: { fontSize: 18, fontWeight: 'bold', color: colors.texto },
  detalleTexto: { fontSize: 15, lineHeight: 22, color: colors.textoEtiqueta },
});
