-- migrate:up

-- migrations/NNN_{entity}.sql — {Descripción}
-- Plantilla según db-guide 2026-11 (secciones 2, 3, 5, 6, 7). Reemplazar {entity}, {Entidad} y los campos.

CREATE TABLE app.{entity} (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       VARCHAR(255) NOT NULL,              -- identificador natural (normalizado UPPER(TRIM()))
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NULL,                   -- NULL = nunca modificado
  deleted_at TIMESTAMPTZ NULL                    -- NULL = activo (soft delete)
);

CREATE UNIQUE INDEX {entity}_name_idx ON app.{entity} (name);

-- Lista de registros activos. Retorna [] si no hay.
CREATE OR REPLACE FUNCTION app.{entity}_get_all()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', t.id, 'name', t.name,
        'createdAt', t.created_at, 'updatedAt', t.updated_at
      )
      ORDER BY t.name
    ),
    '[]'::jsonb
  )
  FROM app.{entity} t
  WHERE t.deleted_at IS NULL;
$function$;

-- Un registro por id. No existe / eliminado → AP404.
CREATE OR REPLACE FUNCTION app.{entity}_get_by_id(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
DECLARE v_result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'id', t.id, 'name', t.name,
    'createdAt', t.created_at, 'updatedAt', t.updated_at
  )
  INTO v_result
  FROM app.{entity} t
  WHERE t.id = p_id AND t.deleted_at IS NULL;

  IF v_result IS NULL THEN
    RAISE EXCEPTION '{Entidad} no encontrada'
      USING ERRCODE = 'AP404',
            DETAIL  = format('{entity} id=%s', p_id);
  END IF;

  RETURN v_result;
END;
$function$;

-- p_id NULL = crear; p_id presente = actualizar.
-- Crear con nombre de un registro eliminado → lo reactiva. Nombre de uno activo → AP409.
-- Actualizar id inexistente → AP404. Renombrar a un nombre ya usado → 23505 nativo.
CREATE OR REPLACE FUNCTION app.{entity}_upsert(p_id uuid, p_name varchar)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
DECLARE
  v_id   uuid;
  v_name varchar := UPPER(TRIM(p_name));
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO app.{entity} AS t (id, name, created_at)
    VALUES (gen_random_uuid(), v_name, now())
    ON CONFLICT (name) DO UPDATE
      SET deleted_at = NULL, updated_at = now()
      WHERE t.deleted_at IS NOT NULL
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Ya existe un registro con ese nombre'
        USING ERRCODE = 'AP409',
              DETAIL  = format('name=%s', v_name);
    END IF;
  ELSE
    UPDATE app.{entity}
    SET name = v_name, updated_at = now()
    WHERE id = p_id AND deleted_at IS NULL
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION '{Entidad} no encontrada'
        USING ERRCODE = 'AP404',
              DETAIL  = format('{entity} id=%s', p_id);
    END IF;
  END IF;

  RETURN app.{entity}_get_by_id(v_id);
END;
$function$;

-- Soft delete. Retorna la lista actualizada. No existe / ya eliminado → AP404.
CREATE OR REPLACE FUNCTION app.{entity}_delete_by_id(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = app, pg_temp
AS $function$
BEGIN
  UPDATE app.{entity}
  SET deleted_at = now()
  WHERE id = p_id AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION '{Entidad} no encontrada'
      USING ERRCODE = 'AP404',
            DETAIL  = format('{entity} id=%s', p_id);
  END IF;

  RETURN app.{entity}_get_all();
END;
$function$;

-- migrate:down

DROP FUNCTION IF EXISTS app.{entity}_delete_by_id, app.{entity}_upsert, app.{entity}_get_by_id, app.{entity}_get_all;
DROP TABLE IF EXISTS app.{entity};
