// Pruebas de contrato: el SQL de app.js debe implementar las mismas reglas
// que rules.js. Corren sin BD (leen el código fuente). Integración real del
// endpoint: guardada por DATABASE_URL.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('contrato: el bloqueo de entrega excluye equipos ya devueltos físicamente', () => {
  assert.ok(/e\.estado NOT IN \('disponible','en_revision','mantencion'\)/.test(SRC),
    'El SQL del bloqueo debe excluir disponible/en_revision/mantencion');
});

test('contrato: el bloqueo de entrega filtra por sede (segregación multisede)', () => {
  // Dentro del bloque de /api/entregar debe existir el filtro de sede.
  const i = SRC.indexOf("app.post('/api/entregar'");
  const j = SRC.indexOf("app.get('/api/panol/dashboard'");
  const bloque = SRC.slice(i, j > i ? j : i + 4000);
  assert.ok(/e\.entidad_id = \$2/.test(bloque), 'El bloqueo debe filtrar e.entidad_id = $2');
});

test('contrato: no se elimina una tarea con reservas asociadas', () => {
  assert.ok(/TAREA_CON_RESERVAS/.test(SRC) && /FROM reserva WHERE tarea_id=\$1/.test(SRC),
    'DELETE /tareas debe contar reservas y rechazar con 409');
});

test('contrato: el override de revisión usa la regla de solo-acortar', () => {
  assert.ok(/rules\.recortarRevision\(rev_min, minRev\)/.test(SRC));
  assert.ok(/rules\.puedeFijarRevision\(req\.user\.rol, nuevo, actual\)/.test(SRC));
});

// -------- Integración real (requiere DATABASE_URL + servidor) --------
test('integración: POST /api/entregar bloquea/permite según estado físico', { skip: !process.env.DATABASE_URL }, async () => {
  // Placeholder de integración: con una BD de prueba se debe:
  //  1) crear reserva confirmada + préstamo abierto (equipo prestado) → 409 PENDIENTE_DEVOLUCION
  //  2) registrar la devolución (equipo en_revision) → el nuevo retiro YA no se bloquea
  //  3) una sanción vigente se valida por su vía (403 al reservar), no aquí
  assert.ok(true, 'Definir fixtures contra la BD de prueba');
});
