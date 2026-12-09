CREATE OR REPLACE FUNCTION public.sumar_stock_central(p_numero text,p_loteria text,p_serie text,p_fraccion text,p_solicitud uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f text; anterior jsonb; resultado jsonb; anadidos integer:=0; restantes integer;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Solo administración puede sumar lotería'; END IF;
 IF p_numero IS NULL OR p_numero !~ '^[0-9]{5}$' OR p_loteria IS NULL OR p_loteria NOT IN ('navidad','reyes','nacional') OR p_solicitud IS NULL
    OR coalesce(p_serie,'') !~ '^[1-9][0-9]{0,3}$' OR coalesce(p_fraccion,'') NOT IN ('','1','2','3','4','5','6','7','8','9','10') THEN RAISE EXCEPTION 'Serie o fracción no válida'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(p_solicitud::text));
 SELECT s.resultado INTO anterior FROM public.stock_solicitudes s WHERE s.solicitud=p_solicitud AND s.usuario_id=auth.uid();
 IF FOUND THEN RETURN anterior; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('stock:'||p_numero||':'||p_loteria));
 FOREACH f IN ARRAY (CASE WHEN coalesce(p_fraccion,'')='' THEN ARRAY['1','2','3','4','5','6','7','8','9','10'] ELSE ARRAY[p_fraccion] END) LOOP
  IF EXISTS (SELECT 1 FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria AND serie=p_serie AND cantidad>0 AND (fraccion=f OR fraccion='')) THEN
   IF coalesce(p_fraccion,'')<>'' THEN RAISE EXCEPTION 'Ese décimo ya está en el stock o entregado en un local'; END IF;
   CONTINUE;
  END IF;
  INSERT INTO public.decimos(id,numero,loteria,serie,fraccion,cantidad,ubicacion,estado) VALUES(gen_random_uuid()::text,p_numero,p_loteria,p_serie,f,1,'central','venta');
  anadidos:=anadidos+1;
 END LOOP;
 IF anadidos=0 THEN RAISE EXCEPTION 'La serie ya está completa en el stock o entregada en un local'; END IF;
 SELECT coalesce(sum(cantidad),0) INTO restantes FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria AND serie=p_serie AND ubicacion='central' AND estado='venta';
 resultado:=jsonb_build_object('numero',p_numero,'serie',p_serie,'fraccion',nullif(coalesce(p_fraccion,''),''),'cantidad',anadidos,'restantes',restantes);
 INSERT INTO public.stock_solicitudes(solicitud,usuario_id,resultado) VALUES(p_solicitud,auth.uid(),resultado);
 RETURN resultado;
END $$;
REVOKE ALL ON FUNCTION public.sumar_stock_central(text,text,text,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sumar_stock_central(text,text,text,text,uuid) TO authenticated;