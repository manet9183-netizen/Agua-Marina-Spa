import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { Badge, Cargando, ErrorCarga, Notice } from '@/components/ui/Feedback';
import { Card, PageHeader } from '@/components/ui/Layout';
import { colors } from '@/constants/theme';
import { useAsync } from '@/hooks/useAsync';
import { ApiError, destacarResena, obtenerResenasAdmin } from '@/lib/api';
import { formatoFechaLarga } from '@/lib/dates';
import { useDb } from '@/lib/store';

/** Lista de reseñas de las clientas (administradora). La usan la pantalla Reseñas y el panel del menú de ajustes. */
export function ListaResenas() {
  const db = useDb();
  const { datos, cargando, error, recargar } = useAsync(() => obtenerResenasAdmin(), [db.revision]);
  const [aviso, setAviso] = useState<string>();

  const alternar = async (id: string, destacada: boolean) => {
    setAviso(undefined);
    try {
      await destacarResena(id, !destacada);
      recargar();
    } catch (e) {
      setAviso(e instanceof ApiError ? e.message : 'No se pudo actualizar la reseña.');
    }
  };

  return (
    <>
      <PageHeader sobretitulo="Administración" titulo="Reseñas" descripcion="Lo que opinan los clientes. Toca el corazón para destacar una reseña en la página de inicio." />
      {datos?.total ? <Text style={styles.resumen}>{datos.total} {datos.total === 1 ? 'reseña' : 'reseñas'} · promedio {datos.promedio?.toFixed(1)} de 5</Text> : null}
      {aviso ? <Notice tipo="error">{aviso}</Notice> : null}
      {error ? <ErrorCarga mensaje={error} onReintentar={recargar} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {datos && !datos.resenas.length ? <Card><Text style={styles.sub}>Aún no hay reseñas. Aparecerán cuando los clientes califiquen sus citas.</Text></Card> : null}

      <View style={{ gap: 12 }}>
        {(datos?.resenas ?? []).map((r) => (
          <Card key={r.id} style={[styles.fila, r.destacada && { borderWidth: 1, borderColor: colors.primario }]}>
            <View style={{ flex: 1, gap: 4, minWidth: 200 }}>
              <View style={styles.cabecera}>
                <Text style={styles.estrellas} accessibilityLabel={`${r.calificacion} de 5 estrellas`}>{'★'.repeat(r.calificacion)}{'☆'.repeat(5 - r.calificacion)}</Text>
                {r.destacada ? <Badge tipo="exito" texto="Destacada en el inicio" /> : null}
              </View>
              <Text style={styles.nombre}>{r.cliente}{r.correo ? ` · ${r.correo}` : ''}</Text>
              <Text style={styles.sub}>{r.servicios.join(', ')}{r.fechaCita ? ` · cita del ${formatoFechaLarga(r.fechaCita)}` : ''}</Text>
              {r.comentario?.trim() ? <Text style={styles.comentario}>«{r.comentario.trim()}»</Text> : <Text style={styles.sub}>Sin comentario (solo calificación).</Text>}
              <Text style={styles.sub}>Escrita el {formatoFechaLarga(r.fecha)}</Text>
              {r.destacada && !r.comentario?.trim() ? <Text style={[styles.sub, { color: colors.aviso }]}>Sin comentario: no se mostrará en el inicio hasta que escriba uno.</Text> : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={r.destacada ? 'Quitar de destacadas' : 'Destacar en la página de inicio'}
              accessibilityState={{ selected: r.destacada }}
              hitSlop={8}
              onPress={() => alternar(r.id, r.destacada)}
              style={styles.corazon}>
              <Icono ios={r.destacada ? 'heart.fill' : 'heart'} material={r.destacada ? 'favorite' : 'favorite_border'} color={r.destacada ? colors.peligro : colors.textoSecundario} size={28} />
            </Pressable>
          </Card>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  resumen: { fontSize: 14, fontWeight: '600', color: colors.textoEtiqueta, marginBottom: 12 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: 16 },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  estrellas: { fontSize: 18, color: colors.aviso },
  nombre: { fontSize: 14, fontWeight: 'bold', color: colors.texto },
  sub: { fontSize: 12, color: colors.textoSecundario },
  comentario: { fontSize: 14, color: colors.textoEtiqueta, lineHeight: 20 },
  corazon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
