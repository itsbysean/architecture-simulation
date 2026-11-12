# 저장소 모델 v2 — 별도 승인 요청

> 이 문서는 승인 전 검토 기록입니다. 이후 사용자가 v2를 독립 승인했으며2026-11-12T00:44:16Z에 승인 기록과 v0002 발행을 완료했습니다. [승인 기록](../host-approved/approval-v2.json)과 [최종 M8 보고서](../M8-FINAL-ACCEPTANCE.md)를 참고하십시오. 아래 draft JSON과 결과는 당시 검토 증거로 보존합니다.

**현재 상태: draft, 미발행. v1 모델 승인을 재사용하지 않았습니다.** approvedModelHash와 approvedAt은 null입니다. 승인된 기존 연결·HTTP 경계·시간·실행 가정은 그대로이며, 내용이 바뀐 자원 가정은 accepted=false입니다. 기존 가정의 수락 이력은 새 계산 모델에 대한 승인을 대신하지 않습니다.

[v2 JSON](architecture.json) · [standalone HTML 미리보기](../../../artifacts/host-acceptance/review-v2/simulation.html) · [계산 결과](results.json) · [정확한 변경 목록](changes.json)

| 설정 | 승인된 v1 | v2 draft |
| --- | --- | --- |
| modelId | repository_acceptance | 동일 |
| modelVersion | 1 | 2 |
| workload | Constant100 requests/s | Constant200 requests/s |
| notification consumer replicas | 1 | 2 |
| replica당 concurrency | 1 | 동일 |
| Queue capacity | 100 | 동일 |
| API/ack/consumer/mail Fixed 시간 | 2/1/5/20ms | 동일 |
| API replicas/concurrency/대기 | 1/1/100 | 동일 |
| consumer 대기 | 0, broker에 보관 | 동일 |
| mail concurrency/대기/실패 확률 | 2/100/0 | 동일 |
| duration/drain/sample/seed | 1000/2000/100ms/42 | 동일 |
| 이벤트/활성 root/메시지 예산 | 5000000/200000/500000 | 동일 |

계산 설정 차이는 `/workloads/0/traffic/rps`와 `/components/2/config/replicas` 두 곳뿐임을 재귀 비교했습니다. 같은 Queue와 acknowledgement 후 HTTP 완료, 알림 완료를 Root E2E에 포함하는 경계도 유지했습니다. topology·distribution·시간·capacity·seed·drain은 변경하지 않았습니다.

- v1 계산 해시: `ee86740b1f4887499e95d1279299b90ad86bbd18a88f45bdeaa9e5d78c5d09d6`.
- v2 계산 해시: `12bc56404b8506757ed58692dc8355a21135b41b98c8eef316ec76040e46c5e1`.
- 승인 후 제안 출력: `/Users/sean/Documents/projects/architecture-simulation/artifacts/host-acceptance/published/repository/v0002/architecture.json` 및 `simulation.html`.

## 계산 결과

| 지표 | v1 | v2 draft |
| --- | --- | --- |
| 제공 요청 | 99 | 199 |
| HTTP 성공/실패/미완료 | 99/0/0 | 180/19/0 |
| Root E2E 성공/실패/미완료 | 99/0/0 | 180/19/0 |
| HTTP/E2E 실패율 | 0% | 19/199 = 9.5477% |
| 성공 HTTP p50/p95 | 3/3ms | 3/3ms |
| 성공 E2E p50/p95 | 763/1438ms | 688/1273ms |
| 실패 HTTP/E2E 지연 | 표본 없음 | 모두2ms |
| 최대 Queue backlog | 59 | 100, capacity 도달 |
| 거부 publish | 0 | 19 |
| 최종 backlog/in-flight | 0/0 | 0/0 |
| 마지막 완료 시각 | 2488ms | 2263ms |

도착은 t=0에 강제로 만들지 않고 duration 끝 도착을 제외합니다. 따라서200/s를1000ms 실행하면199건입니다. Queue가 가득 찬19건은 publish acknowledgement 전에 거부되므로 HTTP와 E2E 모두 실패합니다. mail provider 실패는0건입니다. 실패 지연은 성공 지연 분위수와 섞지 않았습니다.

2초 drain이 있어 수락된180건은 최종 완료됩니다. 별도의 **drain=0 진단 변형**에서는 HTTP180성공/19실패/0미완료, E2E78성공/19실패/**102미완료**였습니다. 그102건은 Queue 대기100+consumer in-flight2와 일치합니다. 이 진단은 미완료 계수 검증용이며 **제안 v2의 drain2000ms를 변경하지 않습니다.**

[독립 Python 정수 달력](../../../tests/oracles/host_queue.py)은 v1/v2/짧은 drain의 완료 수·거절·backlog·in-flight·시간 적분·E2E 분위수와 engine 결과가 일치함을 확인했습니다. [비교 기록](independent-queue-check.json)을 참고하십시오. 세 브라우저 Worker와 Node24/26 재실행 결과도 일치했습니다.

v1 네 파일의 SHA-256은 모든 검증 이후에도 [최초 기록](../host-approved/v1-file-hashes.json)과 같습니다. v0001은 변경하지 않았고 v0002는 만들지 않았습니다. [승인 없는 발행 거부](publication-rejected.json)도 확인했습니다.

이 모델은 승인된 가정의 계산이며 실제 Kafka나 production 처리량 보장이 아닙니다. Queue는 별도 컴포넌트이고 Kafka preset이 아닙니다. 연속 요청 애니메이션은 HANDOVER §9.1의 MVP 범위 밖이며 현재 UI는 집계 상태와 결과만 갱신합니다.

이 v2 모델의 변경된 자원 가정·계산 결과·제안 출력 위치를 **별도로 승인**하면 현재 UTC 시각과 v2 계산 해시를 기록한 뒤 발행합니다. 승인 전에는 draft와 미발행 상태를 유지합니다.
