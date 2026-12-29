-- Read-only checklist for the reviewed 26-project plan. No writes, credentials, private URLs or free text.
-- Each row identifies what would differ from the target. A matching row has an empty issues array.
WITH expected(slug, position, priority, tag_count, metric_count) AS (
  VALUES
    ('senro',0,1,7,4),
    ('zerotoken',1,2,3,0),
    ('illang',2,3,6,0),
    ('judgefight',3,null,5,0),
    ('workflo',4,null,3,0),
    ('skillmcp',5,null,5,0),
    ('index-survey-reward',6,null,4,3),
    ('nrctech-ddss',7,null,3,0),
    ('martial-roguelike',8,null,5,0),
    ('ysu-cloud-mlops',9,null,5,3),
    ('fresk',10,null,4,0),
    ('gecko-village',11,null,1,0),
    ('cannonball',12,null,2,0),
    ('setstop',13,null,4,0),
    ('meet-keyda',14,null,5,0),
    ('portfolio-aws',15,null,8,0),
    ('keyda',16,null,null,null),
    ('postit-meeting',17,null,null,null),
    ('code-review',18,null,null,null),
    ('florence',19,null,null,null),
    ('blueprinter',20,null,null,null),
    ('web-chess',21,null,null,null),
    ('kiosk',22,null,null,null),
    ('schedule-generator',23,null,null,null),
    ('mungsil',24,null,null,null),
    ('portfolio-original',25,null,null,null)
), counts AS (
  SELECT p.*,
    (SELECT count(*) FROM project_technologies pt
       JOIN technologies t ON t.id=pt.technology_id
      WHERE pt.project_id=p.id AND t.is_public) AS tags,
    (SELECT count(*) FROM project_metrics m WHERE m.project_id=p.id AND m.is_public) AS metrics
  FROM projects p
)
SELECT coalesce(e.slug,p.slug) AS slug,
       e.position AS expected_order, p.display_order AS observed_order,
       array_remove(ARRAY[
         CASE WHEN e.slug IS NULL THEN 'unexpected' END,
         CASE WHEN p.id IS NULL THEN 'missing' END,
         CASE WHEN p.is_public IS DISTINCT FROM (e.position < 16) THEN 'visibility' END,
         CASE WHEN p.display_order IS DISTINCT FROM e.position THEN 'order' END,
         CASE WHEN p.is_featured IS DISTINCT FROM (e.priority IS NOT NULL)
                   OR p.featured_order IS DISTINCT FROM e.priority THEN 'featured' END,
         CASE WHEN e.tag_count IS NOT NULL AND p.tags IS DISTINCT FROM e.tag_count THEN 'tag_count' END,
         CASE WHEN e.metric_count IS NOT NULL AND p.metrics IS DISTINCT FROM e.metric_count THEN 'metric_count' END,
         CASE WHEN p.is_public AND p.source_code_visibility IS DISTINCT FROM 'public'
                   AND nullif(btrim(p.github_url),'') IS NOT NULL THEN 'private_link_review' END,
         CASE WHEN p.is_public AND (nullif(btrim(p.name_en),'') IS NULL OR
              nullif(btrim(p.content_markdown),'') IS NULL OR nullif(btrim(p.content_markdown_en),'') IS NULL
              OR EXISTS (SELECT FROM (VALUES
               (p.summary,p.summary_en),(p.description,p.description_en),(p.role,p.role_en),
               (p.team_label,p.team_label_en),(p.organization,p.organization_en),(p.period_label,p.period_label_en),
               (p.key_contributions,p.key_contributions_en),(p.result_summary,p.result_summary_en),
               (p.lessons_learned,p.lessons_learned_en),(p.tech_stack_summary,p.tech_stack_summary_en)
               ) AS pairs(ko,en) WHERE (nullif(btrim(ko),'') IS NULL) <> (nullif(btrim(en),'') IS NULL)))
              THEN 'language_or_body' END,
         CASE WHEN p.slug='senro' AND EXISTS (SELECT FROM project_metrics m
              WHERE m.project_id=p.id AND m.is_public AND m.measured_at IS DISTINCT FROM DATE '2026-10-20')
              THEN 'metric_date' END,
         CASE WHEN p.slug='illang' AND p.store_url IS NOT NULL THEN 'unreleased_app' END,
         CASE WHEN p.slug IN ('fresk','gecko-village','zerotoken') AND NOT EXISTS
              (SELECT FROM recognitions r WHERE r.related_project_id=p.id AND r.is_public AND r.recognition_type='award')
              THEN 'award_link' END,
         CASE WHEN p.slug IN ('fresk','gecko-village') AND nullif(btrim(p.evidence_url),'') IS NULL
              THEN 'evidence' END
       ],NULL) AS issues
FROM expected e FULL JOIN counts p ON p.slug=e.slug
ORDER BY e.position NULLS LAST;
