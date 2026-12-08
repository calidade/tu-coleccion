# Configuración técnica

Node.js 24 o superior. SQLite viene incluido en Node. Instala las versiones fijadas con `npm ci`. Los datos se guardan por defecto en `data/` del proyecto, independientemente de dónde invoques `server.js`.

| Variable | Predeterminado | Uso |
| --- | --- | --- |
| `PORT` | `3000` | Puerto |
| `DATA_DIR` | `data/` del proyecto | Ruta de bases; se recomienda ruta absoluta |
| `COLLECTION_PASSWORD` | Vacía en local; aleatoria en LAN | Contraseña de acceso |
| `TLS_CERT` | Sin configurar | Ruta del certificado HTTPS PEM |
| `TLS_KEY` | Sin configurar | Ruta de clave privada PEM |

No se lee `.env` automáticamente. Define variables en tu terminal o gestor de procesos. No guardes contraseñas ni claves en el repositorio.

En PowerShell:

```powershell
$env:PORT = '3001'
$env:DATA_DIR = 'D:\MisColecciones'
npm run start:lan
```

En Linux o macOS:

```sh
PORT=3001 DATA_DIR="$HOME/MisColecciones" npm run start:lan
```

La contraseña generada aparece en la terminal LAN. Define `COLLECTION_PASSWORD` antes de iniciar para usar una fija. El inicio de sesión usa cookie HttpOnly y SameSite. Las sesiones se invalidan al reiniciar. Todas comparten los mismos permisos.

## HTTPS

Proporciona certificado y clave conjuntamente:

```powershell
$env:TLS_CERT = 'C:\certificados\coleccion.pem'
$env:TLS_KEY = 'C:\certificados\coleccion-key.pem'
$env:PORT = '3443'
npm run start:lan
```

Abre `https://NOMBRE-DEL-CERTIFICADO:3443` en un dispositivo que confíe en el certificado. Debe incluir el nombre o IP utilizados. No se generan ni se instalan certificados automáticamente. Los accesos Iniciar.cmd y Detener.cmd están diseñados para HTTP predeterminado; para HTTPS usa la terminal.

No se incluye configuración de proxy inverso. Si lo introduces, adapta la comprobación de origen y confianza del proxy para tu despliegue. No desactives la comprobación de origen. La distribución está orientada al uso local y red doméstica.

## Actualizar

1. Descarga una copia desde la interfaz.
2. Detén el servidor local y móvil.
3. Actualiza con `git pull` o sustituyendo el código y conservando `data/`.
4. Ejecuta `npm ci` y `npm test`.
5. Inicia de nuevo.

Esta versión usa el primer esquema de datos. Consulta las notas de compatibilidad antes de futuras actualizaciones. No sustituyas `data/` por la carpeta de otra instalación.
