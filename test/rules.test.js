// Pruebas unitarias de las reglas de negocio (node:test, sin BD).
const { test } = require('node:test');
const assert = require('node:assert');
const r = require('../rules');

test('bloqueo: préstamo vigente en uso bloquea', () => {
  assert.equal(r.bloqueaPorDevolucion({ estado: 'abierto', equipo_estado: 'prestado', entidad_id: 1 }, 1), true);
});

test('bloqueo: préstamo vencido (atrasado) bloquea', () => {
  assert.equal(r.bloqueaPorDevolucion({ estado: 'atrasado', equipo_estado: 'prestado', entidad_id: 1 }, 1), true);
});

test('bloqueo: devolución total (devuelto) NO bloquea', () => {
  assert.equal(r.bloqueaPorDevolucion({ estado: 'devuelto', equipo_estado: 'en_revision', entidad_id: 1 }, 1), false);
});

test('bloqueo: equipo en revisión NO genera falso bloqueo (aun con préstamo abierto por inconsistencia)', () => {
  assert.equal(r.bloqueaPorDevolucion({ estado: 'abierto', equipo_estado: 'en_revision', entidad_id: 1 }, 1), false);
});

test('bloqueo: equipo en mantención NO bloquea', () => {
  assert.equal(r.bloqueaPorDevolucion({ estado: 'abierto', equipo_estado: 'mantencion', entidad_id: 1 }, 1), false);
});

test('bloqueo: equipo ya disponible NO bloquea', () => {
  assert.equal(r.bloqueaPorDevolucion({ estado: 'abierto', equipo_estado: 'disponible', entidad_id: 1 }, 1), false);
});

test('bloqueo: otra sede NO bloquea (segregación multisede)', () => {
  assert.equal(r.bloqueaPorDevolucion({ estado: 'abierto', equipo_estado: 'prestado', entidad_id: 2 }, 1), false);
});

test('bloqueo: artículos del MISMO pedido (misma tarea) no se bloquean entre sí', () => {
  const art1 = { estado: 'abierto', equipo_estado: 'prestado', entidad_id: 1, tarea_id: 7 };
  // Entregando otro artículo de la MISMA tarea 7 → no bloquea
  assert.equal(r.bloqueaPorDevolucion(art1, 1, { tarea_id: 7 }), false);
  // Pero un préstamo de OTRA tarea sí bloquea
  assert.equal(r.bloqueaPorDevolucion(art1, 1, { tarea_id: 9 }), true);
});

test('bloqueo: pedido_id explícito agrupa el pedido (robusto ante reprogramación)', () => {
  const loan = { estado: 'abierto', equipo_estado: 'prestado', entidad_id: 1, pedido_id: 50, tarea_id: null, fecha_inicio: 'X', fecha_fin: 'Y' };
  assert.equal(r.bloqueaPorDevolucion(loan, 1, { pedido_id: 50 }), false);   // mismo pedido
  assert.equal(r.bloqueaPorDevolucion(loan, 1, { pedido_id: 99 }), true);    // otro pedido
});

test('bloqueo: mismo pedido sin tarea (mismo alumno + ventana) no se bloquea', () => {
  const loan = { estado: 'abierto', equipo_estado: 'prestado', entidad_id: 1, tarea_id: null, usuario_rut: '11-1', fecha_inicio: '2026-12-10T09:00:00Z', fecha_fin: '2026-12-10T18:00:00Z' };
  const orden = { tarea_id: null, usuario_rut: '11-1', fecha_inicio: '2026-12-10T09:00:00Z', fecha_fin: '2026-12-10T18:00:00Z' };
  assert.equal(r.bloqueaPorDevolucion(loan, 1, orden), false);               // mismo pedido
  assert.equal(r.bloqueaPorDevolucion(loan, 1, { tarea_id: null, usuario_rut: '11-1', fecha_inicio: '2026-12-01T09:00:00Z', fecha_fin: '2026-12-01T18:00:00Z' }), true); // otra ventana → bloquea
});

test('bloqueo: devolución parcial deja solo los realmente pendientes', () => {
  const loans = [
    { estado: 'abierto', equipo_estado: 'prestado', entidad_id: 1 },     // pendiente real
    { estado: 'devuelto', equipo_estado: 'en_revision', entidad_id: 1 }, // ya devuelto
    { estado: 'abierto', equipo_estado: 'en_revision', entidad_id: 1 },  // devuelto físico
  ];
  assert.equal(r.pendientesQueBloquean(loans, 1).length, 1);
});

test('revisión: override solo puede acortar', () => {
  assert.equal(r.recortarRevision(30, 60), 30);   // acorta
  assert.equal(r.recortarRevision(90, 60), 60);   // no alarga
  assert.equal(r.recortarRevision(60, 60), 60);   // igual → default
  assert.equal(r.recortarRevision(0, 60), 60);    // inválido → default
  assert.equal(r.recortarRevision(undefined, 45), 45);
});

test('revisión: jefe solo acorta; admin fija libre', () => {
  assert.equal(r.puedeFijarRevision('jefe_panol', 30, 60), true);
  assert.equal(r.puedeFijarRevision('jefe_panol', 90, 60), false);
  assert.equal(r.puedeFijarRevision('admin', 90, 60), true);
  assert.equal(r.puedeFijarRevision('admin', 0, 60), false);
  assert.equal(r.puedeFijarRevision('panolero', 10, 60), false);
});

test('cantidad de pedido: entero >= 1 acotado a disponibilidad', () => {
  assert.deepEqual(r.validarCantidad(3, 5), { qty: 3 });
  assert.deepEqual(r.validarCantidad(undefined, 5), { qty: 1 });
  assert.equal(r.validarCantidad(9, 5).error, 'excede_stock');
  assert.equal(r.validarCantidad(1, 0).error, 'sin_stock');
});

test('ventana de reserva: horas dentro/fuera de las jornadas configuradas', () => {
  assert.equal(r.dentroDeVentana(9 * 60, {}), true);           // 09:00 diurna
  assert.equal(r.dentroDeVentana(18 * 60 + 36, {}), false);    // 18:36 entre jornadas
  assert.equal(r.dentroDeVentana(19 * 60, {}), true);          // 19:00 vespertina
  assert.equal(r.dentroDeVentana(23 * 60, {}), false);         // 23:00 fuera
});
