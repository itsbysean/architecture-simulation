# M8 최종 인수 보고서

날짜: 2026-11-12. 대상: 현재 HANDOVER의 M1–M8, §14 E2E, §16 체크리스트와 사용자가 확인한 최초 MVP 요구사항. Remote push·배포·공개 release는 수행하지 않았습니다.

## 판정

**v2 발행과 계산·승인·오프라인 기술 검증은 통과했습니다. 제품 MVP의 최종 인수 및 정식 Release는 보류합니다.**

원인은 최초 MVP에 포함됐던 요청 흐름 particle animation이 현재 구현에 없고, 이를 제외하기로 변경한 사유·승인 근거를 확인하지 못했기 때문입니다. 현재 HANDOVER의 기술 항목 통과를 원래 제품 요구의 충족으로 확대해 해석하지 않습니다. 이번 요청에 따라 기존 설계와 UI/engine 동작은 임의로 수정하지 않았습니다.

현재 산출물은 계산·오프라인 검증용 후보로 사용할 수 있습니다. 원래 MVP로 Release하려면 아래 미충족 요구사항을 해결하거나 사용자가 범위를 명시적으로 다시 결정해야 합니다.

## 1. 승인된 v2 발행

- 실제 v2 승인 기록 시각: **2026-11-12T00:44:16Z**. v1 승인 시각2026-11-12T00:22:10Z과 별도입니다.
- modelId: `repository_acceptance`, modelVersion: `2`.
- 계산 해시: `12bc56404b8506757ed58692dc8355a21135b41b98c8eef316ec76040e46c5e1`.
- 변경된 `assumed_resources`를 accepted=true로 갱신했습니다. 승인된 v2의 모든 가정이 accepted=true입니다.
- 실제 출력: [architecture.json](../../artifacts/host-acceptance/published/repository/v0002/architecture.json), [simulation.html](../../artifacts/host-acceptance/published/repository/v0002/simulation.html).
- [독립 승인 기록](host-approved/approval-v2.json), [승인된 JSON 보존본](host-approved/repository-v2.architecture.json), [두 파일 SHA-256](host-approved/v2-file-hashes.json).

승인 대상 draft에서 계산 설정을 바꾸지 않았습니다. 승인 metadata와 변경 가정의 accepted 값만 갱신했습니다. 승인 입력과 발행 JSON, HTML base64 내장 JSON의 bytes가 같습니다. 내장 fileHash는 전체 JSON SHA-256과, modelHash는 승인된 계산 해시와 일치합니다. HTML 재생성도 동일 bytes였습니다.

## 2. 통과한 검증

| 항목 | 판정 | 직접 근거 |
| --- | --- | --- |
| v1과 독립적인 v2 승인 | PASS | 다른 승인 시각·계산 해시, 실제 사용자 승인 기록 |
| 승인 입력/JSON/HTML 일치 | PASS | 발행 bytes, base64 디코딩 bytes, 두 해시 비교 |
| 발행 HTML 실제 실행 | PASS | Chromium158.0.8127.18, Firefox159.0, WebKit27.2에서 v1 두 모델+승인 v2, 총9개 조합 |
| standalone/offline | PASS | HTML만 임시 폴더로 복사, offline=true, 외부 HTTP/WS/file 요청0 |
| Metrics와 Inspector | PASS | 모든 component 수치·Fixed 시간, HTTP/E2E 카운터·p50/p95, 메시지 카운터·Broker 표가 계산 결과와 일치 |
| 결과 결정성 | PASS | Node24 반복·Node26 비교, 세 브라우저 Worker 및 Reset 결과가 canonical CLI bytes와 일치 |
| 검토 결과와 발행 v2 결과 | PASS | 승인 전 검토 결과와 승인 후 결과의 전체 canonical bytes가 같음 |
| v1 불변 | PASS | 최초 네 SHA-256이 최종 검사와 일치. 두 v0001의 JSON/HTML 변경 없음 |
| v2 파일 무결성 | PASS | 두 파일 SHA-256 기록과 최종 검사 일치 |
| 버전 구조 | PASS | prompt에는 v0001, repository에는 v0001/v0002만 존재. 각 버전은 JSON/HTML 두 파일만 포함 |
| 승인/재승인 제약 | PASS | 아래 실제 CLI 실패 사례6개와 기존 브라우저 edit→draft 테스트 |
| 전체 HANDOVER 기준 자동화 | PASS | 기존 Node24/26 단위264·통합52, 세 브라우저45, clean install/build/Skill 재현성·설치·성능 기록 |
| 이번 변경 검사 | PASS | lint·typecheck·verify:skill 및 승인 산출물9개 browser case. 제품 runtime source는 변경하지 않음 |

[발행 후 실제 브라우저 보고서](host-approved/v2-artifact-verification.json), [최종 승인 제약 및 여섯 파일 해시 확인](host-approved/final-approval-gates.json), [전체 Task/E2E 감사표](MVP-ACCEPTANCE.md)를 근거로 사용했습니다. 기존 전체 자동화와 이번 산출물 검증은 서로 다른 실행이며, 합쳐서 새 테스트 수로 표시하지 않습니다.

### v2 계산 결과와 해석

| 지표 | 승인된 v1 | 승인된 v2 |
| --- | --- | --- |
| 설정 도착률 / consumer replicas | 100/s / 1 | 200/s / 2 |
| 제공 요청 | 99 | 199 |
| HTTP 성공/실패/미완료 | 99/0/0 | 180/19/0 |
| Root E2E 성공/실패/미완료 | 99/0/0 | 180/19/0 |
| 실패율 | 0% | 19/199 = 9.5477% |
| 성공 HTTP p50/p95 | 3/3ms | 3/3ms |
| 성공 E2E p50/p95 | 763/1438ms | 688/1273ms |
| 실패 HTTP/E2E 지연 | 표본 없음 | 2ms |
| Queue 최대 backlog | 59 | 100 |
| Queue 거부 publish | 0 | 19 |
| 마지막 완료 시각 | 2488ms | 2263ms |
| 최종 backlog/in-flight | 0/0 | 0/0 |

v2의19건은 full Queue의 reject-new이며 provider 실패가 아닙니다. 2초 drain 후 수락된180건은 모두 완료됐습니다. 별도 drain0 진단에서는 E2E78성공/19실패/102미완료였고, 미완료102는 대기100+in-flight2와 일치했습니다. 이 진단은 승인된 v2의 drain2000ms를 변경하지 않습니다. [독립 Python 정수 달력 비교](host-revision/independent-queue-check.json)가 counters·적분·분위수와 일치합니다.

성공 요청의 E2E p95는 낮아졌지만 실패율은 증가했습니다. 따라서 전체 시스템 성능이 개선됐다고 판정할 수 없습니다. 도착률과 replicas가 함께 바뀌었으므로 replica 증가만의 효과로도 해석하지 않습니다.

### 승인 제약의 실제 확인

| 시도 | 결과 |
| --- | --- |
| 가정은 accepted지만 review=draft | exit2, approval-required, 출력 생성 없음 |
| v2 승인 metadata를 유지한 채 traffic201로 변경 | exit2, approval-hash, 출력 생성 없음 |
| v2 승인 metadata를 유지한 채 replicas3으로 변경 | exit2, approval-hash, 출력 생성 없음 |
| v2에 v1의 review를 재사용 | exit2, approval-hash, 출력 생성 없음 |
| approved 상태지만 가정 하나가 미수락 | exit2, unaccepted-assumption, 출력 생성 없음 |
| 이미 발행된 v2를 같은 root에 다시 발행 | exit2, 다음 버전 불일치. 기존 파일 보존 |

재승인 강제 범위는 계산 해시에 포함된 engine/simulation/components/flows/subscriptions/workloads입니다. title/view/modelVersion 등 제외 metadata 변경은 같은 계산 승인을 유지할 수 있습니다. 실제 read-only validate로 이 예외도 확인했고 새 버전을 발행하지 않았습니다. 전체 JSON의 fileHash는 별도입니다. 승인 metadata는 전자서명/인증 수단이 아니며, 실제 사용자 승인 여부는 AI host의 대화 기록으로 확인합니다.

## 3. 미충족 요구사항

| ID | 요구 | 현재 상태 | 영향 |
| --- | --- | --- | --- |
| R-01 | 최초 MVP의 요청 흐름 particle animation | 미구현 | 요청 이동과 HTTP/async 흐름을 입자로 볼 수 없음. 정식 제품 인수/Release 보류 |
| R-02 | particle 제외로 범위를 바꾼 이유·승인 근거 | 확인 불가 | 현재 HANDOVER의 제외 문구만으로 원래 합의를 변경했다고 처리할 수 없음 |

현재의 progress·active/waiting caption 갱신을 particle 구현으로 계산하지 않았습니다. [설계 차이와 이력](DESIGN-DIFFERENCES.md)에 사실·불확실성·필요 작업을 구분했습니다. HANDOVER와 코드의 애니메이션 범위를 이번에 바꾸지는 않았습니다.

## 4. 확인된 설계 차이

**Queue:** 별도 kind로 유지하는 근거가 인계 작성 중 사용자 답변에 있습니다. 일반 리소스 확장과 generic naming을 반영한 구분이며 현재 HANDOVER와 일치합니다. Kafka 모델은 단일 group, 고정 partitions/replicas, 정적 owner, partition FIFO/in-flight1, reject-new만 지원합니다. 실제 Kafka의 replication/rebalance/commit/redelivery 등은 지원하지 않습니다. Queue 결과를 Kafka 성능으로 해석하면 안 됩니다.

**Particle:** 한·영 원본 HANDOVER는 구현 시작 전에 이미 continuous/상시 애니메이션을 제외했습니다. 현재 파일은 원본 영문과 같은 SHA-256이며 M1 이후 변경되지 않았습니다. 그러나 원래 particle 요구의 제외 사유나 별도 승인 근거는 확인되지 않았습니다. §9.1의 상시 애니메이션 제외를 모든 요청 기반 particle 제외와 동일하게 해석해서는 안 됩니다. 확인 가능한 문제는 원래 요구가 인계의 구현/인수 기준으로 전달되지 않은 차이입니다. 성능·CSP 때문에 삭제됐다고 단정하지 않습니다.

## 5. 알려진 제약과 미수행 검증

- 합성 source와 가정의 계산입니다. production 배포·실제 처리량·SLA를 검증하지 않았습니다. occupied slots는 CPU 사용률이 아닙니다.
- Kafka는 위의 단순화 모델이며 retry·timeout·redelivery·rebalance·offset commit·복구를 계산하지 않습니다. 원래 별도 미래 phase의 기능을 이번 MVP 미충족으로 다시 분류하지 않습니다.
- 정확한 percentile을 보존하는 유한 budget과 DAG 모델입니다. 무한 queue·무제한 로그·자동 확장은 지원하지 않습니다.
- Node24/26, macOS arm64와 명시한 세 브라우저에서 확인했습니다. 원격 CI와 다른 OS의 실제 실행은 관찰하지 않았습니다.
- Axe A/AA smoke는 통과했지만 수동 screen-reader 인수는 하지 않았습니다.
- WebKit의 Playwright screenshot helper가 inline stylesheet를 삽입해 CSP 경고를 냅니다. WebKit 앱 검증은 screenshot 없이 수행했고 오류0입니다. CSP는 완화하지 않았습니다. Chromium/Firefox 화면은 캡처·확인했습니다.
- 초기 검증 도구의 결과 저장 위치 오류는 수정됐습니다. v1 bytes는 유지됐고 최종 버전 폴더는 JSON/HTML 두 파일뿐입니다.
- Node path API와 private owned root/cooperative lock은 악의적인 동일 OS 사용자에 의한 모든 race를 차단하는 sandbox가 아닙니다. 알 수 없는 lock/crash staging은 자동 삭제하지 않습니다.
- Skill의 로컬 discovery/copy/link/Node-only 실행은 검증했지만 GitHub/skills.sh 공개, 검색 노출, remote push, 배포는 하지 않았습니다.

## 6. 남은 작업과 Release 가능 여부

1. 원래 particle 동작 범위와 현재 §9.1의 관계를 확인해 하나의 제품 인수 기준으로 정리합니다. 권고는 원래 MVP 요구 복원입니다.
2. 승인된 기준에 따라 bounded particle 표시·reduced-motion·Pause/Reset 동작과 필요한 Worker 표시 데이터를 구현하고 테스트합니다. canonical 결과, offline/CSP, 세 브라우저, UI 응답·파일 크기 예산을 보존해야 합니다.
3. R-01을 검증하거나 사용자가 명시적으로 범위를 변경한 뒤 제품 최종 인수와 Release 여부를 결정합니다.

이는 §15로 미뤄도 되는 새 기능이라고 선언한 목록이 아닙니다. 현재 미충족인 원래 MVP 요구의 해결 절차입니다. 이번에는 조사와 보고만 수행했습니다.

**Release 권고: 정식 MVP Release 보류.** 계산·승인·배포 무결성의 기술적 검증은 통과했으며, 사용 가능한 내부 검증 후보 상태입니다. 공개/배포 권한은 별도로 받아야 하며 이번 작업에서 실행하지 않았습니다.
