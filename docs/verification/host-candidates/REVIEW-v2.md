# 저장소 모델 v2 재검토 — 승인 전 draft

이 변경은 v1의 실제 승인과 발행 후 새 버전으로 검증합니다. 현재는 검토 가능한 draft와 미리보기만 준비했습니다. v1 승인을 이 모델에 자동으로 재사용하지 않습니다.

[모델 JSON](repository-v2.draft.json) · [HTML 미리보기](../../../artifacts/host-acceptance/repository-v2.preview.html) · [실행 결과](../../../artifacts/host-acceptance/repository-v2.results.json)

| 항목 | v1 | v2 |
| --- | --- | --- |
| modelId | repository_acceptance | 동일 |
| modelVersion | 1 | 2 |
| 도착률 | Constant100/s | Constant200/s |
| notification consumer replicas | 1 | 2 |
| Consumer replica당 concurrency | 1 | 동일 |
| Queue capacity | 100 | 동일 |
| API / broker ack / consumer / mail 처리 | 2 / 1 / 5 / 20ms Fixed | 동일 |
| Mail provider concurrency | 2 | 동일 |
| duration / drain / sample / seed | 1000 / 2000 / 100ms / 42 | 동일 |

나머지 계산 설정과 비동기 경계는 v1 검토서와 같습니다. 같은 Queue를 쓴다는 가정, HTTP acknowledgement 후 종료, 측정되지 않은 고정 처리 시간, finite queue/reject-new 및 미지원 동작 한계를 다시 수락해야 합니다.

- v1 계산 해시: `ee86740b1f4887499e95d1279299b90ad86bbd18a88f45bdeaa9e5d78c5d09d6`.
- v2 계산 해시: `12bc56404b8506757ed58692dc8355a21135b41b98c8eef316ec76040e46c5e1`.
- 제안 출력: `/Users/sean/Documents/projects/architecture-simulation/artifacts/host-acceptance/published/repository/v0002/architecture.json` 및 `simulation.html`.
- 모델 결과: 제공199개, HTTP/E2E 성공180·실패19·미완료0. Queue가 가득 찬19건을 거절했습니다. 성공 HTTP3ms, 성공 E2E p50 688ms·p95 1273ms. 실패 지연은 별도 표본입니다. 최종 완료2263ms.
- 이 결과는 가정의 계산입니다. replica 증가에 따라 실제 서비스가 같은 비율로 빨라진다는 보장은 없습니다.

새로 승인하면 현재 UTC 시각과 **v2 해시**를 기록하고 accepted 가정을 갱신한 후 새 버전 쌍을 로컬 생성합니다. 기존 v0001은 변경하지 않습니다.
