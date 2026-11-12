# 설계 차이 확인

2026-11-12. 사용자 요청에 따라 기존 설계와 구현을 조사했습니다. HANDOVER나 UI/engine 동작은 변경하지 않았습니다. [근거 목록](design-history-evidence.json)을 보존했습니다.

## Queue와 Kafka

Queue는 Kafka의 내부 표현이 아닌 독립 `kind: queue`입니다. Kafka는 `kind: event-stream`, `preset: kafka-simplified`로 표현합니다. 같은 FIFO 유틸리티를 재사용해도 두 동작은 다릅니다.

이 구분은 구현 중 임의로 추가한 것이 아닙니다. 인계 문서 작성 대화에서 다음 선택이 확인됐습니다.

- 2026-11-11T11:12:53Z: HTTP Service·Database·Cache·Queue·Kafka 제안에 사용자가 “제안한 5종으로 완성”이라고 응답했습니다.
- 2026-11-11T11:16:26Z: HTTP Service·Message Consumer·Processor 분리 후 Cache/일반 Queue 제외 여부를 묻자, 사용자가 일반 리소스를 모두 추가하고 DB·NoSQL처럼 generic 이름을 사용하라고 답했습니다.
- HANDOVER §1.1/§5.1은 이를12종 generic catalog로 정리하고 Kafka를 Event Stream preset으로 명시했습니다. 이 명세가 현재 schema·engine·UI에 적용됐습니다.

| 항목 | Queue | Kafka simplified Event Stream |
| --- | --- | --- |
| backlog | 하나의 FIFO | partition별 FIFO |
| 소비 | 단일 구독의 빈 consumer slot에 전달 | partition i의 owner는 i mod C |
| 병렬성 | replicas × concurrency 슬롯 | owner concurrency와 partition당 in-flight1을 함께 제한 |
| 가득 찼을 때 | 전체 backlog capacity 기준 reject-new | 선택 partition만 검사; 다른 partition 여유를 사용하지 않음 |
| 분배 키 | 없음 | round-robin 또는 synthetic root-ID의 FNV-1a key-hash |
| replica > partition | partition 제약 없음 | 일부 replica 유휴 가능 |

현재 Kafka 범위는 고정 P/C, 단일 group/구독, partition FIFO, 정적 owner, 제한된 backlog와 publish acknowledgement입니다. replication·broker 수·ISR·batching·retention·offset/commit·rebalance·redelivery·retry·exactly-once·복구는 지원하지 않습니다. 표시 lag는 backlog+in-flight이며 실제 Kafka offset lag가 아닙니다.

기존 order-demo는 P=4인 kafka-simplified Event Stream입니다. 승인된 저장소 v1/v2는 합성 Queue 모델입니다. Queue 수락은 사용자가 명시적으로 승인한 가정이며, 실제 두 저장소의 broker 구현이 Kafka라고 증명된 것은 아닙니다. 실제 Kafka를 분석하려면 새 모델에서 kind·partition·키·ownership을 정의하고 별도 승인/버전을 받아야 합니다. 이번에는 kind를 바꾸지 않았습니다.

## Particle animation

### 확인한 차이

사용자는 최초 MVP에서 요청 흐름을 particle animation으로 보여주기로 했다고 명시했습니다. 현재 구현에는 해당 기능이 없습니다. Graph는 집계 active/waiting caption과 진행률만 갱신합니다. 한 batch에 끝나는 작은 모델은 최종 상태로 바로 이동합니다.

현재 HANDOVER §9.1의 문구는 **continuous animation / 상시 애니메이션**을 제외합니다. 이 문구만으로 모든 요청 기반 particle을 제외하기로 사용자가 승인했다고 볼 수는 없습니다. 원래 particle 요구는 현재 문서의 MVP 항목·M6 Task·검증 기준에 구체적으로 전달되지 않았습니다. 이전 인수 보고서가 현재 문구만으로 particle 제외를 충분히 설명한 것은 원래 합의와의 차이를 해소하지 못했습니다.

### 변경 시점과 이유의 확인 범위

- 인계 작업의 원본 한글/영문 HANDOVER 모두512행에서 이미 상시/continuous 애니메이션을 제외했습니다.
- 현재 checkout HANDOVER는 원본 영문과 SHA-256이 같습니다. Git 이력에서도 최초 M1 commit 이후 HANDOVER 변경은 없습니다. 따라서 제외 문구는 구현 시작 전에 인계 문서에 존재했습니다.
- HANDOVER §1.1과 작성 대화는 이전 설계 전문을 확인하지 못했고 일부 상세 규칙을 새로 정했음을 명시합니다.
- 참조 대화 “병목 분석 다이어그램”을 read_thread로 조회했으나 반환된5개 turn에는 원래 particle 합의나 제외 승인 과정이 없습니다. 현재 사용자의 원래 요구 확인은 유효하지만, 이 조회 결과를 전체 과거 대화를 확인한 증거로 쓰지는 않습니다.

**particle을 제외한 구체적 이유와 그 변경을 승인한 근거는 확인되지 않았습니다.** 성능, CSP 또는 Worker 제약 때문에 제거했다고 단정할 자료도 없습니다. 확인 가능한 문제는 최초 요구가 인계 문서와 구현·인수 기준으로 전달되지 않은 차이입니다. 작성 시점의 불완전한 이전 문맥은 확인되지만, 특정 동기를 추측해 사실로 기록하지 않습니다.

### 필요한 후속 작업

권고는 원래 MVP의 particle 요구를 복원한 뒤 인수하는 것입니다. 이는 §15 future feature로 미루는 항목이 아닙니다. 사용자의 별도 지시 전에는 문서의 범위를 축소하거나 코드를 추가하지 않습니다.

1. 원래 합의에서 실제 요청별 표시인지, 표본/집계 기반 표현인지, HTTP/async 경계를 어떻게 구분하는지 확인합니다. 현재 snapshot만으로는 각 요청의 정확한 route/cache 분기를 재구성할 수 없습니다.
2. 요청 실행 중의 제한된 particle과 항상 켜진 장식 애니메이션을 구분해 HANDOVER §9.1, M6 구현 범위와 E2E/성능 인수 기준을 정리합니다.
3. 표시용 시간축·최대 particle 수·Pause/Resume/Reset/Stop 동작·reduced-motion 대체 표시를 정의합니다. 필요한 경우 Worker의 제한된 시각화용 집계 정보를 추가하되 canonical 계산과 해시를 바꾸지 않습니다.
4. 동일 모델의 계산 bytes, offline/CSP, 세 브라우저, 상태 race, particle/DOM 수 제한, 200-node 조작, 250ms 제어 응답과5MiB 산출물 예산을 다시 검증합니다.

명시적으로 particle을 제외하는 새 범위 승인을 받는 선택도 가능하지만, 현재 그런 승인은 없습니다. 이를 이미 합의한 것으로 처리하거나 “원래 MVP 완료”로 선언하지 않습니다.

## Release 판단

현재 HANDOVER에 적힌 계산·배포 기능과 v1/v2 승인 흐름의 기술 검증은 통과했습니다. 그러나 **최초 MVP의 particle animation 요구는 미충족**입니다. 정식 MVP Release는 이 차이를 해결하거나 명시적인 범위 결정을 받을 때까지 보류하는 것이 적절합니다. 현 산출물은 계산/오프라인 검증용 후보로 사용할 수 있습니다. Remote push·배포·공개 release는 수행하지 않았습니다.
