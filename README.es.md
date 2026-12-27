# dsh-locator

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[简体中文](README.md) · [English](README.en.md) · [Português](README.pt.md) · [हिन्दी](README.hi.md)

<!-- automd:compat -->
DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` · Node `>=24.9.0 <25 || >=26.13.1` · Cross-platform local disk index (Windows / macOS / Linux)
<!-- automd:compat -->

<!-- automd:npm-downloads -->
> Descargas acumuladas en npm: **17,856** (2026-11-09 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-11-09:2026-12-21/dsh-locator); conteo bruto de npm incl. CI/espejos/bots)
<!-- /automd:npm-downloads -->

## Descripción general

`dsh-locator` ofrece búsqueda de archivos y sesiones en todo el disco en milisegundos para [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) mediante su propio motor de indexación Go integrado (`indexd`). No requiere Everything ni `es.exe`, y proporciona un índice unificado de nombres de archivo, búsqueda de texto completo del contenido, búsqueda de sesiones DSH, superficie de herramientas para Agentes y panel web superpuesto (`Ctrl+Shift+F`) en Windows, macOS y Linux.

- **Recuerda el nombre del archivo, no la carpeta**: consulta un índice local persistente de nombres y rutas en lugar de recorrer repetidamente espacios de trabajo con `glob` o `grep`.
- **Recuerda una frase, no el archivo ni la conversación**: la búsqueda de texto completo en el contenido y la consulta de registros de sesiones DSH comparten las mismas herramientas y el mismo formato de respuesta para que puedas abrir el archivo o saltar directamente a la conversación.
- **Autónomo y sin conexión**: incluye binarios precompilados de `indexd` para seis objetivos SO/arquitectura y analizadores locales de documentos con cero dependencia de servicios externos.

![dsh-locator search flow](docs/assets/dsh-locator-flow-v5-light.svg)

## Inicio rápido

Instala mediante la CLI de DSH en tu perfil Web:

```sh
dsh plugin --profile web add dsh-locator
```

O descarga un archivo tarball de lanzamiento desde [GitHub Releases](https://github.com/PerryLink/dsh-locator/releases) e instálalo sin conexión:

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

Una vez iniciado DSH Web, pulsa `Ctrl+Shift+F` para abrir la superposición de búsqueda o pide a un Agente que localice archivos y fragmentos de sesión con `locator_find` y `locator_read`. Consulta [docs/install.md](docs/install.md) para ver todos los detalles de instalación.

## Capacidades principales

| Capacidad | Descripción | Punto de entrada |
|---|---|---|
| Búsqueda de nombres y rutas | Sintaxis de consulta estilo Everything (extensiones, rutas, regex, tamaño, mtime) con respuesta en milisegundos | `locator_find` (`mode: 'name'` / `'auto'`) o modo predeterminado del panel web |
| Búsqueda de texto completo en contenido | Índice FTS local para código, Markdown, PDF, DOCX y documentos de texto (indexación diferida activada por defecto) | `locator_find` (`mode: 'body'` / `'auto'`) o ámbito **Content** del panel web |
| Búsqueda de sesiones DSH | Busca conversaciones pasadas de DSH con anclas `sessionId` / `messageId` / `eventRef` | Mismas herramientas `locator_find` y `locator_read` |
| Lectura de precisión y citas | Lee rangos de líneas específicos y produce referencias canónicas de archivo/sesión | `locator_read`, `locator_resolve`, `locator_cite` |
| Superposición web y búsqueda en sesión | Panel global de búsqueda `Ctrl+Shift+F` y barra de búsqueda en sesión `Ctrl+F` | Ranura `shell.overlay` de DSH Web |
| CLI independiente y servidor MCP | Reutiliza el mismo índice local desde scripts de terminal o clientes MCP externos | `dsh-locator`, `dsh-locator-mcp` |

## Cómo funciona

`dsh-locator` combina un host de complemento TypeScript/Node con un demonio Go integrado (`indexd`) compilado para `linux`, `win32` y `darwin` tanto en `x64` como en `arm64`. Al arrancar, el complemento lanza el binario `indexd` del host, construye un índice persistente de nombres de archivo y un índice diferido de texto completo bajo las raíces configuradas (`roots`), y los mantiene actualizados mediante observadores nativos del sistema operativo (`inotify` en Linux, `FSEvents` en macOS, observadores de directorios y `USN` opcional en Windows).

![dsh-locator architecture](docs/assets/architecture.svg)

Todas las herramientas de Agente y las rutas HTTP del mismo origen hablan el sobre unificado `apiVersion 2026-11`. Por defecto solo se registra una superficie compacta de solo lectura para que el presupuesto de prompt residente permanezca en 4,408 B (compuerta CI `<= 4,500 B`). Consulta [docs/performance.md](docs/performance.md) para ver pruebas de rendimiento y perfiles de recursos.

## Comandos, herramientas e interfaz

### Superficie de herramientas de Agente (5 herramientas de lectura por defecto)

| Herramienta | Modo de carga | Propósito |
|---|---|---|
| `locator_find` | Residente | Búsqueda unificada de nombres de archivo, contenido de archivos y sesiones DSH (`mode: 'auto' \| 'name' \| 'body'`) |
| `locator_read` | Residente | Lee fragmentos de archivo o extractos de sesión coincidentes por rango de líneas o ancla |
| `locator_status` | Residente | Informa el estado del índice, raíces activas, conteos de documentos y diagnósticos |
| `locator_resolve` | `deferLoading` | Resuelve rutas o referencias ambiguas en rutas canónicas y metadatos |
| `locator_cite` | `deferLoading` | Emite identificadores estructurados de cita para coincidencias verificadas de archivo o sesión |

Las herramientas administrativas (`locator_admin`, `capability_search`, `capability_preflight`) no se registran por defecto salvo que se configure `enableAdminTools: true`. Los nombres de herramientas heredados (`locator_search`, `locator_outline`, `locator_symbol`, `locator_repo_map`, etc.) no se registran salvo que se configure `legacyTools: true`. Los esquemas completos están documentados en [docs/agent.md](docs/agent.md).

### Interfaz Web y rutas HTTP del mismo origen

- **Atajos**: `Ctrl+Shift+F` abre la superposición global de búsqueda (`shell.overlay`); `Ctrl+F` abre la barra de búsqueda dentro de la sesión.
- **Rutas HTTP**: `POST /dsh-locator/v1/find`, `POST /dsh-locator/v1/read` y `POST /dsh-locator/v1/status` (solo archivos; las rutas heredadas `/content*` están obsoletas para su eliminación en `0.25.0`).

### Binarios CLI y MCP

- `dsh-locator`: utilidad de línea de comandos para búsqueda y estado.
- `dsh-locator-mcp`: servidor MCP local que habla MCP `2025-11-25` (`--api=2026-11`); consulta `examples/mcp/claude.json` y [docs/cli-mcp.md](docs/cli-mcp.md).

## Configuración

Configura las opciones habituales en `cordis.patch.yml` de DSH o en la interfaz de ajustes del complemento (referencia completa en [docs/config.md](docs/config.md)):

| Clave | Valor por defecto | Descripción |
|---|---|---|
| `roots` | Directorio personal del usuario (`$HOME`) | Directorios raíz a indexar |
| `contentIndex` | `true` | Habilitar la indexación local de texto completo del contenido |
| `contentLazy` | `true` | Construir el índice de contenido de forma diferida para mantener un arranque inicial rápido |
| `contentMaxTotalBytes` | `1600000000` | Límite total de bytes para el índice de contenido (~1.6 GB) |
| `contentMaxFiles` | `200000` | Número máximo de archivos en el índice de contenido |
| `contentMaxSessions` | `1000` | Número máximo de sesiones DSH indexadas |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | Reglas de exclusión en tres niveles; `notReadable` impone una valla estricta de lectura devolviendo `scope-denied` |
| `stateDir` | Directorio de caché de la plataforma | Almacenamiento de índices y estado (`%LOCALAPPDATA%\dsh-locator` en Windows, `~/Library/Application Support/dsh-locator` en macOS, `~/.cache/dsh-locator` en Linux) |
| `resourcePreset` | `'balanced'` | Preajuste de uso de recursos |
| `windowsUsn` | `false` | Habilitar aceleración mediante diario NTFS USN en Windows |
| `enableAdminTools` | `false` | Exponer herramientas administrativas y de pre-verificación a los Agentes |
| `legacyTools` | `false` | Registrar nombres de herramientas de compatibilidad heredados |

## Límites de seguridad, permisos y limitaciones conocidas

- **Índice local sin conexión**: cero telemetría y cero cargas de archivos; en sistemas POSIX, `stateDir` y los archivos de estado usan por defecto permisos `0700` / `0600`.
- **Endurecimiento de rutas y enlaces simbólicos**: las operaciones de apertura y localización verifican `realpath`, `O_NOFOLLOW` e identidad de inodo/dispositivo, mientras que `notReadable` impone una valla estricta `scope-denied` en todas las rutas de lectura. Pasar una ruta al abridor del sistema operativo conserva una estrecha ventana TOCTOU.
- **Comprobación opcional de frescura de URL**: si se habilita manualmente `urlFreshness: true`, las protecciones SSRF integradas bloquean direcciones privadas, loopback, link-local y multicast, aunque persiste una ventana teórica de DNS rebinding; mantenlo desactivado en entornos sensibles.
- **Limitaciones conocidas**: las imágenes no pasan por OCR salvo que se configure `ocrCommand`; los montajes WSL bajo `/mnt/c` pueden perder notificaciones de archivos del lado de Windows; los observadores en Linux están limitados por descriptores `inotify`; las compilaciones de desarrollo en macOS con `CGO_ENABLED=0` recurren a `kqueue` (límite de 4,096 directorios; las compilaciones de lanzamiento compilan `FSEvents` con cgo en macOS).

## Compatibilidad

| Requisito | Rango compatible |
|---|---|
| DeepSeek Harness | `>=0.4.0-rc.1 <0.5.0-0` |
| Node.js | `>=24.9.0 <25 || >=26.13.1` |
| Plataformas y arquitecturas | Windows / macOS / Linux (`x64` y `arm64`, binarios `indexd` incluidos) |
| Gestor de paquetes (desde código fuente) | `pnpm@12.16.1` |

Las notas de actualización y migración están documentadas en [docs/upgrade.md](docs/upgrade.md).

## Extensiones y uso avanzado

- **Integración MCP externa**: expón tu índice de disco local a clientes MCP externos mediante `dsh-locator-mcp --api=2026-11`; consulta [docs/cli-mcp.md](docs/cli-mcp.md).
- **Diagnóstico y evaluación**: ejecuta `pnpm run doctor` para diagnósticos de entorno o `pnpm run eval:ai` para evaluar la calidad de recuperación.
- **Ajuste de recursos**: ajusta `resourcePreset`, `contentMaxTotalBytes` y `notIndexed` en monorrepositorios muy grandes o equipos con poca RAM; consulta [docs/performance.md](docs/performance.md).

## Preguntas frecuentes

**¿Necesito instalar Everything o `es.exe`?**
No. `dsh-locator` incluye su propio motor Go multiplataforma (`indexd`) y funciona listo para usar en Windows, macOS y Linux.

**¿Por qué los Agentes solo ven 5 herramientas por defecto y dónde está `locator_search`?**
Para mantener compacto el presupuesto de prompt residente y unificar el sobre de respuesta, por defecto solo se registran 3 herramientas de lectura residentes y 2 diferidas. Configura `legacyTools: true` si un flujo de trabajo existente aún depende de nombres heredados.

**¿Cómo diagnostico una indexación detenida o límites de observadores?**
Inspecciona `locator_status` o ejecuta `pnpm run doctor`, y luego consulta [docs/troubleshooting.md](docs/troubleshooting.md) para orientación específica por plataforma, como límites `inotify` en Linux u observadores entre sistemas de archivos en WSL.

## Ecosistema e interoperabilidad

`dsh-locator` forma parte de la [familia de complementos PerryLink DSH](https://github.com/PerryLink) y figura en [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin). Se combina de forma natural con complementos de ingesta documental, verificación de citas y PKM, encargándose del descubrimiento local rápido y la extracción de fragmentos antes del análisis posterior.

## Desarrollo y licencia

```sh
pnpm install
pnpm run check
```

`pnpm run check` ejecuta comprobación de tipos TypeScript, pruebas Vitest, verificación de esquemas de Agente, `pack-check`, `verify` (binarios del motor y comprobaciones de rutas de privacidad) y una verificación limpia de compilación `lib`.

Licenciado bajo [Apache-2.0](LICENSE).

<!-- automd:footer -->
Maintained independently by [PerryLink](https://github.com/PerryLink) under the Apache-2.0 license. Not an official DeepSeek product and carries no official endorsement or certification.
<!-- automd:footer -->
