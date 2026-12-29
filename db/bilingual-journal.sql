-- PostgreSQL 17. Apply inside the reviewed migration transaction, never at startup.
-- Preserve the existing Korean fields and all existing IDs and visibility flags.
CREATE TABLE public.site_content (
  key text PRIMARY KEY, ko text NOT NULL CHECK (btrim(ko) <> ''),
  en text NOT NULL CHECK (btrim(en) <> ''), group_name text NOT NULL DEFAULT 'site',
  display_order integer NOT NULL DEFAULT 0, is_public boolean NOT NULL DEFAULT true
);
CREATE TABLE public.dev_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 96),
  project_id uuid REFERENCES public.projects(id) ON DELETE RESTRICT,
  entry_date date NOT NULL DEFAULT CURRENT_DATE,
  title text NOT NULL CHECK (btrim(title) <> '' AND length(title) <= 180),
  title_en text CHECK (length(title_en) <= 180),
  body text NOT NULL CHECK (btrim(body) <> '' AND length(body) <= 50000),
  body_en text CHECK (length(body_en) <= 50000),
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT is_public OR (btrim(coalesce(title_en,'')) <> '' AND btrim(coalesce(body_en,'')) <> ''))
);
CREATE INDEX dev_logs_visible_date ON public.dev_logs(entry_date DESC, created_at DESC) WHERE is_public;
CREATE INDEX dev_logs_project ON public.dev_logs(project_id);
CREATE FUNCTION public.touch_dev_log() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END $$;
CREATE TRIGGER dev_logs_touch BEFORE UPDATE ON public.dev_logs FOR EACH ROW EXECUTE FUNCTION public.touch_dev_log();

-- Keep media metadata (including both captions) in the DB. Blobs remain on the media volume.
-- Only the web role needs the private manifest. No direct bot read grant here.
CREATE TABLE public.portfolio_media_catalog (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  manifest jsonb NOT NULL CHECK (manifest->>'format'='1' AND jsonb_typeof(manifest->'groups')='array')
);

-- This registry is also the allowlist for the missing-translation report.
CREATE VIEW public.portfolio_language_fields AS
  SELECT entity, unnest(string_to_array(columns, ' ')) AS ko_field
  FROM (VALUES
    ('profiles', 'headline intro_title bio school_name department academic_plan'),
    ('projects', 'name summary description content_markdown period_label role team_label organization key_contributions tech_stack_summary result_summary lessons_learned'),
    ('technologies', 'name description'),
    ('project_technologies', 'usage_note'),
    ('project_metrics', 'metric_name display_value unit note'),
    ('experiences', 'name subcategory organization role description content_markdown outcome location period_label'),
    ('recognitions', 'title award_name rank_or_result issuer academic_term description'),
    ('participations', 'title organizer instructor location role description outcome'),
    ('leadership', 'activity_name organization role responsibilities'),
    ('employment', 'company_name employment_type position responsibilities tech_summary description'),
    ('education', 'school_name department program_type description'),
    ('certifications', 'name issuer score note'),
    ('goals', 'title description target_period'),
    ('tags', 'name'),
    ('project_aliases', 'alias note'),
    ('media_assets', 'caption'),
    ('technology_evidence', 'evidence_note'),
    ('dev_logs', 'title body')
  ) AS source(entity,columns);

-- In addition to the app's editor, protect paired writes from the existing SQL bot.
CREATE FUNCTION public.validate_bot_language_pair() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  field text;
  doc jsonb := to_jsonb(NEW);
  prev jsonb := CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) ELSE '{}'::jsonb END;
BEGIN
  IF CURRENT_USER <> 'portfolio_bot_ro' THEN RETURN NEW; END IF;
  FOREACH field IN ARRAY TG_ARGV LOOP
    IF (doc->>field IS DISTINCT FROM prev->>field OR doc->>(field||'_en') IS DISTINCT FROM prev->>(field||'_en'))
       AND ((NULLIF(btrim(doc->>field),'') IS NULL) <> (NULLIF(btrim(doc->>(field||'_en')),'') IS NULL)) THEN
      RAISE EXCEPTION 'Supply both languages for %.%', TG_TABLE_NAME, field USING ERRCODE='23514';
    END IF;
  END LOOP;
  RETURN NEW;
END $$;

DO $$
DECLARE
  spec record;
  report text := '';
  field text;
BEGIN
  FOR spec IN SELECT f.entity, array_agg(f.ko_field ORDER BY f.ko_field) AS fields
              FROM public.portfolio_language_fields f JOIN information_schema.columns c
                ON c.table_schema='public' AND c.table_name=f.entity AND c.column_name=f.ko_field
              GROUP BY f.entity ORDER BY f.entity LOOP
    FOREACH field IN ARRAY spec.fields LOOP
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS %I text', spec.entity, field || '_en');
    END LOOP;
    IF spec.entity <> 'dev_logs' THEN
      EXECUTE format('CREATE TRIGGER require_bot_pair BEFORE INSERT OR UPDATE ON public.%I
        FOR EACH ROW EXECUTE FUNCTION public.validate_bot_language_pair(%s)', spec.entity,
        (SELECT string_agg(quote_literal(s), ',') FROM unnest(spec.fields) s));
    END IF;
    IF report <> '' THEN report := report || ' UNION ALL '; END IF;
    report := report || format($query$
      SELECT %L::text AS entity, coalesce(j->>'id', concat_ws('/',j->>'project_id',j->>'technology_id')) AS record_id,
             k AS ko_field, k||'_en' AS en_field
      FROM public.%I r CROSS JOIN LATERAL (SELECT to_jsonb(r) AS j) rec CROSS JOIN unnest(%L::text[]) k
      WHERE (nullif(btrim(j->>k),'') IS NULL) <> (nullif(btrim(j->>(k||'_en')),'') IS NULL)
    $query$, spec.entity, spec.entity, spec.fields);
  END LOOP;
  EXECUTE 'CREATE VIEW public.portfolio_translation_gaps WITH (security_invoker=true) AS ' || report;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='portfolio_bot_ro') THEN
    -- Some installations grant DML and TRUNCATE on all future tables by default.
    REVOKE ALL ON public.portfolio_media_catalog,public.site_content,public.dev_logs,
      public.portfolio_language_fields,public.portfolio_translation_gaps FROM portfolio_bot_ro;
    GRANT SELECT,INSERT,UPDATE ON public.site_content,public.dev_logs TO portfolio_bot_ro;
    GRANT SELECT ON public.portfolio_language_fields,public.portfolio_translation_gaps TO portfolio_bot_ro;
  END IF;
END $$;
