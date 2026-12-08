# tu-coleccion

**Todo lo que coleccionas, en un mismo lugar.** Gestor web de colecciones personales con SQLite, campos personalizables, fotografías, deseados y lector de códigos de barras. Interfaz en español para ordenador y móvil. Los datos se guardan en tu equipo.

## Funciones

- Tabla a todo el ancho, búsqueda sin distinguir tildes, ordenación, tarjetas y totales por categoría.
- Altas, edición, borrado y movimientos; selección individual o múltiple y modificación de campos en bloque.
- Categorías con campos propios: texto, número, fecha, lista con opciones, casilla y enlace. Una figura no tiene por qué pedir idioma; un libro puede tener idioma o ISBN.
- Varias colecciones con un asistente de tres pasos. Cada una tiene su archivo SQLite independiente.
- Imágenes sin límite de cantidad, con nota, ampliación, sustitución y borrado individual.
- Lista **Por conseguir** con notas, enlaces y fotografías. **Ya lo tengo** abre un asistente para confirmar categoría, precio y datos, conservando las imágenes y notas.
- Nombre, logo, temas claro/oscuro, acento, paleta de colores y tamaño de letra configurables.
- Lectura de EAN, UPC o ISBN desde cámara, fotografía o entrada manual. Consultas externas opcionales.
- Exportación CSV y copias JSON completas con imágenes.

## Instalación desde cero

Necesitas **Node.js 24 o superior**, que incluye npm: [descargar Node.js](https://nodejs.org/). Git es opcional si descargas el ZIP.

```sh
git clone https://github.com/calidade/tu-coleccion.git
cd tu-coleccion
npm ci
npm start
```

Abre **http://localhost:3000**. No hace falta compilar, crear una cuenta ni instalar un servidor SQL.

Si prefieres ZIP: pulsa **Code → Download ZIP** en GitHub, extrae el archivo, abre una terminal en la carpeta que contiene `package.json` y ejecuta `npm ci` y `npm start`.

En Windows, después de instalar las dependencias, también puedes abrir **Iniciar.cmd** con doble clic. Abre el navegador y deja el servidor en segundo plano. **Detener.cmd** lo detiene. Si lo has arrancado con `npm start`, usa **Ctrl+C** en la terminal. No se inicia automáticamente al encender Windows.

El lanzador usa Node.js instalado y admite el runtime de Codex como alternativa, si existe. Linux y macOS usan los comandos npm.

## Crear una nueva base de datos

La primera ejecución crea una colección vacía con categorías iniciales: juegos, películas, música, guías, libros, figuras y otros, pósteres y cartas. Puedes adaptarlas o crear otra base:

1. Pulsa **Nueva colección** en la barra lateral.
2. Escribe su nombre y elige una plantilla o **Empezar desde cero**.
3. Añade categorías y los campos de cada una. Elige el tipo de campo; para listas, escribe opciones separadas por comas.
4. Revisa el resumen y pulsa **Crear colección**.

El selector lateral cambia entre bases. La nueva colección está vacía y no copia tus artículos. Sus categorías, imágenes y configuración son independientes.

Nombre, estado en colección/deseado, valor de mercado, precio de compra, código, enlace, notas e imágenes son campos comunes. **Valor de mercado** y **precio de compra** se guardan separados. Vacío significa desconocido; cero es un importe registrado.

## Configurar y usar

En **Configuración → Apariencia**, cambia el nombre visible, sube el logo (PNG, JPG o WebP), elige tema, acento y fuente de 14 a 24 px. En **Colores personalizados**, activa tu paleta para elegir fondo, paneles, superficies, bordes, texto, texto secundario y barra lateral. Desactívala para volver al tema.

En **Categorías y campos** puedes cambiar los nombres y los formularios. Antes de borrar una categoría con artículos, muévelos a otra. Quitar un campo de la configuración lo oculta; no destruye sus valores existentes.

La [guía completa](docs/GUIA.md) explica artículos, selección múltiple, deseados, fotos y copias.

## Acceder desde el móvil

El ordenador ejecuta el servidor y debe seguir encendido. Conecta móvil y ordenador a la misma Wi-Fi.

En Windows, abre **Movil.cmd**. Muestra las direcciones del equipo y la contraseña de esa sesión. Deja su ventana abierta, abre desde el móvil la dirección indicada con puerto **3001** e introduce la contraseña. Si Windows pide acceso de red, permite el acceso en tu red privada. Cierra la ventana para detener ese modo.

En otros sistemas:

```sh
npm run start:lan
```

Este comando usa el puerto 3000 si no defines `PORT` y muestra una contraseña generada. Abre `http://IP-DEL-ORDENADOR:3000` desde el móvil. Si el puerto está ocupado, detén la otra instancia o configura otro puerto.

Ambos modos comparten datos. Recarga la página para ver cambios de otro dispositivo. No se configura acceso desde Internet ni sincronización en la nube.

### Códigos de barras

Pulsa **Escanear** y elige cámara, foto o escribe el código. Un lector USB puede escribirlo en ese mismo campo.

- **Cámara en directo:** los navegadores requieren HTTPS o localhost. En un móvil, la IP de tu ordenador por HTTP no cumple ese requisito.
- **Foto del código:** permite tomar o seleccionar una foto también por HTTP en tu red local. Incluye el código completo y bien enfocado.
- **Identificación:** primero busca en tu base. Si activas las consultas externas en Configuración, envía el ISBN a [Open Library](https://openlibrary.org/dev/docs/api/books) y otros códigos a [UPCitemdb](https://www.upcitemdb.com/wp/docs/main/development/plan/). Puede devolver título y descripción. Los proveedores aplican límites y no garantizan la edición, plataforma o idioma concretos. **Revisa la ficha antes de guardar.**

Sin coincidencia o si falla el catálogo, puedes completar una ficha manual con el código ya incluido. No se descargan imágenes externas automáticamente.

La cámara desde móvil mediante HTTPS admite `TLS_CERT` y `TLS_KEY` con un certificado válido y confiable para el dispositivo. Consulta [Configuración técnica](docs/CONFIGURACION.md). El proyecto funciona sin HTTPS usando la lectura desde foto. No se ha certificado la cámara en todos los modelos de teléfono.

## Datos y copias

Las bases SQLite están en `data/`, una por colección. Las fotografías se guardan dentro de la base. El navegador solo recuerda la colección seleccionada y el modo de vista.

En **Configuración → Datos y copias**, descarga un JSON completo. Restaurarlo crea otra base sin sobrescribir la actual. El límite de petición JSON es de 80 MB. Para colecciones mayores, detén todos los servidores y copia `data/` completa. Detén también el modo móvil: SQLite usa archivos WAL mientras está abierto.

CSV permite consultar los resultados en Excel, pero no restaura imágenes ni configuración. No hay límite de cantidad de fotos; cada archivo admite hasta 30 MB y el tamaño total depende del disco y la memoria disponibles. El logo admite hasta 5 MB.

**El repositorio no incluye ninguna colección personal.** `.gitignore` excluye datos, Excel, dependencias, registros y claves.

## Importar un Excel de Final Fantasy

Se incluye un importador adaptado a `Juegos&Peliculas&Música`, `Guias&Libros`, `Figuras&Otros`, `Posters`, `Cartas` y `Que me falta por conseguir`:

```sh
node scripts/import-excel.js "ruta/a/coleccion.xlsx"
```

Crea una colección nueva cada vez y no modifica el Excel. Conserva duplicados, importes vacíos y procedencia por hoja/fila. Interpreta importes como valor de mercado; no inventa precio de compra, estado ni imágenes. Omite las hojas de resumen y calcula los totales desde las filas. No es un importador universal: para estructuras diferentes, usa el asistente o adapta el script.

## Desarrollo y comprobaciones

```sh
npm run check
npm test
npm audit
```

Las pruebas usan bases temporales, sin modificar tus datos. La configuración de CI ejecuta las comprobaciones en Windows y Linux. El [informe de auditoría](docs/AUDITORIA.md) detalla lo revisado y sus límites.

| Ruta | Función |
| --- | --- |
| `server.js` | Servidor Express, API, acceso en red y catálogos |
| `db.js` | Esquema SQLite, transacciones y plantilla de categorías |
| `public/` | Interfaz HTML, CSS y JavaScript, sin compilación |
| `scripts/import-excel.js` | Importador de Excel |
| `test/` | Pruebas de integración |
| `docs/` | Guías y auditoría |

Variables opcionales: `PORT`, `DATA_DIR`, `COLLECTION_PASSWORD`, `TLS_CERT`, `TLS_KEY`. Ejemplos en [Configuración](docs/CONFIGURACION.md).

Está orientado al uso personal. El modo normal solo escucha en tu equipo; el modo LAN exige contraseña. Todas las personas con la contraseña tienen acceso de edición a todas las colecciones del servidor. No hay permisos por usuario, sincronización automática ni alojamiento público incluido. GitHub Pages por sí solo no ejecuta este servidor ni SQLite.

## Contribuir y licencia

Comunica errores o propuestas en [Issues](https://github.com/calidade/tu-coleccion/issues). Revisa [CONTRIBUTING.md](CONTRIBUTING.md) para enviar cambios. Código bajo [licencia MIT](LICENSE). Tus colecciones y fotografías no se publican junto al programa.
