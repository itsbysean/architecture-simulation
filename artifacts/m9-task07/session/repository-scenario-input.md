# Actual Task07 repository / combined-input scenario selection

Current-user input observed UTC:2026-11-16T06:29:03Z, from Main's first UTC
clock call after the message. This is a scenario-input observation, **not model
approval**. A separate transport receipt timestamp is not exposed by the host.

The actual current-user message is retained verbatim below.

> # Task07 — Repository & Combined Input Scenario Selection
>
> 추천 선택지 1번을 선택합니다.
>
> 기존 M8과 동일한 기준 모델 및 revision configuration을 사용하세요.
>
> ## Baseline — Repository v1
>
> - Constant traffic: 100 requests/s
> - Consumer replicas: 1
>
> ## Planned Revision — Repository v2
>
> - Constant traffic: 200 requests/s
> - Consumer replicas: 2
>
> Revision에서 변경할 configuration paths:
>
> - /workloads/0/traffic/rps: 100 → 200
> - /components/2/config/replicas: 1 → 2
>
> 나머지 configuration은 제시된 M8 기준 설정을 draft 후보로 유지하세요.
>
> - Order API: Fixed 2ms, replicas 1, concurrency 1, waiting capacity 100
> - Queue: waiting capacity 100, Fixed acknowledgement 1ms
> - Consumer: Fixed local processing 5ms, replica당 concurrency 1, 자체 waiting capacity 0
> - Mail provider: Fixed 20ms, concurrency 2, waiting capacity 100, failure probability 0
> - Simulation duration: 1000ms
> - Drain duration: 2000ms
> - Sampling interval: 100ms
> - Seed: 42
> - maxEvents: 5000000
> - maxActiveRoots: 200000
> - maxMessages: 500000
> - Finite FIFO waiting queues
> - Reject-new policy
> - Consumer 대기는 broker에 유지
>
> 분석 대상 repository는 명시적으로 제공된 다음 두 synthetic repository로 제한합니다.
>
> - repo_api: fixtures/host/api
> - repo_worker: fixtures/host/worker
>
> Repository Acceptance와 Combined Input Acceptance를 하나의 실제 host session에서 검증하는 방식을 선택합니다.
>
> Repository에서 확인한 source facts와 이번에 사용자가 제공한 traffic 및 replica configuration을 동일 모델에 결합하되, 각각의 provenance를 명확하게 구분하세요.
>
> 다음 사항을 draft model의 assumptions로 명시하세요.
>
> - 두 repository가 동일한 shared broker를 사용한다는 가정
> - Broker를 Queue component로 표현한다는 가정
> - publish()의 완료 시점을 broker acknowledgement로 해석한다는 가정
> - HTTP는 broker acknowledgement 이후 완료하고, notification 완료는 Root E2E에만 포함한다는 가정
> - Processing time, replica 수, concurrency, waiting capacity 및 failure probability가 실제 측정값이 아니라 simulation configuration이라는 점
>
> 원래 자연어 설명과 코드의 HTTP completion boundary 차이를 숨기지 마세요.
>
> 이번 시나리오에서는 M8과 동일한 broker acknowledgement 기반 HTTP completion 해석을 draft 후보로 선택합니다.
>
> Kafka 사용, 실제 broker deployment 또는 실제 production performance를 확인된 사실로 주장하지 마세요.
>
> 기존 M8 모델과 동일한 calculation configuration 및 component IDs/labels를 유지할 수 있다면 전체 canonical result 및 calculation-model hash를 비교하세요.
>
> 다만 provenance 및 새로운 approval metadata는 이번 실제 Task07 session에 맞게 기록해야 합니다.
>
> 기존 M8 approval은 재사용하지 마세요.
>
> 이번 응답은 scenario input 및 draft 작성에 대한 선택입니다.
>
> Repository v1 모델의 최종 publication 승인이 아닙니다.
>
> 먼저 Repository v1 draft를 작성하고 다음 내용을 포함한 검토서를 채팅에 직접 제시하세요.
>
> 1. Architecture 및 request flow
> 2. Repository별 source facts와 provenance
> 3. User-provided configuration
> 4. 전체 component configuration
> 5. 모든 assumptions 및 영향
> 6. HTTP/Root E2E completion boundary
> 7. 계산 결과 및 independent verification
> 8. Calculation-model hash
> 9. Draft JSON SHA-256
> 10. 정확한 proposed publication root 및 versioned output paths
> 11. 기존 M8 repository v1과의 차이 및 canonical result 비교
>
> 검토서를 제시한 후 실제 사용자 승인을 기다리세요.
>
> Repository v1 승인 이전에는 최종 artifact를 발행하지 마세요.
>
> Repository v2는 v1 발행 및 검증 이후 별도의 revision review와 사용자 재승인을 거쳐야 합니다.
>
> 이번에 revision 비교값을 선택한 것을 v2 모델 승인으로 간주하지 마세요.
>
> 기존 natural-language v1 승인 산출물, M8 승인 산출물 및 이전 검증 기록을 보존하세요.
>
> 기존 M9-Task07 실행 범위와 remote push, Git tag, 배포, 공개 Release 금지 조건을 유지합니다.
