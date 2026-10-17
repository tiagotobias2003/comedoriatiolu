-- Desativa itens fora do novo cardápio (mantém histórico)
update public.menu_items set available=false where category='sanduiche' or slug in ('prato-completo','prato-tio-lu');
update public.menu_options set available=false;
update public.sandwich_extras set available=false;

-- Café Regional: bases
insert into public.menu_options(slug,name,option_group,price_cents,display_order,description) values
('cuscuz-tradicional','Cuscuz tradicional','side',500,1,''),
('cuscuz-recheado','Cuscuz recheado','side',900,2,'Frango, charque, queijo ou carne desfiada.'),
('cuscuz-vinagrete','Cuscuz soltinho ao vinagrete','side',700,3,''),
('macaxeira-tradicional','Macaxeira tradicional','side',500,4,''),
('pure-macaxeira-queijo','Purê de macaxeira com queijo','side',800,5,''),
('nhoque-macaxeira-2','Nhoque de macaxeira','side',1200,6,'Molho branco, bolonhesa, creme de queijo ou guisados da casa.'),
('macaxeira-frita-base','Macaxeira frita','side',700,7,''),
('inhame-cara-cozidos','Inhame ou cará cozidos','side',500,8,''),
-- Acompanhamentos
('charque-baldeado','Charque baldeado','regular_protein',1800,1,'Escaldado e refogado com especiarias.'),
('carne-sol-acebolada','Carne de sol acebolada','regular_protein',1900,2,''),
('salsicha-sugo','Salsicha no molho sugo','regular_protein',900,3,''),
('ovos-mexidos-bacon','Ovos mexidos com bacon','regular_protein',1000,4,'Ovo cremoso.'),
('creme-queijo','Creme de queijo','regular_protein',800,5,''),
('banho-queijo','Banho de queijo','regular_protein',900,6,'Queijo derretido na manteiga.'),
('queijo-coalho-acomp','Queijo coalho','regular_protein',800,7,''),
('guisado-frango-carne','Guisado de frango e carne','regular_protein',1500,8,''),
('file-frango-grelhado-2','Filé de frango grelhado','regular_protein',1500,9,''),
('file-frango-empanado','Filé de frango empanado','regular_protein',1600,10,''),
('calabresa-acebolada-2','Calabresa acebolada','regular_protein',1400,11,''),
('bife-acebolado','Bife acebolado','regular_protein',1700,12,'')
on conflict (slug) do update set available=true,name=excluded.name,option_group=excluded.option_group,display_order=excluded.display_order,description=excluded.description;

insert into public.menu_items(slug,name,category,price_cents,display_order,description) values
('x-burger','X-Burger 120g','sanduiche',2290,1,''),
('x-carneiro-120','X-Carneiro 120g','sanduiche',2790,2,''),
('x-porco','X-Porco 120g','sanduiche',2590,3,'Linguiça pura de pernil.'),
('x-frango-120','X-Frango 120g','sanduiche',2290,4,''),
('sand-alcatra-cream','Alcatra ao cream cheese','sanduiche',3290,5,''),
('sand-frango-catupiry','Frango catupiry','sanduiche',2790,6,''),
('sand-porqueta','Porqueta','sanduiche',3090,7,''),
('sand-camarao-crispy','Camarão crispy','sanduiche',3490,8,''),
('sand-peixe-tartaro','Peixe empanado ao molho tártaro','sanduiche',2990,9,''),
('pastel-carne','Pastel de carne','salgado',900,1,'Tradicional.'),
('pastel-frango','Pastel de frango','salgado',900,2,'Tradicional.'),
('pastel-queijo','Pastel de queijo','salgado',900,3,'Tradicional.'),
('pastel-pizza','Pastel de pizza','salgado',900,4,'Tradicional.'),
('pastel-misto','Pastel misto','salgado',900,5,'Tradicional.'),
('pastel-camarao-cream','Pastel de camarão com cream cheese','salgado',1500,6,'Especial.'),
('pastel-frango-catupiry','Pastel de frango catupiry','salgado',1200,7,'Especial.'),
('pastel-sabores-pontal','Pastel Sabores do Pontal','salgado',1500,8,'Especial: sururu e massunim.'),
('pastel-3-queijos','Pastel 3 queijos','salgado',1200,9,'Especial.'),
('pastel-costela','Pastel de costela assada','salgado',1400,10,'Especial.'),
('pastel-galeto-queijo','Pastel de galeto com queijo','salgado',1300,11,'Especial.'),
('pastel-vegetariano','Pastel vegetariano','salgado',1100,12,'Especial: legumes ou soja.'),
('sob-neapolitan','Neapolitan','sobremesa',1800,1,'Cremes gelados, ganache de chocolate e morangos em calda.'),
('sob-canole','Canole de doce de leite com sorvete de tapioca','sobremesa',1600,2,''),
('sob-wander-brownie','Wander Brownie','sobremesa',1700,3,'Ganache quente de chocolate e sorvete.'),
('sob-sweet','Sweet','sobremesa',1600,4,'Bolo de rolo com sorvete de tapioca.'),
('sob-cocada-brulee','Cocada Brûlée','sobremesa',1400,5,'')
on conflict (slug) do update set available=true,name=excluded.name,category=excluded.category,display_order=excluded.display_order,description=excluded.description;

insert into public.sandwich_extras(slug,name,price_cents,display_order) values
('extra-hamburguer-120','Hambúrguer extra 120g',900,1),
('extra-presunto','Presunto',300,2),('extra-mucarela','Muçarela',400,3),('extra-salsicha','Salsicha',300,4),
('extra-cream-cheese','Cream cheese',400,5),('extra-queijo-coalho','Queijo coalho',450,6),
('extra-ovo','Ovo',300,7),('extra-bacon','Bacon',550,8),('extra-batata-frita','Batata frita',890,9),('extra-batata-palha','Batata palha',300,10)
on conflict (slug) do update set available=true,display_order=excluded.display_order;

-- Insumos (mínimo = metade da estimativa de 14 dias)
insert into public.ingredients(name,unit,minimum_stock)
select n,u,q/2 from (values
('Flocão de milho','kg',19),('Arroz','kg',10),('Macarrão/espaguete','kg',4),('Farinha de trigo','kg',5),('Farinha de rosca','kg',4),('Massa para pastel','un',250),('Massa para canole','un',50),
('Macaxeira','kg',32),('Inhame ou cará','kg',10),('Batata inglesa','kg',9),('Batata palha','kg',2),('Cebola','kg',9),('Alho','kg',2.5),('Tomate','kg',6),('Pimentão','kg',2.5),('Cheiro-verde','kg',1.5),('Salsão','kg',1),('Alho-poró','kg',1),('Legumes variados','kg',3),('Morangos em calda','kg',3),
('Charque','kg',6),('Carne de sol','kg',6.5),('Alcatra','kg',18),('Carne moída bovina','kg',6),('Costela bovina','kg',3),('Carneiro','kg',6.5),('Pernil / linguiça de pernil','kg',7),('Filé de frango','kg',22),('Galeto','kg',2.5),('Camarão','kg',7),('Filé de peixe','kg',6.5),('Sururu','kg',1.5),('Massunim','kg',1.5),('Bacon','kg',2.5),('Ovos','un',180),('Salsicha','kg',5),('Calabresa','kg',5),
('Queijo coalho','kg',3),('Muçarela','kg',7),('Parmesão','kg',1.5),('Cheddar','kg',1.5),('Cream cheese','kg',2.5),('Catupiry','kg',2),('Presunto','kg',2),('Manteiga','kg',2),('Creme de leite','l',4),('Leite','l',8),('Sorvete de tapioca','kg',9),('Sorvete de creme','kg',9),
('Molho de tomate / passata','kg',5),('Molho tártaro','l',2),('Maionese','l',2.5),('Ketchup','l',2.5),('Mostarda','l',1.5),('Vinagre','l',1.5),('Azeite','l',1.5),('Óleo vegetal','l',8),('Sal','kg',3),('Açúcar','kg',3.5),('Páprica','kg',0.5),('Pimentas','kg',0.5),('Lemon pepper','kg',0.5),('Ervas e especiarias','kg',1),
('Chocolate para ganache','kg',2.5),('Cobertura de chocolate','kg',1.5),('Doce de leite','kg',3.5),('Bolo de rolo','kg',4.5),('Coco ralado','kg',1.5),('Brownie','kg',4.5),('Cocada base','kg',4.5),
('Pão de hambúrguer','un',250),('Pão para sanduíches especiais','un',250),
('Embalagem sanduíche','un',500),('Embalagem pastel','un',500),('Embalagem café regional','un',500),('Pote para molhos','un',600),('Embalagem sobremesa','un',300),('Talheres descartáveis','un',1000),('Guardanapos','un',2500),('Sacolas delivery','un',700),('Lacres de segurança','un',700)
) v(n,u,q) where not exists (select 1 from public.ingredients i where i.name=v.n);

-- Fichas técnicas estimadas por porção
insert into public.recipe_components(target_type,target_id,ingredient_id,quantity)
select r.t, coalesce(mi.id,mo.id,se.id), i.id, r.q from (values
('menu_option','cuscuz-tradicional','Flocão de milho',0.15),('menu_option','cuscuz-tradicional','Sal',0.002),('menu_option','cuscuz-tradicional','Embalagem café regional',1),
('menu_option','cuscuz-recheado','Flocão de milho',0.15),('menu_option','cuscuz-recheado','Filé de frango',0.06),('menu_option','cuscuz-recheado','Queijo coalho',0.03),('menu_option','cuscuz-recheado','Embalagem café regional',1),
('menu_option','cuscuz-vinagrete','Flocão de milho',0.15),('menu_option','cuscuz-vinagrete','Tomate',0.04),('menu_option','cuscuz-vinagrete','Cebola',0.03),('menu_option','cuscuz-vinagrete','Pimentão',0.02),('menu_option','cuscuz-vinagrete','Vinagre',0.01),('menu_option','cuscuz-vinagrete','Embalagem café regional',1),
('menu_option','macaxeira-tradicional','Macaxeira',0.25),('menu_option','macaxeira-tradicional','Manteiga',0.01),('menu_option','macaxeira-tradicional','Embalagem café regional',1),
('menu_option','pure-macaxeira-queijo','Macaxeira',0.2),('menu_option','pure-macaxeira-queijo','Leite',0.05),('menu_option','pure-macaxeira-queijo','Manteiga',0.015),('menu_option','pure-macaxeira-queijo','Muçarela',0.04),('menu_option','pure-macaxeira-queijo','Embalagem café regional',1),
('menu_option','nhoque-macaxeira-2','Macaxeira',0.2),('menu_option','nhoque-macaxeira-2','Farinha de trigo',0.05),('menu_option','nhoque-macaxeira-2','Creme de leite',0.05),('menu_option','nhoque-macaxeira-2','Parmesão',0.015),('menu_option','nhoque-macaxeira-2','Embalagem café regional',1),
('menu_option','macaxeira-frita-base','Macaxeira',0.25),('menu_option','macaxeira-frita-base','Óleo vegetal',0.03),('menu_option','macaxeira-frita-base','Embalagem café regional',1),
('menu_option','inhame-cara-cozidos','Inhame ou cará',0.25),('menu_option','inhame-cara-cozidos','Manteiga',0.01),('menu_option','inhame-cara-cozidos','Embalagem café regional',1),
('menu_option','charque-baldeado','Charque',0.12),('menu_option','charque-baldeado','Cebola',0.03),('menu_option','charque-baldeado','Ervas e especiarias',0.002),
('menu_option','carne-sol-acebolada','Carne de sol',0.13),('menu_option','carne-sol-acebolada','Cebola',0.04),('menu_option','carne-sol-acebolada','Manteiga',0.01),
('menu_option','salsicha-sugo','Salsicha',0.1),('menu_option','salsicha-sugo','Molho de tomate / passata',0.06),
('menu_option','ovos-mexidos-bacon','Ovos',2),('menu_option','ovos-mexidos-bacon','Bacon',0.03),('menu_option','ovos-mexidos-bacon','Manteiga',0.005),
('menu_option','creme-queijo','Muçarela',0.04),('menu_option','creme-queijo','Creme de leite',0.04),('menu_option','creme-queijo','Leite',0.03),
('menu_option','banho-queijo','Muçarela',0.06),('menu_option','banho-queijo','Manteiga',0.015),
('menu_option','queijo-coalho-acomp','Queijo coalho',0.08),
('menu_option','guisado-frango-carne','Filé de frango',0.06),('menu_option','guisado-frango-carne','Alcatra',0.06),('menu_option','guisado-frango-carne','Tomate',0.03),('menu_option','guisado-frango-carne','Cebola',0.02),
('menu_option','file-frango-grelhado-2','Filé de frango',0.15),('menu_option','file-frango-grelhado-2','Lemon pepper',0.002),
('menu_option','file-frango-empanado','Filé de frango',0.15),('menu_option','file-frango-empanado','Farinha de rosca',0.03),('menu_option','file-frango-empanado','Ovos',1),('menu_option','file-frango-empanado','Óleo vegetal',0.03),
('menu_option','calabresa-acebolada-2','Calabresa',0.12),('menu_option','calabresa-acebolada-2','Cebola',0.04),
('menu_option','bife-acebolado','Alcatra',0.15),('menu_option','bife-acebolado','Cebola',0.04),
('menu_item','x-burger','Pão de hambúrguer',1),('menu_item','x-burger','Carne moída bovina',0.12),('menu_item','x-burger','Muçarela',0.03),('menu_item','x-burger','Embalagem sanduíche',1),
('menu_item','x-carneiro-120','Pão de hambúrguer',1),('menu_item','x-carneiro-120','Carneiro',0.12),('menu_item','x-carneiro-120','Muçarela',0.03),('menu_item','x-carneiro-120','Embalagem sanduíche',1),
('menu_item','x-porco','Pão de hambúrguer',1),('menu_item','x-porco','Pernil / linguiça de pernil',0.12),('menu_item','x-porco','Muçarela',0.03),('menu_item','x-porco','Embalagem sanduíche',1),
('menu_item','x-frango-120','Pão de hambúrguer',1),('menu_item','x-frango-120','Filé de frango',0.12),('menu_item','x-frango-120','Muçarela',0.03),('menu_item','x-frango-120','Embalagem sanduíche',1),
('menu_item','sand-alcatra-cream','Pão para sanduíches especiais',1),('menu_item','sand-alcatra-cream','Alcatra',0.15),('menu_item','sand-alcatra-cream','Cream cheese',0.03),('menu_item','sand-alcatra-cream','Embalagem sanduíche',1),
('menu_item','sand-frango-catupiry','Pão para sanduíches especiais',1),('menu_item','sand-frango-catupiry','Filé de frango',0.15),('menu_item','sand-frango-catupiry','Catupiry',0.03),('menu_item','sand-frango-catupiry','Embalagem sanduíche',1),
('menu_item','sand-porqueta','Pão para sanduíches especiais',1),('menu_item','sand-porqueta','Pernil / linguiça de pernil',0.15),('menu_item','sand-porqueta','Embalagem sanduíche',1),
('menu_item','sand-camarao-crispy','Pão para sanduíches especiais',1),('menu_item','sand-camarao-crispy','Camarão',0.12),('menu_item','sand-camarao-crispy','Farinha de rosca',0.03),('menu_item','sand-camarao-crispy','Óleo vegetal',0.03),('menu_item','sand-camarao-crispy','Embalagem sanduíche',1),
('menu_item','sand-peixe-tartaro','Pão para sanduíches especiais',1),('menu_item','sand-peixe-tartaro','Filé de peixe',0.13),('menu_item','sand-peixe-tartaro','Farinha de rosca',0.03),('menu_item','sand-peixe-tartaro','Molho tártaro',0.03),('menu_item','sand-peixe-tartaro','Embalagem sanduíche',1),
('menu_item','pastel-carne','Massa para pastel',1),('menu_item','pastel-carne','Carne moída bovina',0.08),('menu_item','pastel-carne','Óleo vegetal',0.02),('menu_item','pastel-carne','Embalagem pastel',1),
('menu_item','pastel-frango','Massa para pastel',1),('menu_item','pastel-frango','Filé de frango',0.08),('menu_item','pastel-frango','Óleo vegetal',0.02),('menu_item','pastel-frango','Embalagem pastel',1),
('menu_item','pastel-queijo','Massa para pastel',1),('menu_item','pastel-queijo','Muçarela',0.07),('menu_item','pastel-queijo','Óleo vegetal',0.02),('menu_item','pastel-queijo','Embalagem pastel',1),
('menu_item','pastel-pizza','Massa para pastel',1),('menu_item','pastel-pizza','Muçarela',0.05),('menu_item','pastel-pizza','Presunto',0.03),('menu_item','pastel-pizza','Tomate',0.02),('menu_item','pastel-pizza','Óleo vegetal',0.02),('menu_item','pastel-pizza','Embalagem pastel',1),
('menu_item','pastel-misto','Massa para pastel',1),('menu_item','pastel-misto','Muçarela',0.04),('menu_item','pastel-misto','Presunto',0.04),('menu_item','pastel-misto','Óleo vegetal',0.02),('menu_item','pastel-misto','Embalagem pastel',1),
('menu_item','pastel-camarao-cream','Massa para pastel',1),('menu_item','pastel-camarao-cream','Camarão',0.07),('menu_item','pastel-camarao-cream','Cream cheese',0.03),('menu_item','pastel-camarao-cream','Óleo vegetal',0.02),('menu_item','pastel-camarao-cream','Embalagem pastel',1),
('menu_item','pastel-frango-catupiry','Massa para pastel',1),('menu_item','pastel-frango-catupiry','Filé de frango',0.07),('menu_item','pastel-frango-catupiry','Catupiry',0.03),('menu_item','pastel-frango-catupiry','Óleo vegetal',0.02),('menu_item','pastel-frango-catupiry','Embalagem pastel',1),
('menu_item','pastel-sabores-pontal','Massa para pastel',1),('menu_item','pastel-sabores-pontal','Sururu',0.04),('menu_item','pastel-sabores-pontal','Massunim',0.04),('menu_item','pastel-sabores-pontal','Óleo vegetal',0.02),('menu_item','pastel-sabores-pontal','Embalagem pastel',1),
('menu_item','pastel-3-queijos','Massa para pastel',1),('menu_item','pastel-3-queijos','Muçarela',0.04),('menu_item','pastel-3-queijos','Queijo coalho',0.03),('menu_item','pastel-3-queijos','Cheddar',0.02),('menu_item','pastel-3-queijos','Óleo vegetal',0.02),('menu_item','pastel-3-queijos','Embalagem pastel',1),
('menu_item','pastel-costela','Massa para pastel',1),('menu_item','pastel-costela','Costela bovina',0.08),('menu_item','pastel-costela','Óleo vegetal',0.02),('menu_item','pastel-costela','Embalagem pastel',1),
('menu_item','pastel-galeto-queijo','Massa para pastel',1),('menu_item','pastel-galeto-queijo','Galeto',0.07),('menu_item','pastel-galeto-queijo','Muçarela',0.03),('menu_item','pastel-galeto-queijo','Óleo vegetal',0.02),('menu_item','pastel-galeto-queijo','Embalagem pastel',1),
('menu_item','pastel-vegetariano','Massa para pastel',1),('menu_item','pastel-vegetariano','Legumes variados',0.08),('menu_item','pastel-vegetariano','Óleo vegetal',0.02),('menu_item','pastel-vegetariano','Embalagem pastel',1),
('menu_item','sob-neapolitan','Sorvete de creme',0.12),('menu_item','sob-neapolitan','Chocolate para ganache',0.04),('menu_item','sob-neapolitan','Morangos em calda',0.06),('menu_item','sob-neapolitan','Embalagem sobremesa',1),
('menu_item','sob-canole','Massa para canole',1),('menu_item','sob-canole','Doce de leite',0.06),('menu_item','sob-canole','Sorvete de tapioca',0.08),('menu_item','sob-canole','Embalagem sobremesa',1),
('menu_item','sob-wander-brownie','Brownie',0.09),('menu_item','sob-wander-brownie','Chocolate para ganache',0.04),('menu_item','sob-wander-brownie','Sorvete de creme',0.08),('menu_item','sob-wander-brownie','Embalagem sobremesa',1),
('menu_item','sob-sweet','Bolo de rolo',0.09),('menu_item','sob-sweet','Sorvete de tapioca',0.08),('menu_item','sob-sweet','Embalagem sobremesa',1),
('menu_item','sob-cocada-brulee','Cocada base',0.09),('menu_item','sob-cocada-brulee','Açúcar',0.01),('menu_item','sob-cocada-brulee','Embalagem sobremesa',1),
('sandwich_extra','extra-hamburguer-120','Carne moída bovina',0.12),('sandwich_extra','extra-presunto','Presunto',0.03),('sandwich_extra','extra-mucarela','Muçarela',0.03),('sandwich_extra','extra-salsicha','Salsicha',0.05),('sandwich_extra','extra-cream-cheese','Cream cheese',0.03),('sandwich_extra','extra-queijo-coalho','Queijo coalho',0.05),('sandwich_extra','extra-ovo','Ovos',1),('sandwich_extra','extra-bacon','Bacon',0.03),('sandwich_extra','extra-batata-frita','Batata inglesa',0.15),('sandwich_extra','extra-batata-frita','Óleo vegetal',0.02),('sandwich_extra','extra-batata-palha','Batata palha',0.02)
) r(t,s,ing,q)
join public.ingredients i on i.name=r.ing
left join public.menu_items mi on r.t='menu_item' and mi.slug=r.s
left join public.menu_options mo on r.t='menu_option' and mo.slug=r.s
left join public.sandwich_extras se on r.t='sandwich_extra' and se.slug=r.s
where coalesce(mi.id,mo.id,se.id) is not null
on conflict (target_type,target_id,ingredient_id) do update set quantity=excluded.quantity;