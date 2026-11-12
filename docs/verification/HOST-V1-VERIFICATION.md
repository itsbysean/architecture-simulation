# 승인된 v1 산출물 검증과 v2 검토 준비

날짜: 2026-11-12. 대상은 합성 테스트 모델입니다. remote push와 배포는 수행하지 않았습니다.

## 승인과 생성

사용자는 두 v1 모델의 가정·계산 결과·출력 위치를 승인했습니다. 저장소 모델의 동일 메시지 채널과 HTTP acknowledgement 경계도 명시적으로 승인했습니다. 승인 기록 시각은 **2026-11-12T00:22:10Z**입니다. [승인 기록](host-approved/approval-v1.json)에 모델별 계산 해시와 accepted 가정 ID를 보존했습니다.

| 모델 | 계산 해시 | 실제 로컬 산출물 |
| --- | --- | --- |
| prompt_acceptance v1 | 8539a10e817242346fb3e88e4ffc838288310c051e541d78878e6f30b0040aee | [JSON](../../artifacts/host-acceptance/published/prompt/v0001/architecture.json), [HTML](../../artifacts/host-acceptance/published/prompt/v0001/simulation.html) |
| repository_acceptance v1 | ee86740b1f4887499e95d1279299b90ad86bbd18a88f45bdeaa9e5d78c5d09d6 | [JSON](../../artifacts/host-acceptance/published/repository/v0001/architecture.json), [HTML](../../artifacts/host-acceptance/published/repository/v0001/simulation.html) |

위 산출물 링크는 저장소 루트의 `artifacts/`를 가리킵니다. HTML은 생성 산출물이며 Git에는 넣지 않았습니다. 승인된 JSON의 바이트 사본은 [prompt v1](host-approved/prompt-v1.architecture.json), [저장소 v1](host-approved/repository-v1.architecture.json)에 보존했습니다.

두 버전 디렉터리는 각각 architecture.json과 simulation.html 두 파일만 포함합니다. draft 대비 변경은 review metadata와 가정의 accepted=true뿐입니다. 계산 설정과 해시는 바뀌지 않았습니다.

## 요청 항목별 결과

| 요청 | 결과 | 근거 |
| --- | --- | --- |
| 1. 승인 기록 및 두 v1 쌍 생성 | PASS | 실제 승인 시각·해시·accepted ID 기록, 승인된 출력 루트에 v0001 발행 |
| 2. 승인 입력/JSON/HTML 내장 모델 일치 | PASS | 입력과 발행 JSON의 바이트 일치, base64 디코딩 바이트 일치, fileHash/modelHash 일치 |
| 3. 실제 브라우저 오프라인/UI 검증 | PASS, 애니메이션 범위 제한 | Chromium158.0.8127.18·Firefox159.0·WebKit27.2에서 총9개 모델/브라우저 조합. HTML만 임시 폴더로 복사, offline=true, 외부 요청0, 앱 console/page 오류0 |
| 4. 재실행 결정성 | PASS | 모델별 Node24 반복 실행·Node26 비교, 세 브라우저 Worker/Reset 결과가 CLI canonical bytes와 일치. HTML 재생성도 동일 bytes |
| 5. Queue/Kafka 구분 | HANDOVER와 일치 | 아래 비교 참조. 승인된 Queue는 독립 kind이며 Kafka의 내부 표현이 아님 |
| 6. v1 파일 해시 | PASS | [네 파일 SHA-256](host-approved/v1-file-hashes.json)과 바이트 크기 기록 |
| 7. v2 draft | PASS | 도착률100→200/s, notification replicas1→2만 계산 설정 변경. review=draft, 승인 해시·시각 null |
| 8. v2 실패/미완료/backlog | PASS | 독립 정수 달력과 engine의 counters·시간 적분·분위수가 일치. 최종 미완료0; 별도 drain0 진단 미완료102 |
| 9. v1 불변 | PASS | UI/재실행/v2 검증 후 네 파일 해시가 최초 기록과 동일. 기존 버전 두 파일 외 추가 파일 없음 |
| 10. v2 검토서와 별도 승인 대기 | 준비 완료 | [현재 v2 검토서](host-revision/REVIEW.md). v2 발행 시도는 approval-required, exit2로 거부됨. v0002는 생성하지 않음 |

[전체 브라우저·재현성 결과](host-approved/artifact-verification.json)와 [승인 전후 결과 일치](host-approved/review-consistency.json)를 보존했습니다. Inspector는 모든 component의 수치와 Fixed 시간을 확인했습니다. HTTP/E2E 화면 카운터·p50·p95, 메시지 카운터와 Broker 표를 실제 결과와 비교했습니다. 모델 JSON 내보내기는 내장 원본과 동일했습니다.

## 애니메이션과 시각 갱신 범위

HANDOVER §9.1은 연속 애니메이션을 MVP에서 제외합니다. 현재 구현에는 움직이는 개별 요청이나 메시지 입자가 없습니다. 실행 상태·progress와 노드의 active/waiting 집계 값이 Worker 응답에 따라 갱신됩니다. 실제 DOM 관찰에서 running→completed, progress=1, component별 caption 갱신을 확인했습니다. 활성 Web Animation은0개였습니다.

이 작은 모델들은 한 batch 안에서 끝납니다. 중간 상태의 연속 재생은 보이지 않고 최종 snapshot으로 바로 갱신됩니다. 이는 계산 실패가 아니며, 애니메이션을 구현했다고 주장하지 않습니다. 기존 reference run의 실행 중 Pause/Stop 응답은 별도 M8 측정에서 검증했습니다. Chromium/Firefox 화면도 직접 확인했습니다.

## Queue와 기존 Kafka 예제의 차이

| 항목 | 승인된 저장소 모델 | 기존 order-demo 예제 |
| --- | --- | --- |
| broker kind | queue | event-stream |
| preset | 없음 | kafka-simplified |
| 대기열 | 단일 FIFO, capacity100 | partition별 FIFO·capacity |
| partition/ownership | 없음 | 예제 P=4; owner=i mod C, partition별 in-flight1 |
| consumer replicas | 경쟁 소비자; 빈 slot에 다음 메시지 전달 | partition owner와 replica concurrency 제한을 함께 적용 |
| overflow | 단일 backlog가 가득 차면 reject-new | 선택 partition이 가득 차면 다른 partition 여유와 무관하게 거부 |

두 kind는 schema·engine·UI에서 별도입니다. 내부 FIFO 코드를 재사용해도 Queue가 Kafka를 의미하지는 않습니다. HANDOVER §§5.1/5.4/5.5와 일치합니다. 이 테스트에서 Queue를 선택한 것은 사용자 승인 가정입니다. 소스의 같은 topic 이름만으로 실제 broker 종류나 배포 연결이 증명되지는 않습니다.

따라서 이 v1/v2 결과를 Kafka 성능으로 해석하면 안 됩니다. 실제 시스템이 Kafka라면 partition 수·키·ownership을 가진 event-stream 모델로 별도 수정·검토해야 합니다. 특히 P<C인 Event Stream은 유휴 replica가 생길 수 있으므로 현재 Queue의 replica 증가 결과와 같다고 볼 수 없습니다.

## 관찰된 검증 도구 문제와 영향

1. 초기 검증 스크립트가 결과 JSON을 v1 버전 디렉터리에 넣었습니다. 위치를 발견해 별도 검증 폴더로 옮기고 스크립트를 수정했습니다. 발행된 architecture.json/simulation.html bytes는 변하지 않았습니다. 이후 버전 폴더가 두 파일만 포함하는지도 확인했습니다.
2. Playwright1.65.0의 WebKit 스크린샷 준비 함수가 `body {}` inline stylesheet를 잠시 삽입합니다. 이 동작은 파일의 엄격한 CSP에 차단됐습니다. caret=initial에서도 screenshot 단계에서만 재현했고, 설치된 coreBundle.js의 inPagePrepareForScreenshots 함수에서 원인을 확인했습니다. WebKit 앱 검증은 스크린샷 없이 수행해 오류0임을 확인했습니다. CSP를 완화하거나 오류를 필터링하지 않았습니다. Chromium/Firefox 스크린샷은 별도 artifacts에 있습니다.

모델 계산·승인 해시·파일 무결성·오프라인 앱 실행의 실패나 HANDOVER와의 설계 불일치는 발견되지 않았습니다. 위 두 사항은 검증 도구의 수정 및 제한이며, v1 산출물 변경은 없습니다.

검증 실행: `node scripts/verify-host-artifacts.mjs` (로컬 browser 경로와 선택적 PSIM_NODE26 설정), `python3 tests/oracles/host_queue.py`, `pnpm lint`.
