BEGIN;

CREATE FUNCTION public.cancel_my_pickup_order(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  customer uuid := auth.uid();
  pickup public.orders%ROWTYPE;
BEGIN
  IF customer IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.orders WHERE id = p_order_id AND customer_id = customer) THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = '22023';
  END IF;

  -- Match the lock order used by checkout and the cashier.
  INSERT INTO public.reward_progress(customer_id) VALUES (customer) ON CONFLICT DO NOTHING;
  PERFORM 1 FROM public.reward_progress WHERE customer_id = customer FOR UPDATE;
  SELECT * INTO pickup FROM public.orders WHERE id = p_order_id AND customer_id = customer FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = '22023';
  END IF;

  IF pickup.status <> 'cancelled' THEN
    IF pickup.status <> 'new' OR pickup.paid_at IS NOT NULL THEN
      RAISE EXCEPTION 'ORDER_NOT_CANCELLABLE' USING ERRCODE = '22023';
    END IF;

    -- Existing order triggers refund spent bonuses and update notification state.
    UPDATE public.orders SET status = 'cancelled', updated_at = clock_timestamp()
    WHERE id = pickup.id RETURNING * INTO pickup;
  END IF;

  RETURN jsonb_build_object('status', pickup.status, 'order_number', pickup.order_number, 'updated_at', pickup.updated_at);
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_my_pickup_order(uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.cancel_my_pickup_order(uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
