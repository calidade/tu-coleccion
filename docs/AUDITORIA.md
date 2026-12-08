# Auditoría de la versión 1.0.0

Revisión realizada el 8 de diciembre de 2026 en Windows con Node.js 24.22.3. Es una revisión de desarrollo, no una certificación independiente de seguridad ni una garantía sobre todos los dispositivos.

## Comprobaciones automáticas

- Instalación con `npm ci --ignore-scripts` en una carpeta nueva, sin bases personales ni dependencias previas: correcta.
- Arranque y parada con los lanzadores de Windows en una carpeta de instalación vacía: correctos. La comprobación de disponibilidad usa 127.0.0.1 para evitar el retraso de resolución IPv6 de localhost.
- Sintaxis de servidor, base de datos, interfaz e importador: correcta.
- Pruebas de API en bases temporales: correctas. Cubren altas, edición, conversión de deseado a inventario, movimientos con conservación de datos, importes negativos, cero y vacíos, imágenes y notas, sustitución de imagen, exportación/restauración completa y borrado en cascada.
- Aislamiento entre colecciones y rechazo de eliminación de categorías ocupadas: correcto.
- Edición múltiple: se comprueba que un fallo no deja cambios parciales y que el valor cero se conserva.
- Restauración inválida: no deja una nueva colección parcial.
- Categorías propias, tipos de campo y preferencias visuales: persistencia comprobada.
- Acceso LAN con contraseña, rechazo de contraseña incorrecta, invalidación de sesiones tras reiniciar y persistencia de los artículos en disco: correctos.
- Rechazo de operaciones desde otro origen: comprobado.
- Auditoría de dependencias con el registro del gestor de paquetes: cero vulnerabilidades conocidas en las versiones resueltas durante la revisión. Esta situación puede cambiar; vuelve a ejecutar `npm audit` al actualizar.

## Revisión de interfaz

En navegador se recorrieron el asistente de base nueva desde cero, creación de categoría y campo personalizados, alta de un deseado, incorporación mediante asistente con precio, conservación de material y notas, cambio a tema claro y tamaño de fuente, y recarga para comprobar persistencia. No aparecieron errores de consola en ese recorrido.

Se revisaron las vistas de tabla, tarjetas y resumen. Se comprobó que las figuras no muestran idioma y que el resumen recalcula los totales desde los registros. Se inspeccionó el diseño en anchos de escritorio y móvil. La tabla puede desplazarse horizontalmente cuando tiene muchas columnas.

## Correcciones durante la revisión

- Creación de la carpeta de datos en el lanzador de instalaciones nuevas.
- Corrección de la comprobación de arranque del lanzador ante la resolución IPv6 de localhost.
- Transacción para ediciones múltiples.
- Limpieza de la base nueva si falla su restauración.
- Conservación del sufijo de una colección restaurada.
- Detalles genéricos en la vista general para campos creados por el usuario.
- Respeto del atributo `hidden` en formularios y controles.
- Sustitución del lector de Excel por una dependencia sin los avisos detectados en los lectores evaluados.
- Exclusión del repositorio de bases, Excel, claves y registros.

## Límites de la verificación

- No se ha realizado una prueba física con cada cámara de móvil ni con todos los formatos y calidades de código de barras. El lector está integrado; la cámara en directo requiere HTTPS o localhost. Hay alternativa mediante foto y entrada manual.
- Los catálogos externos son servicios de terceros: disponibilidad, exactitud y límites dependen de ellos. El guardado exige revisión del usuario y admite ficha manual.
- La configuración de CI incluye Windows y Linux; el resultado remoto de cada ejecución debe consultarse en Actions. Las pruebas locales descritas se hicieron en Windows.
- No se incluye sistema de usuarios con permisos independientes, sincronización en tiempo real, nube ni despliegue público. Está orientado a uso personal y red local.
- Las copias JSON tienen límite de 80 MB de petición. Para bases mayores hay que copiar `data/` con los servidores detenidos. No se ha hecho una prueba de carga con millones de registros o archivos extremadamente grandes.
- Los importes se expresan en euros. La interfaz actual está en español.

## Repetir las comprobaciones

```sh
npm ci
npm run check
npm test
npm audit
```

Para revisar manualmente el primer uso, define `DATA_DIR` como una carpeta nueva y abre la aplicación. No utilices datos personales para pruebas destructivas.
