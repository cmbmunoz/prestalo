-- =====================================================================
--  Pañol 2.0 — Migración 20 (datos demo, opcional)
--  Un Coordinador de Carrera y un Jefe de Carrera demo en la sede 1, ambos
--  asignados a la carrera 1. Clave de ejemplo = la del seed base ("prestalo").
--  Depende de 19_rol_carrera.sql (enum ya confirmado). Idempotente.
-- =====================================================================
SET search_path TO public;
BEGIN;

INSERT INTO usuario (rut, nombre, email, rol, estado, password_hash, entidad_id) VALUES
  ('21.000.000-1', 'Coordinadora de Carrera Demo', 'coordinacion@santotomas.cl', 'coordinador_carrera', 'activo',
   'scrypt$7e4adb9fd1b4df577c4022e045907895$528ab3430d095ea2b5652432d4d4286ec823741a38792b3f1ec45ad0dee81ab3', 1),
  ('21.000.000-2', 'Jefe de Carrera Demo', 'jefecarrera@santotomas.cl', 'jefe_carrera', 'activo',
   'scrypt$7e4adb9fd1b4df577c4022e045907895$528ab3430d095ea2b5652432d4d4286ec823741a38792b3f1ec45ad0dee81ab3', 1)
ON CONFLICT (rut) DO NOTHING;

INSERT INTO usuario_carrera (usuario_rut, carrera_id)
SELECT u.rut, 1 FROM usuario u
WHERE u.rut IN ('21.000.000-1', '21.000.000-2')
  AND EXISTS (SELECT 1 FROM carrera WHERE id = 1)
ON CONFLICT DO NOTHING;

COMMIT;
