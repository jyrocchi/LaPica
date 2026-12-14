insert into public.regions(id, name, center) values
  ('arica', 'Arica y Parinacota', public.point_from_json('[-70.3126,-18.4783]')),
  ('tarapaca', 'Tarapacá', public.point_from_json('[-70.1357,-20.2141]')),
  ('antofagasta', 'Antofagasta', public.point_from_json('[-70.3975,-23.6509]')),
  ('atacama', 'Atacama', public.point_from_json('[-70.3314,-27.3668]')),
  ('coquimbo', 'Coquimbo', public.point_from_json('[-71.252,-29.9027]')),
  ('valparaiso', 'Valparaíso', public.point_from_json('[-71.6127,-33.0472]')),
  ('metropolitana', 'Metropolitana de Santiago', public.point_from_json('[-70.6483,-33.4489]')),
  ('ohiggins', 'O’Higgins', public.point_from_json('[-70.7444,-34.1708]')),
  ('maule', 'Maule', public.point_from_json('[-71.6554,-35.4264]')),
  ('nuble', 'Ñuble', public.point_from_json('[-72.1034,-36.6066]')),
  ('biobio', 'Biobío', public.point_from_json('[-73.0498,-36.8269]')),
  ('araucania', 'La Araucanía', public.point_from_json('[-72.5984,-38.7359]')),
  ('rios', 'Los Ríos', public.point_from_json('[-73.2459,-39.8142]')),
  ('lagos', 'Los Lagos', public.point_from_json('[-72.9424,-41.4689]')),
  ('aysen', 'Aysén', public.point_from_json('[-72.0662,-45.5752]')),
  ('magallanes', 'Magallanes y la Antártica Chilena', public.point_from_json('[-70.9171,-53.1638]'));

insert into public.establishment_types(id, name, is_mobile) values
  ('restaurante','Restaurante',false), ('carrito','Carrito de comida',true), ('food-truck','Food truck',true),
  ('cafeteria','Cafetería',false), ('emprendimiento','Emprendimiento gastronómico',false), ('feria','Feria gastronómica',false),
  ('mercado','Mercado',false), ('patio','Patio de comidas',false), ('rapida','Local de comida rápida',false);

insert into public.food_categories(id, name) values
  ('completos','Completos'), ('hamburguesas','Hamburguesas'), ('pizzas','Pizzas'), ('sushi','Sushi'),
  ('papas','Papas fritas'), ('empanadas','Empanadas'), ('sandwiches','Sándwiches'), ('pollos','Pollos'),
  ('chilena','Comida chilena'), ('casera','Comida casera'), ('mexicana','Comida mexicana'), ('asiatica','Comida asiática'),
  ('vegetariana','Comida vegetariana'), ('vegana','Comida vegana'), ('cafeteria','Cafetería'), ('pasteleria','Pastelería'),
  ('helados','Helados'), ('otros','Otros');
