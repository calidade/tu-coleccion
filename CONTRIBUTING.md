# Contribuir

Comunica errores con sistema, versión de Node, pasos, resultado esperado y observado. Usa datos de ejemplo; no adjuntes tu base real, contraseñas ni fotos privadas.

Instala con `npm ci` y ejecuta con `npm start`. Trabaja en una rama y ejecuta `npm run check`, `npm test` y `npm audit` antes de proponer cambios. Puedes formatear con `npx prettier --write` sobre los archivos modificados.

Los cambios de persistencia deben conservar compatibilidad o incluir una migración documentada, copia previa y pruebas de restauración. Añade pruebas de comportamiento, especialmente de transacciones y aislamiento. Describe el cambio y su validación en la pull request.
