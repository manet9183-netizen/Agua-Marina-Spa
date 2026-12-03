import type { DbState } from './types';

/** Versión del formato guardado en el teléfono: si cambia, se descarta lo guardado. */
export const VERSION_DB = 4;

/**
 * Estado inicial: vacío. Todo (citas, catálogo, ventas…) se pide a la API; en el teléfono solo se guarda
 * quién tiene la sesión abierta y la configuración vigente, hasta que llega la del servidor.
 */
export function crearVacio(): DbState {
  return {
    version: VERSION_DB,
    usuarios: [],
    servicios: [],
    productos: [],
    citas: [],
    ventas: [],
    movimientos: [],
    contactos: [],
    promociones: [],
    configuracion: { horaApertura: 10, horaCierre: 19, pasoMin: 30, margenCancelacionHoras: 24, diasVentana: 60, stockMinimoVenta: 3 },
    sesion: null,
    hidratado: false,
    revision: 0,
  };
}
