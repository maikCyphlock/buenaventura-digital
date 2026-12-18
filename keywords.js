// Palabras relacionadas para el buscador. Cada línea es un grupo: buscar cualquiera
// de sus palabras encuentra los locales que tengan cualquier otra del mismo grupo
// (en su nombre, tipo, cocina de OSM o en "que_vende" del recorrido).
// Para agregar: escribe una palabra más en el grupo que corresponda, en minúsculas y sin tildes.
// Evita palabras muy generales ("comida", "tienda"): harían coincidir con todo.
window.BV_KEYWORDS = [
  // Comida
  'italian, italiana, italiano, pasta, pastas, pasticho, lasana, pizza, pizzas, pizzeria, espagueti, spaghetti, calzone, risotto',
  'sandwich, sanduche, sandwiches, sub, wrap, panini',
  'burger, hamburguesa, hamburguesas, perro caliente, perros calientes, hot dog, papas fritas',
  'cafe, coffee, cafeteria, capuchino, cappuccino, expreso, espresso, marroncito, latte, guayoyo',
  'dulce, dulces, dulceria, postre, postres, torta, tortas, pastel, pasteleria, reposteria, quesillo, golfeado, chocolate, galleta, galletas, confiteria, confectionery',
  'churro, churros, churreria',
  'pan, panaderia, bakery, cachito, cachitos, canilla, pan dulce',
  'helado, helados, heladeria, barquilla, ice cream',
  'arepa, arepas, arepera, empanada, empanadas, cachapa, pastelito, desayuno',
  'jugo, jugos, batido, batidos, merengada, smoothie, limonada',
  'sushi, japonesa, japanese, ramen',
  'chinese, china, chino, arroz chino, lumpia',
  'chicken, pollo, broaster, alitas',
  'seafood, mariscos, pescado, ceviche',
  // Moda y accesorios
  'ropa, clothes, camisa, franela, franelas, pantalon, pantalones, jean, jeans, vestido, vestidos, blusa, boutique',
  'zapato, zapatos, zapateria, calzado, shoes, sandalia, sandalias, cholas, tenis, botas',
  'maquillaje, makeup, cosmetico, cosmeticos, cosmetics, labial, belleza, beauty, skincare',
  'joya, joyas, joyeria, jewelry, anillo, cadena, zarcillos, pulsera, bisuteria',
  'reloj, relojes, relojeria, watches',
  'faja, fajas, lenceria, ropa interior, brasier',
  'perfume, perfumes, perfumeria, fragancia, colonia',
  // Tecnología
  'celular, celulares, telefono, telefonos, movil, smartphone, mobile phone, chip, recarga, recargas',
  'forro, forros, funda, fundas, cargador, cargadores, protector de pantalla, audifonos, cable, cornetas',
  'electronica, electronics, electrodomestico, tv, television, computadora, laptop',
  // Servicios
  'banco, bancos, bank, cajero, cajeros, atm, efectivo, transferencia',
  'farmacia, pharmacy, medicina, medicinas, medicamento, remedio, drogueria, vitaminas',
  'envio, envios, encomienda, encomiendas, courier, paquete, paqueteria',
  'cine, cinema, pelicula, peliculas, cartelera, cotufas',
  'barberia, barber, barbero, corte de pelo, peluqueria',
  'ferreteria, hardware, herramienta, herramientas, tornillos, pintura',
  'papeleria, libreria, utiles, cuaderno, cuadernos, agenda, agendas, copias, fotocopias, impresion, stationery',
  'regalo, regalos, gift, detalle, detalles, peluche',
  'taxi, taxis, transporte, carrera',
  'juguete, juguetes, jugueteria, toys'
].map(function(g){ return g.split(',').map(function(w){ return w.trim(); }); });
