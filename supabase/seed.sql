-- Local only. No fictional rows are inserted by migrations.
do $$
declare
  city text; city_name text; city_position extensions.geography; cursor integer; city_index integer := 0;
  concept text; local_name text; category text; local_type text; photo text; local_id uuid;
  point extensions.geography; mobile boolean; price integer;
  names constant text[] := array[
    'El Italiano del Maule','La Esquina Burger','Sushi del Valle','El Rincón de la Empanada','Sabor Sobre Ruedas',
    'Café del Encuentro','La Picá Campesina','Papas al Paso','Don Completo','La Terraza del Sabor',
    'Pan y Cordillera','Brasas de la Plaza','La Olla de la Abuela','Taco de Barrio','Wok del Maule',
    'Verde y Sabroso','Huerta al Paso','Miga y Canela','Helado de Patio','La Mesa Viajera'
  ];
  categories constant text[] := array['completos','hamburguesas','sushi','empanadas','hamburguesas','cafeteria','chilena','papas','completos','pizzas','sandwiches','pollos','casera','mexicana','asiatica','vegetariana','vegana','pasteleria','helados','otros'];
  types constant text[] := array['carrito','rapida','restaurante','emprendimiento','food-truck','cafeteria','restaurante','carrito','carrito','restaurante','mercado','rapida','feria','food-truck','patio','restaurante','emprendimiento','cafeteria','emprendimiento','feria'];
  images constant text[] := array['completo','burger','sushi','empanada','burger','cafe','chilena','fries','completo','pizza','burger','chilena','chilena','chilena','sushi','chilena','chilena','cafe','',''];
begin
  foreach city in array array['molina','curico','talca'] loop
    select name, center into strict city_name, city_position from public.communes where id = city;
    for cursor in 1..20 loop
      concept := names[cursor]; category := categories[cursor]; local_type := types[cursor]; photo := images[cursor];
      local_id := md5('lapica-local-fixture-' || city || '-' || cursor)::uuid;
      local_name := concept || case when city_index = 0 then '' else ' ' || city_name end;
      mobile := local_type in ('carrito','food-truck');
      price := 3000 + ((cursor - 1) % 9) * 750;
      point := extensions.st_setsrid(extensions.st_makepoint(
        extensions.st_x(city_position::extensions.geometry) + (case when cursor = 1 then 0 else ((cursor - 1) % 5 - 2) * .0034 end),
        extensions.st_y(city_position::extensions.geometry) + (case when cursor = 1 then 0 else ((cursor - 1) / 5 - 1) * .0035 end)
      ), 4326)::extensions.geography;
      insert into public.establishments(id, name, slug, description, establishment_type_id, region_id, commune_id, address, location,
        minimum_price, maximum_price, is_mobile, is_verified, publication_status, payments, services, keywords, created_at, business_until)
      values (local_id, local_name, split_part(public.slug_for(local_name, local_id), '-' || left(local_id::text, 8), 1),
        'Local ficticio para probar LaPicá. Sabores de barrio y preparaciones de temporada.', local_type, 'maule', city,
        'Sector Centro, ' || city_name || ' (referencia de prueba)', point, price, price + 3500, mobile, cursor % 3 = 1,
        case when cursor = 20 then 'pending' else 'published' end, array['Efectivo','Débito'],
        case when mobile then array['Retiro'] else array['Consumo en local','Retiro'] end, array['picada','barrio'], '2026-01-01'::date + cursor + city_index,
        '2099-01-01T00:00:00Z');
      insert into public.establishment_categories values (local_id, category);
      insert into public.menu_items(establishment_id, name, price) values (local_id, 'Especial de la casa', price);
      if photo <> '' then insert into public.establishment_images(establishment_id, path)
        values (local_id, '/images/' || photo || '.webp#' || local_id::text); end if;
      if not mobile and cursor <> 19 then
        insert into public.establishment_hours(establishment_id, day, opens, closes)
        select local_id, day,
          case when cursor = 10 then time '18:00' when cursor = 15 then time '02:00' else time '08:00' end,
          case when cursor = 10 then time '02:00' when cursor = 15 then time '03:00' else time '23:30' end
        from generate_series(0, 6) day;
      end if;
      if mobile then
        insert into public.establishment_sessions(establishment_id, location, started_at, expires_at)
        values (local_id, point, now() - interval '2 hours', now() + case when cursor < 6 then interval '6 hours' else interval '-1 hour' end);
      end if;
      if cursor % 4 = 1 then
        insert into public.promotions(establishment_id, title, description, starts_at, expires_at)
        values (local_id, 'Combo a precio de picá', 'Pregunta por la promoción del día.', now() - interval '1 day',
          now() + case when cursor = 17 then interval '-1 hour' else interval '30 days' end);
      end if;
    end loop;
    city_index := city_index + 1;
  end loop;
end;
$$;
