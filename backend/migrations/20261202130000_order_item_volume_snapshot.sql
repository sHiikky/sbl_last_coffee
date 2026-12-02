BEGIN;

-- Store the selected size in each new order line so later catalog edits cannot change it.
CREATE FUNCTION public.catalog_order_product_label(p_name text, p_display_name text, p_size_label text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  WITH pattern AS (
    SELECT '(?:^|[[:space:],(·])([0-9]+(?:[.,][0-9]+)?[[:space:]]*(?:[мМ]?[лЛ]|[кК][гГ]|[гГ][рР]?)|[мМ]аленьки[йе]|[мМ]аленькая|[сС]редни[йе]|[сС]редняя|[бБ]ольшо[йе]|[бБ]ольшая)[.)]?$' AS suffix
  ), label AS (
    SELECT coalesce(nullif(btrim(p_display_name), ''), btrim(p_name)) AS title,
           coalesce(nullif(btrim(p_size_label), ''), substring(btrim(p_name) FROM '(?i)' || suffix)) AS size,
           suffix
    FROM pattern
  )
  SELECT CASE WHEN size IS NULL OR title ~* suffix OR lower(title) = lower(size)
                   OR right(lower(title), length(size) + 1) = ' ' || lower(size)
              THEN title ELSE title || ' · ' || size END
  FROM label;
$$;
REVOKE ALL ON FUNCTION public.catalog_order_product_label(text,text,text) FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  checkout text;
  old_label constant text := $s$coalesce(product.display_name,product.name)$s$;
  new_label constant text := $s$public.catalog_order_product_label(product.name,product.display_name,product.app_content->>'size_label')$s$;
BEGIN
  checkout := pg_get_functiondef('public.create_pickup_order(uuid,jsonb,text,boolean,numeric,jsonb,jsonb,jsonb)'::regprocedure);
  IF length(checkout) - length(replace(checkout, old_label, '')) <> length(old_label)
     OR strpos(checkout, $s$'product_name',coalesce(product.display_name,product.name)$s$) = 0 THEN
    RAISE EXCEPTION 'ORDER_ITEM_LABEL_CHECKOUT_VERSION_MISMATCH';
  END IF;
  EXECUTE replace(checkout, old_label, new_label);
END $$;

COMMIT;
