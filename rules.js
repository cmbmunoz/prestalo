// =====================================================================
//  rules.js — Reglas de negocio puras (sin BD), para reutilizar y testear.
//  Son la especificación canónica de los controles; las consultas SQL de
//  app.js deben coincidir con estas funciones.
// =====================================================================

// Estados de equipo que significan "ya devuelto físicamente" → NO bloquean.
const ESTADOS_DEVUELTO_FISICO = ['disponible', 'en_revision', 'mantencion'];
// Estados de préstamo que representan equipo aún en poder del alumno.
const ESTADOS_PRESTAMO_PENDIENTE = ['abierto', 'atrasado'];

// ¿Este préstamo cuenta como "pendiente de devolución física" y por tanto
// bloquea un nuevo retiro del grupo? Preserva la regla de negocio: bloquea
// solo si el equipo NO volvió físicamente (evita falsos bloqueos por equipos
// en revisión / mantención / disponibles) y es de la MISMA sede.
// ¿El préstamo pertenece al MISMO pedido que se está entregando? Un pedido es
// una tarea (tarea_id) o un conjunto del mismo alumno en la misma ventana de
// fechas (kits / solicitudes especiales con varios artículos).
function esMismoPedido(loan, orden) {
  if (!orden || !loan) return false;
  // 1) Identificador explícito de pedido (lo más robusto).
  if (orden.pedido_id != null)
    return loan.pedido_id != null && Number(loan.pedido_id) === Number(orden.pedido_id);
  // 2) Respaldo por tarea (filas sin pedido_id).
  if (orden.tarea_id != null)
    return loan.tarea_id != null && Number(loan.tarea_id) === Number(orden.tarea_id);
  // 3) Respaldo por alumno + ventana de fechas.
  return loan.usuario_rut === orden.usuario_rut
    && String(loan.fecha_inicio) === String(orden.fecha_inicio)
    && String(loan.fecha_fin) === String(orden.fecha_fin);
}

function bloqueaPorDevolucion(loan, sede, orden) {
  if (!loan) return false;
  const estadoPendiente = ESTADOS_PRESTAMO_PENDIENTE.includes(loan.estado);
  const equipoAunFuera = !ESTADOS_DEVUELTO_FISICO.includes(loan.equipo_estado);
  const mismaSede = (sede == null) || (Number(loan.entidad_id) === Number(sede));
  // Los artículos del pedido en curso no se cuentan: solo bloquean pedidos ANTERIORES.
  const otroPedido = !esMismoPedido(loan, orden);
  return estadoPendiente && equipoAunFuera && mismaSede && otroPedido;
}

// Filtra una lista de préstamos del grupo dejando solo los que bloquean.
function pendientesQueBloquean(loans, sede) {
  return (loans || []).filter((l) => bloqueaPorDevolucion(l, sede));
}

// Período de revisión efectivo: un override solo puede ACORTAR respecto al
// valor configurado por el administrador para la sede.
function recortarRevision(solicitado, sedeDefault) {
  const def = Number.isFinite(Number(sedeDefault)) ? Number(sedeDefault) : 60;
  const s = Math.round(Number(solicitado));
  if (Number.isFinite(s) && s >= 1 && s < def) return s;
  return def;
}

// El Jefe de Pañol solo puede fijar un período <= al actual (acortar).
// El admin puede fijar cualquier valor válido.
function puedeFijarRevision(rol, nuevo, actual) {
  const n = Math.round(Number(nuevo));
  if (!Number.isFinite(n) || n < 1 || n > 1440) return false;
  if (rol === 'admin') return true;
  if (rol === 'jefe_panol') return n <= Number(actual);
  return false;
}

// ¿La hora (en minutos desde medianoche) cae dentro de alguna ventana de
// reserva configurada por el administrador (diurna o vespertina)?
function _toMin(hhmm, fallback) {
  if (typeof hhmm === 'string') {
    const m = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim());
    if (m) return Number(m[1]) * 60 + Number(m[2]);
  }
  return fallback;
}
function dentroDeVentana(minutosDelDia, cfg) {
  const c = cfg || {};
  const dI = _toMin(c.ventana_diurna_ini, 8 * 60), dF = _toMin(c.ventana_diurna_fin, 18 * 60 + 35);
  const vI = _toMin(c.ventana_vesp_ini, 18 * 60 + 40), vF = _toMin(c.ventana_vesp_fin, 22 * 60);
  const m = Number(minutosDelDia);
  return (m >= dI && m <= dF) || (m >= vI && m <= vF);
}

// Cantidad de unidades a reservar en un pedido: entero >= 1, acotado a la
// disponibilidad. Devuelve { qty } o { error } cuando no hay stock suficiente.
function validarCantidad(solicitado, disponible) {
  const rem = Math.floor(Number(disponible));
  if (!Number.isFinite(rem) || rem <= 0) return { error: 'sin_stock' };
  let q = Math.round(Number(solicitado));
  if (!Number.isFinite(q) || q < 1) q = 1;
  if (q > rem) return { error: 'excede_stock', disponibles: rem };
  return { qty: q };
}

module.exports = {
  ESTADOS_DEVUELTO_FISICO, ESTADOS_PRESTAMO_PENDIENTE,
  bloqueaPorDevolucion, pendientesQueBloquean, esMismoPedido,
  recortarRevision, puedeFijarRevision, dentroDeVentana,
  validarCantidad,
};
