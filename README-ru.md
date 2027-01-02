# dsh-locator

[简体中文](README.md) | [English](README-en.md) | [繁體中文](README-zh-TW.md) | [日本語](README-ja.md) | [한국어](README-ko.md) | [हिन्दी](README-hi.md) | [Español](README-es.md) | [Português](README-pt.md) | [Français](README-fr.md) | [Deutsch](README-de.md) | Русский

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (совместим с `0.4.1-alpha.1` в режиме PTC по умолчанию) · Node `^24.22.3 || >=26.13.1` · Кроссплатформенный локальный индекс всего диска (Windows / macOS / Linux)

## Обзор

`dsh-locator` — кроссплатформенный поисковый плагин с откликом в миллисекунды для файлов и сессий DeepSeek Harness. Он включает собственный локальный демон индексации на Go (`indexd`) и не требует Everything или `es.exe`, обеспечивая поиск по имени файла, полнотекстовый поиск, поиск по истории сессий DSH, инструменты агента только для чтения и веб-панель (`Ctrl+Shift+F`) на Windows, macOS и Linux.

- **Помните имя, но не папку**: Мгновенные совпадения по постоянному локальному индексу без повторного сканирования.
- **Помните фразу, но не источник**: Полнотекстовый FTS и логи сессий DSH используют единые инструменты и формат ответов.
- **Полностью офлайн, без внешних зависимостей**: Встроены бинарники `indexd` для 6 платформ, индекс хранится локально.

![Поток поиска dsh-locator](docs/assets/dsh-locator-flow-v5-light.svg)

## Быстрый старт

Установите через DSH CLI в ваш веб-профиль:

```sh
dsh plugin --profile web add dsh-locator
```

Или установите офлайн из `.tgz`-архива:

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

После запуска DSH Web нажмите `Ctrl+Shift+F` или вызовите `locator_find` в чате. Подробности в [docs/install.md](docs/install.md).

## Основные возможности

| Возможность | Описание | Вход |
| --- | --- | --- |
| Поиск по имени и пути | Синтаксис в стиле Everything (расширение, путь, regex, размер, время) | `locator_find` или веб-панель |
| Полнотекстовый поиск | Локальный FTS для кода, Markdown, PDF и DOCX (ленивое индексирование по умолчанию) | `locator_find` (`mode: 'body'`) |
| Поиск по сессиям DSH | Поиск по локальной истории с якорями `sessionId` / `messageId` / `eventRef` | `locator_find`, `locator_read` |
| Точное чтение и цитирование | Чтение диапазонов строк и генерация стабильных ссылок | `locator_read`, `locator_resolve`, `locator_cite` |
| Веб-оверлей и поиск в чате | Глобальный `Ctrl+Shift+F` и поиск в сессии `Ctrl+F` | DSH Web `shell.overlay` |
| Автономный CLI и MCP-сервер | Использует тот же индекс из терминала или внешних MCP-клиентов | `dsh-locator`, `dsh-locator-mcp` |

## Как это работает

`dsh-locator` объединяет оболочку TypeScript/Node и скомпилированный движок Go `indexd` (`linux/win32/darwin` × `x64/arm64`). При запуске `indexd` индексирует каталоги `roots` и поддерживает индекс актуальным через системные наблюдатели (`inotify`, `FSEvents`, мониторинг Windows и опциональный `USN`).

![Архитектура dsh-locator](docs/assets/architecture.svg)

Все инструменты и HTTP-маршруты используют формат `apiVersion 2026-11`. Бенчмарки см. в [docs/performance.md](docs/performance.md).

## Команды, инструменты и интерфейс

- **Постоянные инструменты чтения**: `locator_find`, `locator_read`, `locator_status`.
- **Отложенные инструменты чтения**: `locator_resolve`, `locator_cite`.
- **Опциональные админ- и устаревшие инструменты**: включаются через `enableAdminTools: true` и `legacyTools: true` ([docs/agent.md](docs/agent.md)).
- **Веб-клавиши и маршруты**: `Ctrl+Shift+F`, `Ctrl+F`; `POST /dsh-locator/v1/find`, `/read`, `/status`.
- **CLI и MCP**: `dsh-locator`, `dsh-locator-mcp --api=2026-11` ([docs/cli-mcp.md](docs/cli-mcp.md)).

## Конфигурация

Основные параметры (полный справочник в [docs/config.md](docs/config.md)):

| Ключ | По умолчанию | Описание |
| --- | --- | --- |
| `roots` | `$HOME` | Корневые каталоги для индексации |
| `contentIndex` | `true` | Включить полнотекстовую индексацию содержимого |
| `contentLazy` | `true` | Строить индекс содержимого лениво по требованию |
| `contentMaxTotalBytes` | `1600000000` | Максимальный объём байт индекса содержимого (~1,6 ГБ) |
| `contentMaxFiles` | `200000` | Максимальное число файлов в индексе содержимого |
| `contentMaxSessions` | `1000` | Максимум индексируемых сессий DSH |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | Трёхуровневая изоляция; `notReadable` возвращает `scope-denied` |
| `stateDir` | Кэш ОС | Локальный каталог индекса и состояния |
| `resourcePreset` | `'balanced'` | Профиль потребления ресурсов |
| `windowsUsn` | `false` | Включить ускорение NTFS USN в Windows |
| `enableAdminTools` | `false` | Зарегистрировать инструменты администрирования |
| `legacyTools` | `false` | Зарегистрировать устаревшие имена инструментов |

## Границы безопасности, разрешения и известные ограничения

- **Локальный офлайн-индекс**: Без загрузки файлов и телеметрии; на POSIX права `stateDir` ограничены `0700` / `0600`.
- **Защита путей и симлинков**: `realpath`, `O_NOFOLLOW` и проверка inode/устройства; `notReadable` всегда возвращает `scope-denied`.
- **Опциональная проверка URL**: Отключена по умолчанию; при включении действует SSRF-защита.
- **Известные ограничения**: Нет OCR для изображений по умолчанию; WSL `/mnt/c` может пропускать события; Linux ограничен квотами `inotify`.

## Совместимость

- **DeepSeek Harness**: `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0` (включая `0.4.1-alpha.1` PTC).
- **Node.js**: `^24.22.3 || >=26.13.1`.
- **ОС и архитектура**: Windows / macOS / Linux (`x64` и `arm64`, `indexd` в комплекте).
- Подробности обновления в [docs/upgrade.md](docs/upgrade.md).

## Расширения и продвинутое использование

- Подключайте внешний MCP-клиент командой `dsh-locator-mcp --api=2026-11` ([docs/cli-mcp.md](docs/cli-mcp.md)).
- Запускайте `pnpm run doctor` для диагностики и `pnpm run eval:ai` для оценки качества поиска.
- Для крупных репозиториев настройте `resourcePreset`, `contentMaxTotalBytes` и `notIndexed` ([docs/performance.md](docs/performance.md)).

## Часто задаваемые вопросы (FAQ)

- **Нужны ли Everything или `es.exe`?** Нет, `dsh-locator` содержит собственный кроссплатформенный Go-движок `indexd`.
- **Почему по умолчанию видны только 5 инструментов?** Чтобы экономить бюджет промпта; при необходимости включите `legacyTools: true`.
- **Как диагностировать квоты или отслеживание?** Запустите `locator_status` или `pnpm run doctor` и см. [docs/troubleshooting.md](docs/troubleshooting.md).

## Экосистема и совместимость

Часть экосистемы плагинов PerryLink для DSH; дополняет плагины извлечения документов, проверки цитат и баз знаний быстрым поиском и чтением фрагментов.

## Разработка и лицензия

```sh
pnpm install
pnpm run check
```

Лицензия [Apache-2.0](LICENSE). Плагин сообщества, не аффилирован с DeepSeek.
