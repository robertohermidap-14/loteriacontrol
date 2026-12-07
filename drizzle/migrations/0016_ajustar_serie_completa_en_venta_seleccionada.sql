CREATE OR REPLACE FUNCTION public.vender_stock_seleccion(p_numero text, p_loteria text, p_serie text, p_fraccion text, p_solicitud uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  d public.decimos%ROWTYPE;
  f integer;
  disponibles integer;
  restantes integer;
  resultado jsonb;
  detalle jsonb := '[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'comercial')) THEN
    RAISE EXCEPTION 'Sin permiso';
  END IF;
  IF p_numero IS NULL OR p_numero !~ '^[0-9]{5}$'
     OR p_loteria IS NULL OR p_loteria NOT IN ('navidad', 'reyes', 'nacional')
     OR p_serie IS NULL OR p_serie !~ '^[0-9]{1,3}$' OR p_serie::integer < 1 OR p_serie::integer > 500
     OR p_fraccion IS NULL OR (p_fraccion <> '' AND p_fraccion NOT IN ('1','2','3','4','5','6','7','8','9','10'))
     OR p_solicitud IS NULL THEN
    RAISE EXCEPTION 'Venta no válida';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_solicitud::text));
  SELECT v.resultado INTO resultado
  FROM public.ventas_escaneo v
  WHERE v.solicitud = p_solicitud AND v.usuario_id = auth.uid();
  IF FOUND THEN RETURN resultado; END IF;

  PERFORM pg_advisory_xact_lock(hashtext('stock:' || p_numero || ':' || p_loteria || ':' || p_serie));
  PERFORM id FROM public.decimos
  WHERE numero = p_numero AND loteria = p_loteria AND ubicacion = 'central'
    AND estado = 'venta' AND serie = p_serie AND cantidad > 0
  FOR UPDATE;

  IF p_fraccion <> '' THEN
    SELECT * INTO d FROM public.decimos
    WHERE numero = p_numero AND loteria = p_loteria AND ubicacion = 'central'
      AND estado = 'venta' AND serie = p_serie AND fraccion = p_fraccion AND cantidad > 0
    ORDER BY id LIMIT 1 FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'La fracción % de la serie % ya no está disponible', p_fraccion, p_serie;
    END IF;
    UPDATE public.decimos SET cantidad = cantidad - 1 WHERE id = d.id;
    detalle := jsonb_build_array(jsonb_build_object('serie', p_serie, 'fraccion', p_fraccion));
  ELSE
    SELECT count(DISTINCT fraccion) INTO disponibles FROM public.decimos
    WHERE numero = p_numero AND loteria = p_loteria AND ubicacion = 'central'
      AND estado = 'venta' AND serie = p_serie AND cantidad > 0
      AND fraccion IN ('1','2','3','4','5','6','7','8','9','10');
    IF disponibles < 10 THEN
      RAISE EXCEPTION 'La serie % no tiene las 10 fracciones disponibles', p_serie;
    END IF;
    FOR f IN 1..10 LOOP
      SELECT * INTO d FROM public.decimos
      WHERE numero = p_numero AND loteria = p_loteria AND ubicacion = 'central'
        AND estado = 'venta' AND serie = p_serie AND fraccion = f::text AND cantidad > 0
      ORDER BY id LIMIT 1 FOR UPDATE;
      UPDATE public.decimos SET cantidad = cantidad - 1 WHERE id = d.id;
      detalle := detalle || jsonb_build_array(jsonb_build_object('serie', p_serie, 'fraccion', f::text));
    END LOOP;
  END IF;

  SELECT coalesce(sum(cantidad), 0) INTO restantes FROM public.decimos
  WHERE numero = p_numero AND loteria = p_loteria AND ubicacion = 'central'
    AND estado = 'venta' AND serie = p_serie AND cantidad > 0;

  resultado := jsonb_build_object(
    'numero', p_numero,
    'serie', p_serie,
    'fraccion', nullif(p_fraccion, ''),
    'cantidad', CASE WHEN p_fraccion = '' THEN 10 ELSE 1 END,
    'restantes', restantes,
    'detalle', detalle
  );
  INSERT INTO public.ventas_escaneo(solicitud, usuario_id, numero, loteria, resultado)
  VALUES (p_solicitud, auth.uid(), p_numero, p_loteria, resultado);
  RETURN resultado;
END
$function$;

REVOKE EXECUTE ON FUNCTION public.vender_stock_seleccion(text, text, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vender_stock_seleccion(text, text, text, text, uuid) TO authenticated, service_role;