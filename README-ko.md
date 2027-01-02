# dsh-locator

[简体中文](README.md) | [English](README-en.md) | [繁體中文](README-zh-TW.md) | [日本語](README-ja.md) | 한국어 | [हिन्दी](README-hi.md) | [Español](README-es.md) | [Português](README-pt.md) | [Français](README-fr.md) | [Deutsch](README-de.md) | [Русский](README-ru.md)

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (`0.4.1-alpha.1` PTC 기본 모드 호환) · Node `^24.22.3 || >=26.13.1` · 크로스 플랫폼 전체 디스크 로컬 인덱스 (Windows / macOS / Linux)

## 개요

`dsh-locator`는 DeepSeek Harness용 크로스 플랫폼 밀리초 전체 디스크 파일·세션 검색 엔진 플러그인입니다. 자체 로컬 Go 인덱싱 데몬(`indexd`)을 내장하여 Everything이나 `es.exe` 없이도 Windows, macOS, Linux에서 파일명 검색, 본문 전문 검색, DSH 세션 기록 검색, 읽기 전용 에이전트 도구 및 Web 검색 패널(`Ctrl+Shift+F`)을 제공합니다.

- **이름만 기억날 때**: 로컬 전체 디스크 파일명·경로 인덱스로 반복 스캔 없이 즉시 검색.
- **문구만 기억날 때**: 파일 본문 FTS와 DSH 세션 로그가 동일한 도구와 응답 규격을 공유.
- **외부 의존성 없는 완전 오프라인**: 6개 플랫폼용 `indexd` 바이너리를 포함하며 모든 인덱스를 로컬에 보관.

![dsh-locator 검색 흐름](docs/assets/dsh-locator-flow-v5-light.svg)

## 빠른 시작

DSH CLI로 Web 프로파일에 설치합니다:

```sh
dsh plugin --profile web add dsh-locator
```

오프라인 `.tgz` 패키지로도 설치할 수 있습니다:

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

DSH Web 실행 후 `Ctrl+Shift+F`로 검색 패널을 열거나 대화에서 `locator_find`로 동작을 확인하세요. 자세한 설치 안내는 [docs/install.md](docs/install.md)를 참고하세요.

## 핵심 기능

| 기능 | 설명 | 진입점 |
| --- | --- | --- |
| 파일명·경로 검색 | Everything 스타일 쿼리(확장자, 경로, 정규식, 크기, 수정 시간) | `locator_find` 또는 Web 패널 |
| 본문 전문 검색 | 코드, Markdown, PDF, DOCX 로컬 FTS(기본 지연 색인) | `locator_find`(`mode: 'body'`) |
| DSH 세션 검색 | `sessionId` / `messageId` / `eventRef` 포함 로컬 세션 기록 검색 | `locator_find`, `locator_read` |
| 정밀 스니펫 읽기·인용 | 줄 범위 읽기 및 안정적 참조 핸들 생성 | `locator_read`, `locator_resolve`, `locator_cite` |
| Web 오버레이·페이지 내 찾기 | 전역 `Ctrl+Shift+F` 및 세션 내 `Ctrl+F` | DSH Web `shell.overlay` |
| 독립 CLI 및 MCP 서버 | 터미널이나 외부 MCP 클라이언트에서 동일 인덱스 재사용 | `dsh-locator`, `dsh-locator-mcp` |

## 작동 방식

`dsh-locator`는 TypeScript/Node 플러그인 셸과 사전 빌드된 Go 엔진 `indexd`(`linux/win32/darwin` × `x64/arm64`)로 구성됩니다. 시작 시 `indexd`를 구동해 `roots` 디렉터리의 영구 파일명 인덱스와 지연 본문 인덱스를 구축하고, OS 네이티브 감시(`inotify`, `FSEvents`, Windows 감시 및 선택적 `USN`)로 증분 갱신합니다.

![dsh-locator 아키텍처](docs/assets/architecture.svg)

모든 도구와 동일 출처 HTTP 경로는 `apiVersion 2026-11` 형식을 사용하며 기본 읽기 전용 도구 면적을 최소화합니다. 성능 벤치마크는 [docs/performance.md](docs/performance.md)를 참고하세요.

## 명령어, 도구 및 UI

- **상시 읽기 전용 도구**: `locator_find`, `locator_read`, `locator_status`.
- **지연 로드 읽기 전용 도구**: `locator_resolve`, `locator_cite`.
- **선택적 관리·레거시 도구**: `enableAdminTools: true` 및 `legacyTools: true`로 활성화([docs/agent.md](docs/agent.md)).
- **Web 단축키 및 라우트**: `Ctrl+Shift+F`, `Ctrl+F`, `POST /dsh-locator/v1/find`, `/read`, `/status`.
- **CLI 및 MCP**: `dsh-locator`, `dsh-locator-mcp --api=2026-11`([docs/cli-mcp.md](docs/cli-mcp.md)).

## 구성

주요 설정 키(전체 목록은 [docs/config.md](docs/config.md)):

| 키 | 기본값 | 설명 |
| --- | --- | --- |
| `roots` | `$HOME` | 인덱싱할 루트 디렉터리 목록 |
| `contentIndex` | `true` | 파일 본문 전문 인덱싱 사용 여부 |
| `contentLazy` | `true` | 필요 시 지연 본문 인덱싱 사용 |
| `contentMaxTotalBytes` | `1600000000` | 본문 인덱스 최대 총 바이트(약 1.6 GB) |
| `contentMaxFiles` | `200000` | 본문 인덱스 최대 파일 수 |
| `contentMaxSessions` | `1000` | 인덱싱할 DSH 세션 최대 수 |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | 3단계 격리 규칙(`notReadable`은 `scope-denied` 강제) |
| `stateDir` | 플랫폼 캐시 디렉터리 | 인덱스 및 상태 저장 경로 |
| `resourcePreset` | `'balanced'` | 리소스 사용 프리셋 |
| `windowsUsn` | `false` | Windows NTFS USN 저널 가속 사용 여부 |
| `enableAdminTools` | `false` | 관리 및 진단 도구 등록 여부 |
| `legacyTools` | `false` | 구버전 호환 도구명 등록 여부 |

## 보안 경계, 권한 및 알려진 제한 사항

- **완전 로컬 오프라인 인덱스**: 파일 업로드나 텔레메트리 없음. POSIX에서는 `stateDir` 권한을 `0700` / `0600`으로 제한.
- **경로·심볼릭 링크 보호**: `realpath`, `O_NOFOLLOW`, inode/device 검증 적용 및 `notReadable` 경로에 `scope-denied` 반환.
- **선택적 URL 신선도 검사**: 기본 비활성화. 활성화 시 SSRF 방어 적용.
- **알려진 제한**: 이미지는 기본 OCR 미수행, WSL `/mnt/c`는 변경 이벤트 누락 가능, Linux는 `inotify` 한도의 영향을 받음.

## 호환성

- **DeepSeek Harness**: `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0`(`0.4.1-alpha.1` PTC 지원).
- **Node.js**: `^24.22.3 || >=26.13.1`.
- **OS 및 아키텍처**: Windows / macOS / Linux (`x64`, `arm64`, `indexd` 내장).
- 업그레이드 안내는 [docs/upgrade.md](docs/upgrade.md)를 참고하세요.

## 확장 및 고급 사용법

- `dsh-locator-mcp --api=2026-11`로 외부 MCP 클라이언트에 로컬 인덱스를 공유([docs/cli-mcp.md](docs/cli-mcp.md)).
- `pnpm run doctor`로 환경 점검, `pnpm run eval:ai`로 검색 품질 평가 수행.
- 대형 저장소는 `resourcePreset`, `contentMaxTotalBytes`, `notIndexed`로 튜닝([docs/performance.md](docs/performance.md)).

## FAQ

- **Everything이나 `es.exe`를 설치해야 하나요?** 아니요. 크로스 플랫폼 Go 엔진 `indexd`가 내장되어 있습니다.
- **기본으로 5개 도구만 보이는 이유는 무엇인가요?** 프롬프트 예산을 절약하기 위함입니다. 구 도구명이 필요하면 `legacyTools: true`를 켜세요.
- **인덱스 지연이나 권한 오류는 어떻게 점검하나요?** `locator_status` 또는 `pnpm run doctor`를 실행하고 [docs/troubleshooting.md](docs/troubleshooting.md)를 확인하세요.

## 생태계 및 상호운용성

PerryLink DSH 플러그인 생태계의 일원으로, 문서 추출·인용 검증·지식 베이스 플러그인과 결합해 빠른 전체 디스크 탐색과 정밀 스니펫 읽기를 제공합니다.

## 개발 및 라이선스

```sh
pnpm install
pnpm run check
```

[Apache-2.0](LICENSE) 라이선스로 배포됩니다. 커뮤니티 플러그인이며 DeepSeek 공식과 무관합니다.
