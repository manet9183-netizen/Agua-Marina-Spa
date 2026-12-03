import { useEffect, useState } from 'react';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/ui/Button';
import { Contador } from '@/components/ui/Contador';
import { Field } from '@/components/ui/Field';
import { Notice } from '@/components/ui/Feedback';
import { Card } from '@/components/ui/Layout';
import { colors } from '@/constants/theme';
import { useSession } from '@/hooks/useSession';
import { ApiError, actualizarConfiguracion, actualizarPerfil, guardarFotoPerfil, obtenerMiCuenta, refrescarConfiguracion } from '@/lib/api';
import { formatearTelefono, hayErrores, soloDigitos, validarNombre, validarTelefono, type Errores } from '@/lib/validation';
import type { UsuarioPublico } from '@/lib/types';

/**
 * Contenido de los ajustes de la administradora. Lo usa el panel del menú de la cabecera (ventana) y la pantalla /ajustes.
 * Cada sección vuelve a pedir sus datos al servidor al abrirse, para no mostrar valores viejos guardados en el teléfono.
 *  - agenda: anticipación mínima para cancelar y horario de atención (RNB-08).
 *  - inventario: existencia mínima (alerta) de los productos de venta. Los operativos siempre avisan en 1.
 *  - cuenta: datos de la sesión.
 */
export type Seccion = 'agenda' | 'inventario' | 'cuenta';
export const TITULOS: Record<Seccion, { titulo: string; descripcion: string }> = {
  agenda: { titulo: 'Parámetros de agenda', descripcion: 'Horario de atención y margen de cancelación.' },
  inventario: { titulo: 'Stock mínimo', descripcion: 'Cuándo avisar que un producto de venta se está acabando.' },
  cuenta: { titulo: 'Mi perfil', descripcion: 'Tus datos y tu foto.' },
};

export function ContenidoAjustes({ seccion }: { seccion: Seccion }) {
  return seccion === 'agenda' ? <Agenda /> : seccion === 'inventario' ? <StockMinimo /> : <Cuenta />;
}

function Agenda() {
  const { configuracion: c } = useSession();
  const [margen, setMargen] = useState(String(c.margenCancelacionHoras));
  const [apertura, setApertura] = useState(String(c.horaApertura));
  const [cierre, setCierre] = useState(String(c.horaCierre));
  const [msg, setMsg] = useState<{ tipo: 'exito' | 'error'; texto: string }>();

  useEffect(() => {
    refrescarConfiguracion()
      .then((x) => { setMargen(String(x.margenCancelacionHoras)); setApertura(String(x.horaApertura)); setCierre(String(x.horaCierre)); })
      .catch(() => setMsg({ tipo: 'error', texto: 'No se pudo leer la configuración del servidor. Se muestran los últimos valores.' }));
  }, []);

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

  useEffect(() => {
    refrescarConfiguracion().then((x) => setMinimo(String(x.stockMinimoVenta ?? 3))).catch(() => undefined);
  }, []);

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

/** Mi perfil, como en la web: foto, nombre, apellido, teléfono y correo (el correo no se cambia). La cuenta de la administradora no se puede eliminar desde la app. */
function Cuenta() {
  const { usuario: guardado } = useSession();
  const [usuario, setUsuario] = useState<UsuarioPublico | null>(guardado);
  const [nombre, setNombre] = useState(guardado?.nombre ?? '');
  const [apellido, setApellido] = useState(guardado?.apellido ?? '');
  const [telefono, setTelefono] = useState(formatearTelefono(guardado?.telefono ?? ''));
  const [errores, setErrores] = useState<Errores<'nombre' | 'apellido' | 'telefono'>>({});
  const [aviso, setAviso] = useState<{ tipo: 'exito' | 'error' | 'aviso'; texto: string }>();
  const [avisoFoto, setAvisoFoto] = useState<{ tipo: 'exito' | 'error'; texto: string }>();
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);

  // Se pide la cuenta al servidor al abrir, para no editar sobre datos viejos guardados en el teléfono.
  useEffect(() => {
    obtenerMiCuenta().then((u) => {
      if (!u) return;
      setUsuario(u); setNombre(u.nombre); setApellido(u.apellido); setTelefono(formatearTelefono(u.telefono ?? ''));
    }).catch(() => setAviso({ tipo: 'aviso', texto: 'No se pudo actualizar desde el servidor. Se muestran los datos guardados en el teléfono.' }));
  }, []);

  if (!usuario) return null;

  const guardar = async () => {
    const e: Errores<'nombre' | 'apellido' | 'telefono'> = { nombre: validarNombre(nombre, 'El nombre'), apellido: validarNombre(apellido, 'El apellido'), telefono: validarTelefono(telefono) };
    setErrores(e);
    if (hayErrores(e)) return;
    setGuardando(true); setAviso(undefined);
    try {
      const u = await actualizarPerfil({ nombre: nombre.trim(), apellido: apellido.trim(), telefono: soloDigitos(telefono) || undefined });
      setUsuario(u); setTelefono(formatearTelefono(telefono));
      setAviso({ tipo: 'exito', texto: 'Datos actualizados.' });
    } catch (err) {
      setAviso({ tipo: 'error', texto: err instanceof ApiError ? err.message : 'No se pudo guardar.' });
    } finally { setGuardando(false); }
  };

  const elegirFoto = async () => {
    setAvisoFoto(undefined);
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (r.canceled || !r.assets[0]) return;
    setSubiendo(true);
    try {
      const chica = await ImageManipulator.manipulateAsync(r.assets[0].uri, [{ resize: { width: 400 } }], { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG, base64: true });
      if (!chica.base64) throw new Error('sin datos');
      setUsuario(await guardarFotoPerfil(`data:image/jpeg;base64,${chica.base64}`));
      setAvisoFoto({ tipo: 'exito', texto: 'Foto actualizada.' });
    } catch (err) {
      setAvisoFoto({ tipo: 'error', texto: err instanceof ApiError ? err.message : 'No se pudo subir la foto. Prueba con otra.' });
    } finally { setSubiendo(false); }
  };
  const quitarFoto = async () => {
    setAvisoFoto(undefined); setSubiendo(true);
    try { setUsuario(await guardarFotoPerfil(null)); setAvisoFoto({ tipo: 'exito', texto: 'Foto eliminada.' }); }
    catch (err) { setAvisoFoto({ tipo: 'error', texto: err instanceof ApiError ? err.message : 'No se pudo quitar la foto.' }); }
    finally { setSubiendo(false); }
  };

  return (
    <View style={{ gap: 12 }}>
      <Card>
        <Text style={styles.titulo}>Información personal</Text>
        <View style={styles.foto}>
          <Avatar usuario={usuario} tam={72} />
          <View style={styles.botones}>
            <Button compacto variante="secundario" titulo={usuario.foto ? 'Cambiar foto' : 'Subir foto'} deshabilitado={subiendo} onPress={() => void elegirFoto()} />
            {usuario.foto ? <Button compacto variante="fantasma" titulo="Quitar foto" deshabilitado={subiendo} onPress={() => void quitarFoto()} /> : null}
          </View>
        </View>
        {avisoFoto ? <Notice tipo={avisoFoto.tipo}>{avisoFoto.texto}</Notice> : null}

        <Field etiqueta="Nombre" value={nombre} onChangeText={setNombre} error={errores.nombre} autoComplete="given-name" />
        <Field etiqueta="Apellido" value={apellido} onChangeText={setApellido} error={errores.apellido} autoComplete="family-name" />
        <Field etiqueta="Teléfono (opcional)" keyboardType="phone-pad" value={telefono} onChangeText={(v) => setTelefono(formatearTelefono(v))} error={errores.telefono} autoComplete="tel" placeholder="*** *** ****" />
        <Field etiqueta="Correo electrónico" value={usuario.correo} editable={false} />
        {aviso ? <Notice tipo={aviso.tipo}>{aviso.texto}</Notice> : null}
        <Button bloque compacto titulo="Guardar cambios" cargando={guardando} onPress={() => void guardar()} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  titulo: { fontSize: 16, fontWeight: 'bold', color: colors.texto, marginBottom: 12 },
  foto: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  botones: { flex: 1, flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
});
