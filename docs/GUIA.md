# Guía de uso

## Añadir y consultar

1. Selecciona la colección en el lateral y pulsa **Añadir artículo**.
2. Escribe el nombre y elige categoría. El formulario muestra sus campos específicos.
3. Completa los datos conocidos. Valor de mercado es tu estimación; precio de compra es lo que pagaste.
4. Añade notas, enlace y fotografías si quieres, y guarda.

Pulsa el nombre del artículo o **Ver ficha** para abrir los detalles. La tabla por categoría muestra sus campos específicos; la tabla general ofrece un detalle breve y la ficha contiene el resto.

El buscador también busca plataforma, personaje, material, notas y código. **Exportar CSV** descarga los resultados visibles, con sus campos configurados, respetando búsqueda y categoría. Los nombres repetidos pueden ser otras ediciones o ejemplares: no se eliminan duplicados automáticamente.

## Selección múltiple

Marca las casillas de uno o varios artículos. La casilla de la cabecera selecciona todos los resultados actuales.

- **Modificar:** marca qué campos aplicar a todos. Los demás se conservan. Con distintas categorías aparecen valoración y precio; si comparten categoría, también sus campos específicos. El grupo se guarda mediante una transacción: si falla un artículo, no se guarda ninguno.
- **Mover:** elige categoría y pulsa Mover. Los datos anteriores se conservan y se muestran los campos de destino.
- **Pasar a deseados:** lleva la selección a Por conseguir.
- **Borrar:** pide confirmación y elimina artículos e imágenes. No hay papelera; descarga una copia si necesitas restaurarlos.

También puedes editar o borrar desde cada fila.

## Categorías y campos

En **Categorías y campos**, añade o renombra categorías y configura sus campos. Pulsa **Guardar configuración** para aplicar.

| Tipo | Ejemplo |
| --- | --- |
| Texto | Plataforma, editorial, personaje |
| Número | Páginas o escala |
| Fecha | Fecha de edición |
| Lista | Estado: precintado, bueno, usado |
| Casilla | Firmado, completo |
| Enlace | Página del fabricante |

Las listas reciben opciones separadas por comas. Un campo eliminado se oculta, pero los valores existentes permanecen guardados. La aplicación no determina la autenticidad de una pieza ni distingue ediciones automáticamente.

## Fotografías

En la ficha, abre **Imágenes**. Sube varias y escribe una nota en cada una; pulsa **Guardar nota**. Pulsa una imagen para ampliarla. **Sustituir imagen** cambia su archivo conservando la nota. **Borrar** elimina solo esa imagen. La primera imagen guardada es la portada de tarjeta.

PNG, JPG y WebP; hasta 30 MB por imagen y sin límite de cantidad. El espacio y la memoria disponibles limitan en la práctica las colecciones muy grandes. El logo admite hasta 5 MB.

## Deseados

En **Por conseguir**, añade artículos con categoría, notas de tiendas, enlace, detalles e imágenes. También puedes elegir ese estado en cualquier formulario.

Al conseguirlo, pulsa **Ya lo tengo** o **Conseguido**, confirma la categoría, completa el precio y sus campos y pulsa **Incorporar a la colección**. Se actualiza el mismo registro con sus notas e imágenes. Su valor pasa a contar en el inventario.

Una selección múltiple de deseados abre el asistente uno por uno. Si lo cierras, los ya incorporados siguen guardados.

## Copias y restauración

En **Configuración → Datos y copias**, descarga un JSON completo y guárdalo donde prefieras. Restaurar crea otra colección con el sufijo **(restaurada)**. Si el archivo es inválido, se cancela sin dejar una colección parcial. No se sobrescribe la original.

Para copias de más de 80 MB, copia `data/` con todos los servidores detenidos. No se hacen copias programadas automáticamente.

## Problemas habituales

- **No aparece la web:** confirma que el servidor esté ejecutándose y abre la URL indicada. Con Iniciar.cmd, revisa `server-error.log`.
- **Puerto ocupado:** detén la otra instancia o cambia `PORT`.
- **No hay resultados:** borra la búsqueda y revisa categoría y estado de deseados.
- **Móvil sin conexión:** verifica la misma Wi-Fi, IP correcta, puerto indicado y acceso en el cortafuegos de red privada.
- **Cámara bloqueada:** usa HTTPS con certificado confiable o lectura desde foto; revisa permisos del navegador.
- **Código sin identificar:** rellena manualmente; puede faltar en el catálogo o haberse alcanzado su límite.
- **Cambios de otro dispositivo:** recarga para actualizar el inventario.
