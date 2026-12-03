import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { colors, radius } from '@/constants/theme';
import { useAsync } from '@/hooks/useAsync';
import { buscarClientes, type ClienteBusqueda } from '@/lib/api';

/**
 * Cliente de una venta o de una cita, como en la web: se escribe nombre o correo, aparece la lista de clientas con cuenta y
 * al elegir una quedan listos su correo y teléfono (para el ticket). Si no hay coincidencia, se usa lo escrito como nombre.
 */
export function BuscadorClienta({ texto, onTexto, cliente, onCliente, etiqueta = 'Cliente (opcional) · nombre o correo' }: {
  texto: string;
  onTexto: (v: string) => void;
  cliente: ClienteBusqueda | null;
  onCliente: (c: ClienteBusqueda | null) => void;
  etiqueta?: string;
}) {
  const [consulta, setConsulta] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setConsulta(texto.trim()), 250);
    return () => clearTimeout(id);
  }, [texto]);
  const clientes = useAsync(() => (cliente ? Promise.resolve([] as ClienteBusqueda[]) : buscarClientes(consulta)), [consulta, cliente?.id]);
  const escribeCorreo = texto.includes('@');

  if (cliente) {
    return (
      <View style={{ gap: 6, marginBottom: 8 }}>
        <Text style={styles.etiqueta}>Cliente</Text>
        <View style={[styles.fila, styles.elegido]}>
          <Avatar usuario={{ nombre: cliente.nombre, foto: cliente.foto }} tam={38} />
          <View style={{ flex: 1 }}>
            <Text style={styles.nombre}>{cliente.nombre} {cliente.apellido}</Text>
            <Text style={styles.sub}>{cliente.correo}</Text>
          </View>
          <Button compacto variante="secundario" titulo="Quitar" onPress={() => { onCliente(null); onTexto(''); }} />
        </View>
      </View>
    );
  }
  return (
    <View>
      <Field etiqueta={etiqueta} autoCapitalize="none" value={texto} onChangeText={onTexto} placeholder="Buscar cliente o escribir un nombre" />
      {(clientes.datos ?? []).length ? (
        <View style={styles.lista}>
          {(clientes.datos ?? []).map((c) => (
            <Pressable key={c.id} accessibilityRole="button" onPress={() => { onCliente(c); onTexto(''); }} style={styles.opcion}>
              <Avatar usuario={{ nombre: c.nombre, foto: c.foto }} tam={34} />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={styles.nombre}>{c.nombre} {c.apellido}</Text>
                <Text numberOfLines={1} style={styles.sub}>{c.correo}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
      {texto.trim().length >= 2 && !escribeCorreo && clientes.datos && !clientes.datos.length ? <Text style={[styles.sub, { marginBottom: 8 }]}>Sin clientes con ese dato: se registrará solo con el nombre escrito.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  etiqueta: { fontSize: 13, fontWeight: '600', color: colors.textoEtiqueta },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  elegido: { padding: 10, borderRadius: radius.input, borderWidth: 1, borderColor: colors.borde, backgroundColor: colors.primarioSuave },
  lista: { borderWidth: 1, borderColor: colors.borde, borderRadius: radius.input, marginBottom: 8, overflow: 'hidden' },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: colors.borde },
  nombre: { fontSize: 14, fontWeight: '600', color: colors.texto },
  sub: { fontSize: 12, color: colors.textoSecundario },
});
