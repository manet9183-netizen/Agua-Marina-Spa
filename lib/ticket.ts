import { Linking } from 'react-native';

import { dinero } from './format';
import type { Venta } from './types';

/**
 * Ticket de venta en texto plano: sirve igual para WhatsApp y para correo, y se puede volver a generar
 * de cualquier venta reciente. El spa no es facturador: es un comprobante de compra, no una factura.
 */
const NEGOCIO = 'Agua Marina · Clínica de Belleza & Spa';

export function armarTicket(v: Venta, cliente?: string): string {
  const fecha = new Date(v.fecha);
  const lineas = v.lineas.map((l) => `${l.cantidad} × ${l.nombre}\n    ${dinero(l.precioUnitario)} c/u = ${dinero(l.cantidad * l.precioUnitario)}`);
  return [
    NEGOCIO,
    'Comprobante de compra',
    '',
    `Folio: ${v.id.slice(-8).toUpperCase()}`,
    `Fecha: ${fecha.toLocaleDateString('es-MX', { dateStyle: 'long' })} ${fecha.toLocaleTimeString('es-MX', { timeStyle: 'short' })}`,
    cliente ? `Cliente: ${cliente}` : null,
    '',
    ...lineas,
    '',
    `TOTAL: ${dinero(v.total)}`,
    `Pago: ${v.metodoPago}`,
    '',
    '¡Gracias por tu visita!',
  ]
    .filter((x) => x !== null)
    .join('\n');
}

/** Deja solo dígitos; un número de 10 dígitos se toma como mexicano (+52). */
export function normalizarTelefono(t: string): string {
  const d = t.replace(/\D/g, '');
  return d.length === 10 ? `52${d}` : d;
}
export const telefonoValido = (t: string) => {
  const d = normalizarTelefono(t);
  return d.length >= 11 && d.length <= 15;
};
export const correoValido = (c: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.trim());

export function enviarPorWhatsApp(telefono: string, texto: string) {
  return Linking.openURL(`https://wa.me/${normalizarTelefono(telefono)}?text=${encodeURIComponent(texto)}`);
}

export function enviarPorCorreo(correo: string, texto: string) {
  return Linking.openURL(`mailto:${correo.trim()}?subject=${encodeURIComponent(`Tu ticket de ${NEGOCIO}`)}&body=${encodeURIComponent(texto)}`);
}
