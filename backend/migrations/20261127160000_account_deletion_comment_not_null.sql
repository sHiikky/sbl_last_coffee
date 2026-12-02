-- Preserve the deployed NOT NULL contract while erasing personal order notes.
-- This patches the reviewed deletion function only; no user is deleted here.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '10s';

DO $patch$
DECLARE
 function_oid oid := to_regprocedure('public.prepare_account_deletion(uuid)');
 original_body text;
 original_definition text;
 original_acl aclitem[];
 original_owner oid;
BEGIN
 IF function_oid IS NULL THEN RAISE EXCEPTION 'DELETION_FUNCTION_MISSING'; END IF;
 SELECT prosrc, pg_get_functiondef(oid), proacl, proowner
 INTO original_body, original_definition, original_acl, original_owner
 FROM pg_proc WHERE oid = function_oid;
 IF md5(original_body) <> 'accc8af901b60b244eb5464349b14388' THEN
  RAISE EXCEPTION 'DELETION_FUNCTION_DRIFT';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'public.orders'::regclass
    AND attname = 'comment' AND attnotnull AND NOT attisdropped) THEN
  RAISE EXCEPTION 'ORDER_COMMENT_CONTRACT_DRIFT';
 END IF;
 IF (length(original_body) - length(replace(original_body, 'comment = NULL', '')))
     / length('comment = NULL') <> 1 THEN
  RAISE EXCEPTION 'DELETION_COMMENT_ANCHOR_DRIFT';
 END IF;
 EXECUTE replace(original_definition, $old$comment = NULL$old$, $new$comment = ''$new$);
 IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid = function_oid
    AND prosrc = replace(original_body, $old$comment = NULL$old$, $new$comment = ''$new$)
    AND proacl IS NOT DISTINCT FROM original_acl AND proowner = original_owner
    AND prosecdef) THEN
  RAISE EXCEPTION 'DELETION_PATCH_VERIFICATION_FAILED';
 END IF;
END $patch$;

COMMIT;
