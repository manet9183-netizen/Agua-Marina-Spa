/**
 * Cliente de la API del servidor (server/). Las pantallas NUNCA llaman a `fetch` ni tocan el store directamente:
 * solo usan las funciones de este archivo, que hablan con `http` (lib/http.ts).
 * Los códigos HTTP se conservan en `ApiError.status` (400 validación, 401 sin sesión, 403 sin permiso, 409 conflicto).
 * Las reglas de negocio (RNB-xx) las valida SIEMPRE el servidor; aquí no hay datos ni lógica de ejemplo.
 */
import { ApiError } from './errors';
import { http } from './http';
import { getEstado, guardarMantenerSesion, invalidar, setEstado } from './store';
import type {
  Apartado,
  Cita,
  Configuracion,
  DbState,
  HistorialMedico,
  MetodoPago,
  MovimientoInventario,
  Producto,
  Promocion,
  Rol,
  Servicio,
  Usuario,
  UsuarioPublico,
  Venta,
  VentaConCliente,
} from './types';

// ─────────────────────────── Infraestructura ───────────────────────────

export { ApiError };

const SESION_HORAS = 24;

/** Tras una mutación en el servidor, avisa a las pantallas para que vuelvan a pedir sus datos. */
const mutar = <T,>(p: Promise<T>) => p.then((r) => { invalidar(); return r; });

// JSON en vez de structuredClone: Hermes no lo garantiza y todo el estado es serializable (fechas en ISO).
const copiar = (): DbState => JSON.parse(JSON.stringify(getEstado())) as DbState;

function aPublico(u: Usuario): UsuarioPublico {
  const { passwordHash: _p, historialMedico, ...resto } = u;
  return { ...resto, tieneCuestionario: Boolean(historialMedico) };
}

// ─────────────── ALG-02: verificación de sesión y control por rol ───────────────

/** Usuario de la sesión (sincrónico, para que la UI decida qué mostrar). */
export function usuarioActual(s: DbState): UsuarioPublico | null {
  if (!s.sesion || new Date(s.sesion.expira) < new Date()) return null;
  const u = s.usuarios.find((x) => x.id === s.sesion!.idUsuario && x.activo);
  return u ? aPublico(u) : null;
}

/** Modo servidor: guarda el usuario devuelto por la API en el store para que la UI sepa quién es. */
async function sesionRemota(u: UsuarioPublico) {
  const config = await http<Configuracion>('/configuracion').catch(() => getEstado().configuracion);
  const s = copiar();
  s.configuracion = config;
  s.usuarios = [{ ...u, passwordHash: '', historialMedico: u.tieneCuestionario ? { alergias: '', lesionesODolores: '', padecimientosCronicos: '', fechaLlenado: '' } : undefined }];
  s.sesion = { idUsuario: u.id, expira: new Date(Date.now() + SESION_HORAS * 3_600_000).toISOString() };
  setEstado(s);
  return u;
}

// ─────────────────────────── ALG-01 / ALG-03: usuarios ───────────────────────────

export function iniciarSesion(correo: string, password: string, rol: Rol, recordar = false) {
  guardarMantenerSesion(recordar);
  return http<{ usuario: UsuarioPublico }>('/auth/login', { metodo: 'POST', cuerpo: { correo, password, rol, recordar } }).then((r) => sesionRemota(r.usuario));
}

/** Manda al correo el enlace para elegir una contraseña nueva (la respuesta no revela si la cuenta existe). */
export function solicitarRecuperacion(correo: string) {
  return http<void>('/auth/olvide', { metodo: 'POST', cuerpo: { correo } });
}

export function cerrarSesion() {
  void http('/auth/logout', { metodo: 'POST' }).catch(() => undefined);
  const s = copiar();
  s.sesion = null;
  setEstado(s);
}

export interface DatosRegistro {
  nombre: string;
  apellido: string;
  correo: string;
  telefono?: string;
  password: string;
  historial: Omit<HistorialMedico, 'fechaLlenado'>;
}

/**
 * ALG-03 · Registro de cuenta + expediente en UNA sola operación (CU-01).
 * Correo repetido → 409. El historial se "cifraría" con AES-256 en el servidor
 * real (RNF-03); aquí solo se guarda en el mock y NUNCA se devuelve por la API
 * pública salvo a la administradora (ver `obtenerExpediente`).
 */
export function registrarCuenta(datos: DatosRegistro) {
  return http<{ usuario: UsuarioPublico }>('/auth/register', { metodo: 'POST', cuerpo: datos }).then((r) => sesionRemota(r.usuario));
}

/** SAL-05 · Expediente médico: SOLO la administradora titular (RF-M01-03, RNB-05). */
export function obtenerExpediente(idUsuario: string) {
  return http<{ cliente: UsuarioPublico; historial: HistorialMedico | null }>(`/citas/expediente/${encodeURIComponent(idUsuario)}`);
}

// ─────────────────────────── Catálogo (M02) ───────────────────────────

export interface CatalogoPublico {
  servicios: Servicio[];
  productos: (Producto & { agotado: boolean })[];
}

/**
 * SAL-01 · Catálogo interactivo (RF-M02-01, RF-M02-03). Las bajas lógicas no se
 * muestran; un producto con stock 0 se MARCA como agotado (no se oculta).
 * Esta función es pública: el catálogo se puede ver sin iniciar sesión.
 */
export function obtenerCatalogo(incluirInactivos = false) {
  return http<CatalogoPublico>(incluirInactivos ? '/catalogo?todos=1' : '/catalogo');
}

export interface DatosServicio {
  tipo: 'servicio';
  id?: string;
  nombre: string;
  descripcion: string;
  categoria: string;
  precio: number;
  duracionMin: number;
  /** Hasta 6 fotos. Si se omite, las actuales se conservan. */
  imagenes?: string[];
}
export interface DatosProducto {
  tipo: 'producto';
  id?: string;
  nombre: string;
  descripcion: string;
  categoria: string;
  precio: number;
  stock: number; // solo se usa al crear (existencia inicial)
  /** Insumo de uso interno: se decide al crear. Su precio es 0 y su mínimo 1; el mínimo del resto sale de Ajustes. */
  operativo?: boolean;
  stockMinimo?: number;
  codigoBarras?: string;
  /** Una foto; `null` la quita. Si se omite, la actual se conserva. */
  imagen?: string | null;
}

/** ALG-04 · Alta y edición de servicio o producto (solo administradora, CU-09). */
export function guardarElementoCatalogo(datos: DatosServicio | DatosProducto) {
  return mutar(http<void>(datos.tipo === 'servicio' ? '/catalogo/servicios' : '/catalogo/productos', { metodo: 'POST', cuerpo: datos }));
}

/** Baja lógica / reactivación (RF-M02-02): nunca se borra un elemento con historial. */
export function cambiarActivo(tipo: 'servicio' | 'producto', id: string, activo: boolean) {
  return mutar(http<void>(`/catalogo/${tipo}/${encodeURIComponent(id)}/activo`, { metodo: 'PATCH', cuerpo: { activo } }));
}

// ─────────────────────────── Agenda (M03) ───────────────────────────

/** ALG-05 · Horarios disponibles para una fecha y servicios (SAL-02, RNF-01: <2 s). */
export function obtenerHorariosDisponibles(claveDiaStr: string, idsServicio: string[]) {
  return http<{ horarios: string[] }>(`/citas/horarios?dia=${encodeURIComponent(claveDiaStr)}&servicios=${encodeURIComponent(idsServicio.join(','))}`).then((r) => r.horarios);
}

/**
 * ALG-06 · Reserva con bloqueo de horario (CU-02/CU-04).
 * Reglas: sesión (401) · cuestionario completo (RNB-01 → 403) · horario aún libre
 * (RNB-02 → 409 con los 3 siguientes horarios libres, ALG-07).
 */
export function agendarCita(claveDiaStr: string, hora: string, idsServicio: string[]) {
  return http<{ cita: Cita }>('/citas', { metodo: 'POST', cuerpo: { dia: claveDiaStr, hora, servicios: idsServicio } }).then((r) => r.cita);
}

/** SAL-03 · Mis citas (solo las del usuario en sesión), de la más próxima a la más lejana. */
export function obtenerMisCitas() {
  return http<{ citas: Cita[] }>('/citas/mias').then((r) => r.citas);
}

/** ¿Aún se puede cancelar? Lo usan la UI (bloquea el botón) y la API (RNB-08). */
export function puedeCancelar(cita: Cita, config: Configuracion, ahora = new Date()): boolean {
  return (
    cita.estado === 'Confirmada' &&
    new Date(cita.inicio).getTime() - ahora.getTime() >= config.margenCancelacionHoras * 3_600_000
  );
}

/**
 * ALG-08 · Cancelación por la clienta (CU-08). Motivo obligatorio (alimenta el
 * reporte RF-M05-01); la cita NO se borra, cambia de estado (RNB-06). El servidor
 * vuelve a comprobar el margen aunque la UI ya lo haya bloqueado (RNB-08).
 */
export function cancelarCita(idCita: string, motivo: string) {
  return http<void>(`/citas/${encodeURIComponent(idCita)}/cancelar`, { metodo: 'POST', cuerpo: { motivo } });
}

export interface CitaAgenda extends Cita {
  cliente: UsuarioPublico;
}

/** SAL-04 · Agenda de la administradora para un día (CU-04). */
export function obtenerAgenda(claveDiaStr: string) {
  return http<{ citas: CitaAgenda[] }>(`/citas/agenda?dia=${encodeURIComponent(claveDiaStr)}`).then((r) => r.citas);
}

/**
 * ALG-09 · Cierre de cita: Finalizada o NoShow (ENT-09). Solo desde Confirmada;
 * "No se presentó" solo cuando ya pasó la hora de inicio.
 */
export function cerrarCita(idCita: string, resultado: 'Finalizada' | 'NoShow' | 'Cancelada') {
  return mutar(http<void>(`/citas/${encodeURIComponent(idCita)}/cerrar`, { metodo: 'POST', cuerpo: { resultado } }));
}

export interface DatosCitaAdmin {
  dia: string;
  hora: string;
  servicios: string[];
  /** Correo de una cuenta existente (opcional). Si se omite, se usa `nombre` (+ `telefono`). */
  correoCliente?: string;
  nombre?: string;
  telefono?: string;
}

/**
 * La administradora agenda una cita para una clienta (con o sin cuenta). Mismas reglas de
 * horario que ALG-06: no en el pasado y sin traslape (una sola cabina → 409 con alternativas).
 * No exige cuestionario: ese requisito aplica cuando la clienta reserva por sí misma.
 */
export function agendarCitaAdmin(d: DatosCitaAdmin) {
  return mutar(http<{ cita: Cita }>('/citas/admin', { metodo: 'POST', cuerpo: d }).then((r) => r.cita));
}

/** Cliente para el buscador de la venta y de la agenda: lo necesario para elegirlo y rellenar el ticket. */
export interface ClienteBusqueda { id: string; nombre: string; apellido: string; correo: string; telefono?: string; foto?: string }

/** Busca clientas por nombre, apellido o correo (mínimo 2 letras). Solo la administradora. */
export function buscarClientes(texto: string) {
  const q = texto.trim();
  if (q.length < 2) return Promise.resolve([] as ClienteBusqueda[]);
  return http<{ clientes: ClienteBusqueda[] }>(`/ventas/clientes?q=${encodeURIComponent(q)}`).then((r) => r.clientes);
}

// ─────────────────────────── Promociones ───────────────────────────

/** Promociones (solo administradora). */
export function obtenerPromociones() {
  return http<{ promociones: Promocion[] }>('/promociones').then((r) => r.promociones);
}

export interface DatosPromocion {
  id?: string;
  titulo: string;
  descripcion: string;
  precio: number;
  precioAntes?: number;
  idServicio?: string;
  idServicios?: string[];
  idProductos?: string[];
  vigenciaHasta?: string;
  imagenes?: string[];
}

/** Alta y edición de promoción. */
export function guardarPromocion(d: DatosPromocion) {
  return mutar(http<void>('/promociones', { metodo: 'POST', cuerpo: d }));
}

export function cambiarPromocionActiva(id: string, activa: boolean) {
  return mutar(http<void>(`/promociones/${encodeURIComponent(id)}/activa`, { metodo: 'PATCH', cuerpo: { activa } }));
}

/** Borra una promoción (no tiene historial que conservar, a diferencia de servicios y productos). */
export function borrarPromocion(id: string) {
  return mutar(http<void>(`/promociones/${encodeURIComponent(id)}`, { metodo: 'DELETE' }));
}

// ─────────────────────────── Ventas e inventario (M04) ───────────────────────────

export interface EntradaLineaVenta {
  tipo: 'producto' | 'servicio';
  idItem: string;
  cantidad: number;
}
export interface DatosVenta {
  lineas: EntradaLineaVenta[];
  metodoPago: MetodoPago;
  correoCliente?: string;
  nombreCliente?: string;
}

/**
 * ALG-10 · Registro de venta con descuento de inventario (CU-05).
 * ATÓMICO: si UNA línea no tiene existencias se rechaza TODA la venta (409) y no
 * se guarda nada (RNB-03, RNB-07, RF-M04-04). El total lo calcula la API con los
 * precios vigentes; el que ve la persona en pantalla es solo informativo.
 * Devuelve las alertas de stock mínimo generadas (ALG-13).
 */
export function registrarVenta(datos: DatosVenta) {
  return mutar(http<{ venta: Venta; alertas: Producto[] }>('/ventas', { metodo: 'POST', cuerpo: datos }));
}

/** Ventas de los últimos `dias` días (para generar o reenviar tickets), la más reciente primero. */
export function obtenerVentasRecientes(dias = 30) {
  return http<{ ventas: VentaConCliente[] }>(`/ventas?dias=${dias}`).then((r) => r.ventas);
}

/** SAL-07 · Inventario con alertas (productos en o bajo su mínimo, RNB-04). */
export function obtenerInventario() {
  return http<{ productos: (Producto & { enAlerta: boolean })[]; movimientos: MovimientoInventario[] }>('/inventario');
}

/**
 * ALG-11 · Movimiento de inventario (ENT-08). Ningún movimiento puede dejar el
 * stock en negativo. "ajuste" fija la existencia a la cantidad indicada (conteo físico).
 */
export function registrarMovimiento(
  idProducto: string,
  tipo: MovimientoInventario['tipo'],
  cantidad: number,
  motivo: string,
) {
  return mutar(http<{ producto: Producto; enAlerta: boolean }>('/inventario/movimientos', { metodo: 'POST', cuerpo: { idProducto, tipo, cantidad, motivo } }));
}

export function actualizarConfiguracion(cfg: Partial<Configuracion>) {
  return http<void>('/configuracion', { metodo: 'PUT', cuerpo: cfg }).then(() => { const s = copiar(); s.configuracion = { ...s.configuracion, ...cfg }; setEstado(s); });
}

// ─────────────────────────── Contacto (público) ───────────────────────────

/**
 * Formulario de contacto de la home. Defensas: campo trampa (honeypot) que solo
 * llenan los bots → se responde "ok" sin guardar; validación de longitud/formato;
 * límite de 3 envíos por minuto por navegador (el servidor real aplica rate limit por IP).
 */
export function enviarContacto(datos: { nombre: string; correo: string; mensaje: string; trampa?: string }) {
  return http<void>('/contacto', { metodo: 'POST', cuerpo: datos });
}

// ─────────────────────────── Dashboard (M05 ampliado) ───────────────────────────

export type Comparacion = 'anterior' | 'anio' | 'ninguna';

export interface MetricasPeriodo {
  ingresos: number;
  ingresosServicios: number;
  ingresosProductos: number;
  citas: number;
  finalizadas: number;
  canceladas: number;
  noShow: number;
  tasaCancelacion: number;
  ticketPromedio: number;
  clientesUnicos: number;
}

export interface PuntoSerie { etiqueta: string; actual: number; comparado: number }

export interface Dashboard {
  rango: { desde: string; hasta: string; comparadoDesde?: string; comparadoHasta?: string };
  actual: MetricasPeriodo;
  comparado: MetricasPeriodo | null;
  /** Ingresos por cubeta (día/semana/mes según la longitud del periodo), actual vs comparado. */
  serie: PuntoSerie[];
  granularidad: 'día' | 'semana' | 'mes';
  /** Últimos 12 meses terminando en `hasta` (siempre mensual), para ver tendencia. */
  ultimos12: { mes: string; servicios: number; productos: number }[];
  porCategoria: { categoria: string; ingresos: number }[];
  topServicios: { nombre: string; cantidad: number; ingresos: number }[];
  topProductos: { nombre: string; cantidad: number; ingresos: number }[];
  citasPorDiaSemana: { dia: string; actual: number; comparado: number }[];
  motivosCancelacion: { motivo: string; cantidad: number }[];
}

/**
 * Dashboard de negocio (CU-07 ampliado): KPIs del periodo, comparación contra el
 * periodo anterior o contra el mismo periodo del año pasado, serie de ingresos,
 * tendencia de 12 meses, mezcla por categoría, más vendidos, demanda por día y
 * motivos de cancelación. Solo lectura; solo administradora.
 */
export function generarDashboard(desdeClave: string, hastaClave: string, comparar: Comparacion) {
  return http<Dashboard>(`/reportes/dashboard?desde=${encodeURIComponent(desdeClave)}&hasta=${encodeURIComponent(hastaClave)}&comparar=${comparar}`);
}

// ─────────────────────────── Eliminar del catálogo, campanita y reseñas (portado de la web) ───────────────────────────

/** Borrado definitivo: desaparece de todo el sistema; las citas y ventas ya hechas conservan su registro. */
export function eliminarElemento(tipo: 'servicio' | 'producto', id: string) {
  return mutar(http<void>(`/catalogo/${tipo}/${encodeURIComponent(id)}`, { metodo: 'DELETE' }));
}

export interface Aviso { id: string; tipo: 'contacto' | 'cita' | 'cancelacion' | 'resena' | 'apartado'; titulo: string; detalle: string; enlace?: string; fecha: string; leida: boolean }

/** Avisos para la campanita (mensajes de contacto, citas nuevas o canceladas y reseñas). Solo con servidor. */
export async function obtenerAvisos(): Promise<{ avisos: Aviso[]; noLeidas: number }> {
  return http('/notificaciones');
}

/** Marca un aviso (o todos, sin `id`) como leído. */
export async function marcarAvisosLeidos(id?: string) {
  await http<void>('/notificaciones/leer', { metodo: 'POST', cuerpo: id ? { id } : {} });
}

export interface ResenaAdmin { id: string; idCita: string; cliente: string; correo?: string; calificacion: number; comentario?: string; fecha: string; fechaCita?: string; servicios: string[]; destacada: boolean; mostrarFoto: boolean }

/** Todas las reseñas (administradora) con promedio. */
export function obtenerResenasAdmin() {
  return http<{ resenas: ResenaAdmin[]; total: number; promedio: number | null }>('/resenas');
}

/** Corazón: marca o quita la reseña como destacada (se muestra en la página de inicio de la web). */
/** Con `refrescar: false` no avisa a las demás pantallas (el corazón del aviso cambia al instante, sin recargar nada). */
export function destacarResena(id: string, destacada: boolean, refrescar = true) {
  const p = http<void>(`/resenas/${encodeURIComponent(id)}/destacada`, { metodo: 'PATCH', cuerpo: { destacada } });
  return refrescar ? mutar(p) : p;
}

/** Borra un aviso de MI campanita. */
export async function borrarAviso(id: string) {
  await http<void>(`/notificaciones/${encodeURIComponent(id)}`, { metodo: 'DELETE' });
}

/** Limpia todos los avisos de MI campanita. */
export async function borrarAvisos() {
  await http<void>('/notificaciones', { metodo: 'DELETE' });
}

/** Mi cuenta tal como la tiene el servidor (datos frescos, no los guardados en el teléfono). */
export async function obtenerMiCuenta(): Promise<UsuarioPublico | null> {
  return (await http<{ usuario: UsuarioPublico }>('/auth/me')).usuario;
}

/** Vuelve a pedir mi usuario al servidor y lo deja en el store (así cambian al instante el nombre y la foto en toda la app). */
async function refrescarUsuarioRemoto() {
  const u = (await http<{ usuario: UsuarioPublico }>('/auth/me')).usuario;
  const s = copiar();
  s.usuarios = [{ ...u, passwordHash: '', historialMedico: undefined }];
  setEstado(s);
  return u;
}

export interface DatosPerfil { nombre: string; apellido: string; telefono?: string }

/** Mi perfil: nombre, apellido y teléfono (el correo no se cambia). */
export function actualizarPerfil(d: DatosPerfil) {
  return http('/auth/perfil', { metodo: 'PUT', cuerpo: d }).then(refrescarUsuarioRemoto);
}

/** Foto de perfil ya reducida (data URI) o `null` para quitarla. */
export function guardarFotoPerfil(foto: string | null) {
  return http('/auth/foto', { metodo: 'PUT', cuerpo: { foto } }).then(refrescarUsuarioRemoto);
}

/** Configuración vigente en el servidor (se guarda también en el store para el resto de la app). */
export async function refrescarConfiguracion(): Promise<Configuracion> {
  const config = await http<Configuracion>('/configuracion');
  const s = copiar();
  s.configuracion = config;
  setEstado(s);
  return config;
}

// ─────────────────────────── Apartados (click & collect) ───────────────────────────

/** Pendientes primero y el historial reciente. */
export function obtenerApartadosAdmin() {
  return http<{ apartados: Apartado[] }>('/apartados').then((r) => r.apartados);
}

/** La clienta ya recogió y pagó en la clínica: se registra la venta y se descuenta el inventario. */
export function entregarApartado(id: string, metodoPago: MetodoPago) {
  return mutar(http<{ apartado: Apartado; alertas: Producto[] }>(`/apartados/${encodeURIComponent(id)}/entregar`, { metodo: 'POST', cuerpo: { metodoPago } }));
}

/** Cancela un apartado pendiente; las piezas quedan libres y se le avisa al cliente. */
export function cancelarApartado(id: string, motivo?: string) {
  return mutar(http<void>(`/apartados/${encodeURIComponent(id)}/cancelar`, { metodo: 'POST', cuerpo: motivo ? { motivo } : {} }));
}
