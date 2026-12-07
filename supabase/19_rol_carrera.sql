-- =====================================================================
--  Pañol 2.0 — Migración 19
--  Perfiles de Coordinación de Carrera (CC) y Jefatura de Carrera (JC).
--  - Dos valores nuevos en el enum rol_usuario.
--  - Tabla usuario_carrera: carreras asignadas a cada CC/JC (N:N).
--  El servidor también la aplica sola al arrancar (migrate.js); este archivo
--  sirve para correrla a mano en Supabase → SQL Editor. Idempotente.
--  IMPORTANTE: los ADD VALUE van SOLOS (sin usar el valor en la misma
--  transacción). Los usuarios demo están en 20_seed_rol_carrera.sql.
-- =====================================================================
SET search_path TO public;

ALTER TYPE rol_usuario ADD VALUE IF NOT EXISTS 'coordinador_carrera';
ALTER TYPE rol_usuario ADD VALUE IF NOT EXISTS 'jefe_carrera';

CREATE TABLE IF NOT EXISTS usuario_carrera (
    usuario_rut VARCHAR(12) NOT NULL REFERENCES usuario(rut) ON DELETE CASCADE,
    carrera_id  INTEGER     NOT NULL REFERENCES carrera(id)  ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (usuario_rut, carrera_id)
);
CREATE INDEX IF NOT EXISTS ix_usuario_carrera_carrera ON usuario_carrera(carrera_id);
