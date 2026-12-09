CREATE OR REPLACE FUNCTION public.sumar_stock_rapido(p_numero text,p_loteria text,p_solicitud uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s integer; f integer; anterior jsonb; resultado jsonb; total integer; siguiente integer;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Solo administración puede sumar lotería'; END IF;
 IF p_numero IS NULL OR p_numero !~ '^[0-9]{5}$' OR p_loteria IS NULL OR p_loteria NOT IN ('navidad','reyes','nacional') OR p_solicitud IS NULL THEN RAISE EXCEPTION 'Número o lotería no válidos'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(p_solicitud::text));
 SELECT x.resultado INTO anterior FROM public.stock_solicitudes x WHERE x.solicitud=p_solicitud AND x.usuario_id=auth.uid();
 IF FOUND THEN RETURN anterior; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('stock:'||p_numero||':'||p_loteria));
 SELECT coalesce(max(serie::integer),0)+1 INTO siguiente FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria AND serie ~ '^[1-9][0-9]{0,3}$';
 FOR s IN SELECT x FROM (SELECT DISTINCT serie::integer AS x FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria AND serie ~ '^[1-9][0-9]{0,3}$' UNION SELECT siguiente) q ORDER BY x LOOP
  FOR f IN 1..10 LOOP
   IF NOT EXISTS (SELECT 1 FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria AND serie=s::text AND cantidad>0 AND (fraccion=f::text OR fraccion='')) THEN
    INSERT INTO public.decimos(id,numero,loteria,serie,fraccion,cantidad,ubicacion,estado) VALUES(gen_random_uuid()::text,p_numero,p_loteria,s::text,f::text,1,'central','venta');
    SELECT coalesce(sum(cantidad),0) INTO total FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria AND ubicacion='central';
    resultado:=jsonb_build_object('numero',p_numero,'serie',s::text,'fraccion',f::text,'cantidad',1,'total',total);
    INSERT INTO public.stock_solicitudes(solicitud,usuario_id,resultado) VALUES(p_solicitud,auth.uid(),resultado);
    RETURN resultado;
   END IF;
  END LOOP;
 END LOOP;
 RAISE EXCEPTION 'No se pudo sumar el décimo';
END $$;
REVOKE ALL ON FUNCTION public.sumar_stock_rapido(text,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sumar_stock_rapido(text,text,uuid) TO authenticated;