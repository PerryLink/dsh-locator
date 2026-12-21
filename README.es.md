<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-locator/main/docs/assets/dsh-locator-hero-en-dark.svg">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-locator/main/docs/assets/dsh-locator-hero-en-light.svg" width="100%" alt="dsh-locator 0.24.8: busca por nombre cuando recuerdas el nombre y por contenido cuando recuerdas la frase; cinco herramientas de lectura por defecto (locator_find, locator_read y locator_status residentes; locator_resolve y locator_cite con carga diferida) y herramientas administrativas solo con enableAdminTools: true">
</picture>

# 🔎 dsh-locator

Versión actual: `0.24.8`.

**Busca por nombre cuando recuerdas el nombre y por contenido cuando recuerdas la frase; después abre el archivo o vuelve a la conversación.**

Búsqueda de archivos en todo el disco para [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) con su **propio** índice: sin instalar Everything, sin `es.exe`, con las mismas herramientas y el mismo panel en Windows, macOS y Linux.

Última verificación: DeepSeek Harness `dsh-v0.3.0-rc.4` (perfil Web en vivo en Linux/WSL; checkout de DSH HEAD `9e7a0955`, rc.4 + commits de master; 2026-12-19).

[![npm version](https://img.shields.io/npm/v/dsh-locator)](https://www.npmjs.com/package/dsh-locator)
[![npm downloads](https://img.shields.io/npm/dm/dsh-locator)](https://www.npmjs.com/package/dsh-locator)
[![CI](https://github.com/PerryLink/dsh-locator/actions/workflows/ci.yml/badge.svg)](https://github.com/PerryLink/dsh-locator/actions/workflows/ci.yml)
[![version](https://img.shields.io/github/v/tag/PerryLink/dsh-locator?label=version)](https://github.com/PerryLink/dsh-locator/releases)
[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%5E22.19%20%7C%7C%20%3E%3D24-brightgreen.svg)](#versión-y-compatibilidad)

[简体中文](README.md) · [English](README.en.md) · [Español](README.es.md) · [Português](README.pt.md) · [हिन्दी](README.hi.md)

```sh
# npm (0.23.x–0.24.6 nunca se publicaron en npm; 0.24.8 es la primera versión en npm después de 0.22.3)
dsh plugin --profile web add dsh-locator@0.24.8

# o el tarball del GitHub Release (los activos de v0.24.6 están reemplazados)
curl -L -o dsh-locator-0.24.7.tgz https://github.com/PerryLink/dsh-locator/releases/download/v0.24.8/dsh-locator-0.24.7.tgz
dsh plugin --profile web add ./dsh-locator-0.24.7.tgz
```

</div>

> Repositorio oficial: [GitHub `PerryLink/dsh-locator`](https://github.com/PerryLink/dsh-locator); Gitee y GitCode son espejos sincronizados y GitHub es la fuente de verdad. Parte de la [familia de plugins DSH](https://github.com/PerryLink) (Apache-2.0) y listado en [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin).

Esta página es un resumen; la documentación completa está en inglés en `docs/` (instalación, configuración, contrato de agentes, CLI/MCP, rendimiento y solución de problemas).

## De un vistazo

| Capacidad | Cómo se usa |
|---|---|
| Nombre / ruta de archivo | `locator_find` (`mode: 'name'` o `'auto'`), o el modo por defecto del panel |
| Contenido de archivos | `locator_find` (`mode: 'body'`/`'auto'`), o el ámbito **Contenido** del panel |
| Mensajes de sesiones DSH | Las mismas herramientas; los aciertos llevan `sessionId`/`messageId`/`eventRef` y el panel vuelve a la conversación |
| Símbolos de código | `locator_find` (`mode: 'symbol'`/`'auto'`); con `legacyTools: true`, también `locator_outline`/`locator_repo_map` |
| Acceso programático | HTTP de solo lectura `/dsh-locator/v1/*`, CLI `dsh-locator` y `dsh-locator-mcp` |

El índice es local: sin llamadas de red, sin telemetría, sin subidas; el plugin nunca modifica, mueve ni borra los archivos indexados.

<a id="superficie-de-agentes"></a>
<a id="la-superficie-de-agentes-31-0232"></a>

## Superficie de agentes: 5 herramientas de lectura por defecto

Por defecto se registran cinco herramientas de lectura: `locator_find`, `locator_read` y `locator_status` son declaraciones residentes; `locator_resolve` y `locator_cite` se registran por defecto con carga diferida (`deferLoading`). `locator_admin` y `capability_*` solo se registran si el perfil activa `enableAdminTools: true` (`locator_admin` queda diferida).

| Herramienta | Por defecto | Residente / diferida | Función |
|---|---|---|---|
| `locator_find` | sí | residente | Única entrada de búsqueda: `mode auto\|name\|body\|symbol`, `kinds[]`, `where{}`, `scope`, `cursor`, `detail`, `count`, `includeArchived`; `auto` fusiona nombre/cuerpo/símbolos y deduplica |
| `locator_read` | sí | residente | Lee `ref` / `refs[]` / `path` como `meta`, `excerpt` o `quote` |
| `locator_status` | sí | residente | Estado de índice/contenido; `brief` por defecto, con el aviso del motor |
| `locator_resolve` | sí | diferida (`deferLoading`) | Resuelve una referencia de símbolo o archivo y devuelve metadatos, frescura, permisos y estado |
| `locator_cite` | sí | diferida (`deferLoading`) | Genera un sobre de cita para una o varias referencias |
| `locator_admin` | no (`enableAdminTools: true`) | diferida (`deferLoading`) | `rebuild`, `reindex`, `export` |
| `capability_search` / `capability_preflight` | no (`enableAdminTools: true`) | — (se registran con la opción admin) | Adaptadores de descubrimiento de herramientas y habilidades; no indexan archivos |

- Un solo sobre (`apiVersion 2026-11`) con 12 códigos de error cerrados, cursores opacos y presupuestos por llamada.
- Las herramientas antiguas de lectura (`locator_search`, `locator_outline`, `locator_symbol`, `locator_repo_map`) **ya no se registran** por defecto; se restauran con `legacyTools: true` en el perfil. `locator_resolve` y `locator_cite` no son antiguas: se registran por defecto, con carga diferida.
- Las herramientas administrativas (`locator_admin`, `capability_*` y las antiguas `locator_rebuild`/`locator_reindex`/`locator_export`/`locator_explore`, que también exigen `legacyTools: true`) no se registran por defecto; actívelas con `enableAdminTools: true` (`locator_admin` queda diferida).
- Contrato completo: [docs/agent.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/agent.md).

## Instalación rápida

```sh
# npm (0.23.x–0.24.6 nunca se publicaron en npm; 0.24.8 es la primera versión en npm después de 0.22.3)
dsh plugin --profile web add dsh-locator@0.24.8

# o el tarball del GitHub Release (los activos de v0.24.6 están reemplazados)
curl -L -o dsh-locator-0.24.7.tgz https://github.com/PerryLink/dsh-locator/releases/download/v0.24.8/dsh-locator-0.24.7.tgz
dsh plugin --profile web add ./dsh-locator-0.24.7.tgz
```

- Fija la versión exacta el día del lanzamiento: `@latest` puede resolver a la versión anterior con `minimumReleaseAge` o un espejo npm retrasado; usa `dsh-locator@0.24.8` en npm, o el tarball `v0.24.8` de arriba si trabajas sin conexión o un espejo va atrasado.
- `0.23.x`–`0.24.6` nunca se publicaron en npm; **`0.24.8` es la primera versión en npm después de `0.22.3`**. Los activos del GitHub Release `v0.24.6`, publicado fuera del flujo de trabajo de release (sus motores de macOS eran respaldos kqueue con `CGO_ENABLED=0`, no release-grade), quedan reemplazados por los activos de `v0.24.8` construidos a partir del tag por el flujo de trabajo de release; el release `v0.24.6` se conserva y queda marcado como superseded.
- Otras vías (GitHub main, tarball del GitHub Release con `sha256sums.txt`, desde el código fuente) y la lista de verificación están en [docs/install.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/install.md).
- Tras instalar en un perfil Web en ejecución, recarga la página (`F5`). Los perfiles headless/TUI solo reciben las herramientas.
- Desinstalar no borra el directorio de estado (es una caché): [docs/troubleshooting.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/troubleshooting.md#uninstall-residue).

## Primera ejecución

| Plataforma | Directorio de estado por defecto |
|---|---|
| Windows | `%LOCALAPPDATA%\dsh-locator` |
| macOS | `~/Library/Application Support/dsh-locator` |
| Linux | `$XDG_CACHE_HOME/dsh-locator` o `~/.cache/dsh-locator` |

La búsqueda responde durante el primer escaneo (resultados parciales con `indexing: true`). El índice de contenido es perezoso: la primera búsqueda de contenido inicia la construcción, que en un directorio personal grande tarda aproximadamente **4–5 minutos** y puede ocupar **varios GB** (unas 3× el presupuesto de cuerpos).

## Rendimiento y recursos

Medición más reciente (0.21.1/0.22.x, 2026-11-21/22; 0.23.2 no cambia las rutas de consulta): instantánea de nombres de **35 MB** para 0,48 M de entradas; consultas de nombre habituales **10,7 ms / 6,0 ms**; cobertura de contenido **99,9%**; `content.db` de **5,45 GB** para 1,74 GB de cuerpos. Declaraciones residentes (`locator_find`/`locator_read`/`locator_status`): **4.408 B** (límite de CI ≤4.500 B, que cubre solo estas tres; medición 0.23.0; 0.22: 4.136 B); `locator_resolve` y `locator_cite` se registran por defecto con carga diferida y quedan fuera de ese presupuesto; con `legacyTools: false` el total baja a unos **21 KB** (0.22: 54.764 B).

Tablas, método y comandos de reproducción: [docs/performance.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/performance.md).

## Configuración esencial

```yaml
- id: dsh-locator
  name: dsh-locator
  config:
    roots: ['/home/me/Documents', '/home/me/notes']
    contentMaxTotalBytes: 2000000000
    legacyTools: false
    enableAdminTools: false
```

`roots`, `contentIndex`, `contentMaxTotalBytes`, `contentMaxFiles`, `notIndexed`/`notSearchable`/`notReadable`, `legacyTools`, `enableAdminTools` y `stateDir` son las claves más usadas; todas están en [docs/config.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/config.md).

## Panel y solución de problemas

`Ctrl+Shift+F` abre el panel (rutas same-origin: `search`, `content`, `content/rebuild`, `combined`, `status`, `reveal`, `open`, `capabilities`, y las nuevas `/v1/find|read|status`). `Ctrl+F` abre la barra de búsqueda dentro de la conversación.

Los problemas más comunes (perfil restablecido, bloqueo del ejecutable en Windows al actualizar, `@latest` antiguo por `minimumReleaseAge`, residuo del directorio de estado, primera construcción lenta) están resueltos paso a paso en [docs/troubleshooting.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/troubleshooting.md) y [docs/upgrade.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/upgrade.md). Para un diagnóstico de solo lectura ejecuta `node scripts/doctor.mjs --print-restore` desde el directorio del plugin: imprime comandos de recuperación y nunca modifica el perfil; los últimos arranques correctos quedan registrados en `stateDir/last-good-profile.json` (más dos rotaciones).

## Limitaciones

- **Autorización de reveal/open y su ventana residual.** La autorización resuelve raíces y objetivo con `realpath`; la ruta de open usa además `O_NOFOLLOW` más verificación de inodo/dispositivo, y reveal vuelve a canonicalizar antes de lanzar el proceso. El gestor de archivos/abridor predeterminado de la plataforma sigue resolviendo la ruta final por sí mismo, dejando una pequeña ventana residual ante un reemplazo concurrente adversarial.
- **Las comprobaciones de frescura de URL (solo con `urlFreshness: true`) tienen protección SSRF.** El objetivo y cada salto de redirección deben resolverse solo a direcciones públicas; loopback/private/link-local/multicast/reservadas se rechazan por defecto (`url-blocked-address`). Sigue existiendo una ventana teórica de DNS rebinding entre nuestra comprobación DNS y la resolución del fetch; mantén la opción desactivada en entornos de alta sensibilidad.
- La búsqueda de contenido cubre archivos de texto, documentos extraídos (PDF/Word/Excel/PowerPoint/EPUB, activados por defecto) y registros de sesión de DSH. **Las imágenes no se extraen como texto** salvo que se configure un comando OCR explícito (`ocrCommand`), y los PDF sin capa de texto solo usan ese hook.
- El presupuesto de contenido se consume por antigüedad del archivo, no por importancia; los archivos que superan el límite no son buscables (`truncated` es true).
- El índice cubre las raíces configuradas; no es un controlador del sistema de archivos.
- Linux inotify vigila un descriptor por directorio; un directorio personal con cientos de miles de directorios puede superar el límite del kernel. El plugin informa del aviso y la instantánea sigue siendo utilizable.
- Las escrituras de WSL en `/mnt/c` pueden no generar notificaciones en Windows; reconstruye esas raíces explícitamente o confía en la actualización más lenta de raíces no vigiladas.
- Los recursos de red solo se escanean si son accesibles como directorios normales; no hay un flujo de cambios específico para SMB.
- El contenido de las sesiones proviene de registros locales; los mensajes que aún no se han volcado a disco no son buscables.
- Dos procesos DSH que comparten un `stateDir` están protegidos contra corrupción por un bloqueo del motor, pero deberían usar directorios de estado separados.
- macOS usa FSEvents en los binarios publicados; una compilación con `CGO_ENABLED=0` recurre a kqueue, limitado a 4.096 directorios.
- La regex de contenido **no** se ejecuta intencionadamente sobre todo el corpus (la barra de búsqueda en conversación admite regex); el panel pausa el grupo de contenido en modo regex.

## Seguridad y privacidad

- Índice local: sin red, sin telemetría, sin subidas; nunca modifica los archivos indexados.
- El directorio de estado se crea `0700` y los archivos `0600` en POSIX (en Windows se aplican las ACL del perfil).
- `notReadable` es una barrera de lectura estricta: `locator_read`/`locator_resolve`/`locator_cite` responden `scope-denied` sin devolver bytes.
- CLI y MCP son de solo lectura por construcción; `locator_admin` nunca se expone por MCP.

## Versión y compatibilidad

- Node `^22.19.0 || >=24.9.0`; DSH `>=0.2.1-rc.2 <0.3.0 || >=0.2.2-0 <0.3.0 || >=0.2.3-0 <0.3.0-0 || >=0.3.0-0 <0.4.0-0` (consulta `engines` en `package.json`).
- Registro de cambios: [CHANGELOG.md](CHANGELOG.md); las notas de actualización se mantienen en inglés y chino en la página principal del README.

## Licencia

Apache-2.0.
