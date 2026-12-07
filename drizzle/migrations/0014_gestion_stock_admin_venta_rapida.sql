DROP POLICY equipo ON public.decimos;
CREATE POLICY equipo_lee ON public.decimos FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'comercial'));
CREATE POLICY equipo_actualiza ON public.decimos FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'comercial')) WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'comercial'));
CREATE POLICY admin_crea ON public.decimos FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY admin_elimina ON public.decimos FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE OR REPLACE FUNCTION public.gestionar_stock_admin(p_numero text,p_loteria text,p_items jsonb,p_eliminar boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE it jsonb; fila text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Solo administración puede gestionar lotería'; END IF;
 IF p_numero IS NULL OR p_numero !~ '^[0-9]{5}$' OR p_loteria IS NULL OR p_loteria NOT IN ('navidad','reyes','nacional') THEN RAISE EXCEPTION 'Número o lotería no válidos'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('stock:'||p_numero||':'||p_loteria));
 IF p_eliminar THEN DELETE FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria; RETURN; END IF;
 IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 10000 THEN RAISE EXCEPTION 'Selecciona series y fracciones'; END IF;
 FOR it IN SELECT value FROM jsonb_array_elements(p_items) LOOP
 IF coalesce(it->>'serie','') !~ '^[1-9][0-9]*$' OR coalesce(it->>'fraccion','') NOT IN ('1','2','3','4','5','6','7','8','9','10') OR (it->>'cantidad')::integer IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'Serie o fracción no válida'; END IF;
 SELECT id INTO fila FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria AND ubicacion='central' AND serie=it->>'serie' AND fraccion=it->>'fraccion' AND estado='recepcion' ORDER BY id LIMIT 1 FOR UPDATE;
 IF FOUND THEN UPDATE public.decimos SET cantidad=cantidad+1 WHERE id=fila;
 ELSE INSERT INTO public.decimos(id,numero,loteria,serie,fraccion,cantidad,ubicacion,estado) VALUES(gen_random_uuid()::text,p_numero,p_loteria,it->>'serie',it->>'fraccion',1,'central','recepcion'); END IF;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.gestionar_stock_admin(text,text,jsonb,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.gestionar_stock_admin(text,text,jsonb,boolean) TO authenticated;
CREATE OR REPLACE FUNCTION public.vender_stock_rapido(p_numero text,p_loteria text,p_cantidad integer,p_solicitud uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
 SELECT * INTO d FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria AND ubicacion='central' AND estado='venta' AND cantidad>0 ORDER BY length(serie),serie,length(fraccion),fraccion,id LIMIT 1;
 IF NOT FOUND THEN RAISE EXCEPTION 'No queda stock en venta en administración'; END IF;
 UPDATE public.decimos SET cantidad=cantidad-1 WHERE id=d.id;
 detalle:=jsonb_build_array(jsonb_build_object('serie',d.serie,'fraccion',d.fraccion));
 ELSE
 SELECT serie INTO s FROM public.decimos WHERE numero=p_numero AND loteria=p_loteria AND ubicacion='central' AND estado='venta' AND cantidad>0 AND fraccion IN ('1','2','3','4','5','6','7','8','9','10') GROUP BY serie HAVING count(DISTINCT fraccion)=10 ORDER BY length(serie),serie LIMIT 1;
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
END $$;
REVOKE ALL ON FUNCTION public.vender_stock_rapido(text,text,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.vender_stock_rapido(text,text,integer,uuid) TO authenticated;