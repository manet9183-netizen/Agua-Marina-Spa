import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Notice } from '@/components/ui/Feedback';
import { colors, radius } from '@/constants/theme';
import { armarTicket, correoValido, enviarPorCorreo, enviarPorWhatsApp, telefonoValido } from '@/lib/ticket';
import type { Venta } from '@/lib/types';

interface Props {
  venta: Venta | null;
  /** Nombre del cliente para imprimirlo en el ticket. */
  cliente?: string;
  correoInicial?: string;
  telefonoInicial?: string;
  onCerrar: () => void;
}

/**
 * Ticket de una venta: vista previa y envío por WhatsApp o correo. "No enviar" lo cierra sin mandar nada;
 * el ticket se puede volver a generar después desde las ventas de los últimos 30 días.
 */
export function TicketModal({ venta, cliente, correoInicial = '', telefonoInicial = '', onCerrar }: Props) {
  const [telefono, setTelefono] = useState(telefonoInicial);
  const [correo, setCorreo] = useState(correoInicial);
  const [error, setError] = useState<string>();
  if (!venta) return null;
  const texto = armarTicket(venta, cliente);

  const whatsapp = async () => {
    if (!telefonoValido(telefono)) return setError('Escribe el WhatsApp a 10 dígitos.');
    setError(undefined);
    await enviarPorWhatsApp(telefono, texto).catch(() => setError('No se pudo abrir WhatsApp en este teléfono.'));
  };
  const email = async () => {
    if (!correoValido(correo)) return setError('Escribe un correo válido.');
    setError(undefined);
    await enviarPorCorreo(correo, texto).catch(() => setError('No hay una app de correo configurada en este teléfono.'));
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCerrar}>
      <KeyboardAvoidingView style={styles.fondo} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable accessibilityLabel="Cerrar" style={StyleSheet.absoluteFill} onPress={onCerrar} />
        <View style={styles.caja}>
          <View style={styles.cabecera}>
            <Text style={styles.titulo}>Ticket de la venta</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" hitSlop={10} onPress={onCerrar} style={styles.x}>
              <Text style={styles.xTexto}>✕</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
            <View style={styles.papel}>
              <Text style={styles.ticket}>{texto}</Text>
            </View>
            {error ? <Notice tipo="error">{error}</Notice> : null}
            <Field etiqueta="WhatsApp del cliente (10 dígitos)" keyboardType="phone-pad" value={telefono} onChangeText={setTelefono} maxLength={15} />
            <Button bloque titulo="Enviar por WhatsApp" icono={(c) => <Icono ios="message.fill" material="chat" color={c} size={20} />} onPress={whatsapp} />
            <View style={{ height: 16 }} />
            <Field etiqueta="Correo del cliente" keyboardType="email-address" autoCapitalize="none" value={correo} onChangeText={setCorreo} />
            <Button bloque variante="secundario" titulo="Enviar por correo" icono={(c) => <Icono ios="envelope.fill" material="mail" color={c} size={20} />} onPress={email} />
            <View style={{ height: 16 }} />
            <Button bloque variante="fantasma" titulo="No enviar ticket" onPress={onCerrar} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(8,6,14,0.6)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  caja: { width: '100%', maxWidth: 440, maxHeight: '90%', backgroundColor: colors.fondoClaro, borderRadius: radius.tarjeta, overflow: 'hidden' },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 8 },
  titulo: { fontSize: 20, fontWeight: 'bold', color: colors.texto, flex: 1 },
  x: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  xTexto: { fontSize: 18, color: colors.textoSecundario },
  contenido: { paddingHorizontal: 20, paddingBottom: 24, paddingTop: 8 },
  papel: { backgroundColor: colors.superficie, borderRadius: radius.tarjeta, padding: 18, marginBottom: 20, borderWidth: 1, borderColor: colors.borde },
  ticket: { fontFamily: 'monospace', fontSize: 13, color: colors.texto, lineHeight: 20 },
});
