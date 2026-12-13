ALTER TABLE public.decimos ADD COLUMN apartado_para text NULL REFERENCES public.locales(id) ON DELETE SET NULL;
CREATE INDEX decimos_apartado_para_idx ON public.decimos (apartado_para) WHERE apartado_para IS NOT NULL;

CREATE OR REPLACE FUNCTION public.vender_decimo(p_numero text, p_loteria text, p_solicitud uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE d public.decimos%ROWTYPE; resultado jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'comercial')) THEN RAISE EXCEPTION 'Sin permiso'; END IF;
 IF p_numero !~ '^[0-9]{5}$' OR p_loteria NOT IN ('navidad','reyes','nacional') OR p_solicitud IS NULL THEN RAISE EXCEPTION 'Venta no válida'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(p_solicitud::text));
 SELECT v.resultado INTO resultado FROM public.ventas_escaneo v WHERE v.solicitud=p_solicitud AND v.usuario_id=auth.uid();
 IF FOUND THEN RETURN resultado; END IF;
 SELECT * INTO d FROM public.decimos WHERE numero=p_numero AND ubicacion='central' AND estado='venta' AND loteria=p_loteria AND cantidad>0 ORDER BY (apartado_para IS NOT NULL),length(serie),serie,length(fraccion),fraccion,id LIMIT 1 FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'No queda stock en venta de este número en administración'; END IF;
 UPDATE public.decimos SET cantidad=decimos.cantidad-1 WHERE id=d.id;
 resultado:=jsonb_build_object('numero',d.numero,'serie',d.serie,'fraccion',d.fraccion);
 INSERT INTO public.ventas_escaneo(solicitud,usuario_id,numero,loteria,resultado) VALUES(p_solicitud,auth.uid(),p_numero,p_loteria,resultado);
 RETURN resultado;
END $function$;

CREATE OR REPLACE FUNCTION public.vender_stock_rapido(p_numero text, p_loteria text, p_cantidad integer, p_solicitud uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE d public.decimos%ROWTYPE; s text; f integer; resultado jsonb; detalle jsonb:='[]';
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'comercial')) THEN RAISE EXCEPTION 'Sin permiso'; END IF;
 IF p_numero IS NULL OR p_numero !~ '^[0-9]{5}$' OR p_loteria IS NULL OR p_loteria NOT IN ('navidad','reyes','nacional') OR p_cantidad IS NULL OR p_cantidad NOT IN (1,10) OR p_solicitud IS NULL THEN RAISE EXCEPTION 'Venta no válida'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(p_solicitud::text));
 SELECT v.resultado INTO resultado FROM public.ventas_escaneo v WHERE v.solicitud=p_solicitud AND v.usuario_id=auth.uid();
 IF FOUND THEN RETURN resultado; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('stock:'||p_numero||':'||p_loteria));
 PERFORM id FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria AND ubicacion='central' AND cantidad>0 ORDER BY id FOR UPDATE;
 IF p_cantidad=1 THEN
 SELECT * INTO d FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria AND ubicacion='central' AND estado='venta' AND cantidad>0 ORDER BY (apartado_para IS NOT NULL),length(serie),serie,length(fraccion),fraccion,id LIMIT 1;
 IF NOT FOUND THEN RAISE EXCEPTION 'No queda stock en venta en administración'; END IF;
 UPDATE public.decimos SET cantidad=cantidad-1 WHERE id=d.id;
 detalle:=jsonb_build_array(jsonb_build_object('serie',d.serie,'fraccion',d.fraccion));
 ELSE
 SELECT serie INTO s FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria AND ubicacion='central' AND estado='venta' AND cantidad>0 AND fraccion IN ('1','2','3','4','5','6','7','8','9','10') GROUP BY serie HAVING count(DISTINCT fraccion)=10 ORDER BY bool_or(apartado_para IS NOT NULL),length(serie),serie LIMIT 1;
 IF NOT FOUND THEN RAISE EXCEPTION 'No hay una serie completa con las 10 fracciones en venta'; END IF;
 FOR f IN 1..10 LOOP
 SELECT * INTO d FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria AND ubicacion='central' AND estado='venta' AND cantidad>0 AND serie=s AND fraccion=f::text ORDER BY id LIMIT 1;
 UPDATE public.decimos SET cantidad=cantidad-1 WHERE id=d.id;
 detalle:=detalle||jsonb_build_array(jsonb_build_object('serie',s,'fraccion',f::text));
 END LOOP;
 END IF;
 resultado:=jsonb_build_object('numero',p_numero,'cantidad',p_cantidad,'detalle',detalle);
 INSERT INTO public.ventas_escaneo(solicitud,usuario_id,numero,loteria,resultado) VALUES(p_solicitud,auth.uid(),p_numero,p_loteria,resultado);
 RETURN resultado;
END $function$;