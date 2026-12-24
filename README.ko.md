# Architecture Simulation

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

아키텍처 설명이나 직접 지정한 저장소를 바탕으로 모델을 만들고, 브라우저에서 요청의 흐름을 재생합니다. 생성한 HTML 파일 하나로 오프라인에서 실행할 수 있습니다.

## 예제 프롬프트

홈페이지에서 **예제 프롬프트**를 누르고 **프롬프트 복사**를 선택하세요. 스킬을 설치한 뒤 새 대화에 붙여 넣으세요.

```text
architecture-simulation 스킬로 주문 조회 API의 응답 시간을 확인해 줘. 클라이언트가 1초 동안 GET /orders/{id}를 초당 80번 호출해. Order API는 요청 하나를 처리하는 데 5ms가 걸리고 PostgreSQL 조회에 5ms가 더 걸려. 조회가 끝나야 다음 요청을 받아. DB도 쿼리를 한 번에 하나씩 실행해. 양쪽 모두 최대 100건까지 대기할 수 있어. 게시 전에 모델과 결과를 보여 줘.
```

**설정 → 고급 설정**에서 난수 초기값, 그래프 기록 간격, 시뮬레이션 한도를 바꿀 수 있습니다.

## 언어 선택

홈페이지와 Studio 상단에서 영어, 한국어, 일본어, 중국어 간체 중 하나를 선택하세요. 예제 링크에도 선택한 언어가 적용됩니다. `?lang=ko` 같은 링크 설정, 저장한 선택, 브라우저 언어 순으로 적용합니다. 로컬 파일에서는 선택이 저장되지 않을 수 있습니다. 기존 HTML은 다시 생성해야 합니다. 모델 이름, 가정, 출처와 JSON은 원문을 유지합니다.

## 한 앱의 두 가지 역할

클라이언트나 큐 하나도 배포 단위별로 폴더에 표시합니다. 폴더 제목을 눌러 수치를 숨기거나 다시 표시하세요. 접어도 연결선을 따라 재생이 계속됩니다. 같은 두 component 사이의 step은 선 하나를 함께 사용합니다.

[주문 앱](website/models/order-app.json)은 API와 컨슈머를 한 패널에 표시합니다. 재생 중 앱 제목을 누르거나 Enter 또는 Space로 접고 펼칠 수 있습니다. 인스턴스 수가 같으면 제목에 표시합니다. 각 역할의 동시 처리 한도는 독립적입니다. 같은 앱에 속한다고 확인한 역할만 아래처럼 묶으세요.

```json
{"view":{"positions":[],"applications":[{"label":"Order App","componentIds":["api","worker"]}]}}
```

## 설치와 모델 검토

Node.js 24 이상이 필요합니다. 아래 경로를 저장소의 실제 경로로 바꾸세요.

```sh
npx skills@1.8.1 add '/physical/path/to/architecture-simulation' --skill architecture-simulation --agent codex
```

AI 도구에서 [스킬](skills/architecture-simulation/SKILL.md)을 지정하고 다음과 같이 요청하세요.

> architecture-simulation 스킬로 주문 조회 API의 응답 시간을 확인해 줘. 클라이언트가 1초 동안 GET /orders/{id}를 초당 80번 호출해. Order API는 요청 하나를 처리하는 데 5ms가 걸리고 PostgreSQL 조회에 5ms가 더 걸려. 조회가 끝나야 다음 요청을 받아. DB도 쿼리를 한 번에 하나씩 실행해. 양쪽 모두 최대 100건까지 대기할 수 있어. 게시 전에 모델과 결과를 보여 줘.

저장소를 분석할 때는 읽을 디렉터리를 명시하세요. 출처와 가정을 검토하고 승인한 뒤 HTML을 생성하세요.

## 실행과 결과

[동기 주문 조회](website/models/synchronous-api.json)에서 실행을 누르고 클라이언트 → Order API → PostgreSQL 순서로 요청을 따라가세요. 컨트롤러, 서비스, 저장소 계층은 API 앱에 포함됩니다. PostgreSQL은 별도 데이터베이스입니다. 컴포넌트를 선택해 설정을 바꾼 뒤 같은 조건으로 다시 실행해 보세요.

- 처리 중인 요청 수에는 응답을 기다리는 요청도 포함합니다. 아직 순서를 기다리는 요청은 별도로 표시합니다.
- HTTP는 동기 호출과 메시지 발행 확인까지 측정합니다. 전체 처리(Root E2E)는 수락된 비동기 작업까지 기다립니다. 종료 시점에 남은 작업은 미완료로 집계합니다.
- 큐 용량은 대기 중인 메시지 기준입니다. 컨슈머가 이미 처리 중인 메시지는 별도로 셉니다.

## 범위와 개발

12가지 컴포넌트와 일정 부하, 선형 증가, 일시 급증을 지원합니다. 실제 트래픽을 보내지 않습니다. 처리 시간과 실패율은 모델의 가정에 따릅니다. 재시도, 타임아웃, CPU 및 메모리 경합은 모델링하지 않습니다.

예약 작업 시뮬레이션은 개발 버전에 있습니다. CLI와 Studio에서 1.1.0 모델의 고정 간격 작업과 고정 지연 작업을 실행할 수 있습니다. Skill은 실행 조건, instance, 중복 실행 방식을 질문합니다. 예약 작업 시뮬레이션은 아직 release하지 않았습니다. [예약 작업 검증 기록](docs/verification/M11-SCHEDULED-JOBS.md)을 확인하세요.

Node.js 24 이상과 pnpm 12.18.0을 사용하세요.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
pnpm exec playwright install chromium firefox webkit
pnpm test:e2e
pnpm dev
```

빌드 후 `node dist/cli/architecture-simulation.mjs --help`에서 명령을 확인하세요. [모델 규칙](docs/contracts/model-v1.md)과 [JSON 스키마](packages/contract/schema/architecture.schema.json)를 참고하세요.
