# dsh-locator

[简体中文](README.md) | [English](README-en.md) | [繁體中文](README-zh-TW.md) | [日本語](README-ja.md) | [한국어](README-ko.md) | [हिन्दी](README-hi.md) | Español | [Português](README-pt.md) | [Français](README-fr.md) | [Deutsch](README-de.md) | [Русский](README-ru.md)

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (compatible con `0.4.1-alpha.1` modo PTC predeterminado) · Node `^24.22.3 || >=26.13.1` · Índice local multiplataforma en todo el disco (Windows / macOS / Linux)

## Resumen

`dsh-locator` es un motor de búsqueda local multiplataforma en milisegundos para archivos y sesiones de DeepSeek Harness. Incluye su propio demonio de indexación en Go (`indexd`), sin depender de Everything ni `es.exe`, para ofrecer búsqueda de nombres de archivo, búsqueda de texto completo, historial de sesiones DSH, herramientas de solo lectura para agentes y un panel Web (`Ctrl+Shift+F`) en Windows, macOS y Linux.

- **Recuerdas el nombre, no la carpeta**: Encuentra archivos al instante mediante el índice local persistente.
- **Recuerdas la frase, no la fuente**: El texto completo y las sesiones DSH comparten el mismo formato de herramientas y respuestas.
- **100 % local y sin dependencias externas**: Incluye binarios `indexd` para 6 plataformas y guarda el índice en caché local.

![Flujo de búsqueda de dsh-locator](docs/assets/dsh-locator-flow-v5-light.svg)

## Inicio rápido

Instala mediante la CLI de DSH en tu perfil Web:

```sh
dsh plugin --profile web add dsh-locator
```

O instala sin conexión desde un archivo `.tgz`:

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

Al iniciar DSH Web, pulsa `Ctrl+Shift+F` para abrir el buscador o ejecuta `locator_find` en el chat. Consulta [docs/install.md](docs/install.md) para más detalles.

## Capacidades principales

| Capacidad | Descripción | Entrada |
| --- | --- | --- |
| Búsqueda por nombre y ruta | Sintaxis estilo Everything (extensión, ruta, regex, tamaño, fecha) | `locator_find` o panel Web |
| Búsqueda de texto completo | Índice FTS local para código, Markdown, PDF y DOCX (carga diferida por defecto) | `locator_find` (`mode: 'body'`) |
| Búsqueda de sesiones DSH | Consulta historiales locales con `sessionId` / `messageId` / `eventRef` | `locator_find`, `locator_read` |
| Lectura exacta y citas | Lee rangos de líneas y genera referencias estables | `locator_read`, `locator_resolve`, `locator_cite` |
| Panel Web y búsqueda en página | Superposición `Ctrl+Shift+F` y búsqueda en sesión `Ctrl+F` | DSH Web `shell.overlay` |
| CLI y servidor MCP | Reutiliza el mismo índice local desde terminal o clientes MCP | `dsh-locator`, `dsh-locator-mcp` |

## Cómo funciona

`dsh-locator` combina una capa TypeScript/Node con el motor Go precompilado `indexd` (`linux/win32/darwin` × `x64/arm64`). Al arrancar inicia `indexd` bajo demanda, indexa los directorios `roots` y mantiene actualizaciones incrementales con observadores nativos (`inotify`, `FSEvents`, monitor Windows y `USN` opcional).

![Arquitectura de dsh-locator](docs/assets/architecture.svg)

Todas las herramientas y rutas HTTP usan el formato `apiVersion 2026-11`. Consulta [docs/performance.md](docs/performance.md) para métricas.

## Comandos, herramientas e interfaz

- **Herramientas permanentes de solo lectura**: `locator_find`, `locator_read`, `locator_status`.
- **Herramientas diferidas**: `locator_resolve`, `locator_cite`.
- **Herramientas opcionales de administración y legado**: `enableAdminTools: true` y `legacyTools: true` ([docs/agent.md](docs/agent.md)).
- **Atajos y rutas Web**: `Ctrl+Shift+F`, `Ctrl+F`; `POST /dsh-locator/v1/find`, `/read`, `/status`.
- **CLI y MCP**: `dsh-locator`, `dsh-locator-mcp --api=2026-11` ([docs/cli-mcp.md](docs/cli-mcp.md)).

## Configuración

Claves habituales (referencia completa en [docs/config.md](docs/config.md)):

| Clave | Valor por defecto | Descripción |
| --- | --- | --- |
| `roots` | `$HOME` | Directorios raíz a indexar |
| `contentIndex` | `true` | Habilita la indexación de texto completo |
| `contentLazy` | `true` | Construye el índice de contenido bajo demanda |
| `contentMaxTotalBytes` | `1600000000` | Límite total de bytes para contenido (~1,6 GB) |
| `contentMaxFiles` | `200000` | Máximo de archivos en índice de contenido |
| `contentMaxSessions` | `1000` | Máximo de sesiones DSH indexadas |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | Aislamiento en 3 niveles; `notReadable` devuelve `scope-denied` |
| `stateDir` | Caché del sistema | Directorio local de índices y estado |
| `resourcePreset` | `'balanced'` | Perfil de consumo de recursos |
| `windowsUsn` | `false` | Activa aceleración NTFS USN en Windows |
| `enableAdminTools` | `false` | Registra herramientas administrativas |
| `legacyTools` | `false` | Registra nombres de herramientas heredados |

## Límites de seguridad, permisos y limitaciones conocidas

- **Índice local sin conexión**: Sin subidas de archivos ni telemetría; permisos `0700` / `0600` en POSIX para `stateDir`.
- **Protección de rutas y enlaces simbólicos**: `realpath`, `O_NOFOLLOW` y validación de inode/dispositivo; `notReadable` siempre devuelve `scope-denied`.
- **Verificación opcional de URLs**: Desactivada por defecto; aplica validación SSRF si se activa.
- **Limitaciones conocidas**: Sin OCR de imágenes por defecto; WSL `/mnt/c` puede perder eventos; Linux depende de cuotas `inotify`.

## Compatibilidad

- **DeepSeek Harness**: `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0` (incluye `0.4.1-alpha.1` PTC).
- **Node.js**: `^24.22.3 || >=26.13.1`.
- **SO y arquitectura**: Windows / macOS / Linux (`x64` y `arm64`, con `indexd` incluido).
- Notas de actualización en [docs/upgrade.md](docs/upgrade.md).

## Extensiones y uso avanzado

- Expone el índice a clientes MCP con `dsh-locator-mcp --api=2026-11` ([docs/cli-mcp.md](docs/cli-mcp.md)).
- Ejecuta `pnpm run doctor` para diagnóstico y `pnpm run eval:ai` para evaluación.
- Ajusta `resourcePreset`, `contentMaxTotalBytes` y `notIndexed` en repositorios grandes ([docs/performance.md](docs/performance.md)).

## FAQ

- **¿Necesito Everything o `es.exe`?** No, `dsh-locator` incluye el motor Go multiplataforma `indexd`.
- **¿Por qué solo aparecen 5 herramientas por defecto?** Para mantener compacto el presupuesto de contexto; usa `legacyTools: true` si necesitas nombres antiguos.
- **¿Cómo depuro problemas de cuotas o eventos?** Ejecuta `locator_status` o `pnpm run doctor` y consulta [docs/troubleshooting.md](docs/troubleshooting.md).

## Ecosistema e interoperabilidad

Forma parte del ecosistema de plugins DSH de PerryLink y se integra con plugins de extracción documental, verificación de citas y bases de conocimiento.

## Desarrollo y licencia

```sh
pnpm install
pnpm run check
```

Licencia [Apache-2.0](LICENSE). Plugin comunitario, sin afiliación con DeepSeek.
