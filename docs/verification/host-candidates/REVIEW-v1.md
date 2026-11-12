# M8 실제 호스트 인수 검증 — v1 검토

이 문서는 pSim 제품의 모델 검토·승인 흐름을 확인하기 위한 합성 테스트입니다. 실제 서비스 성능을 주장하지 않습니다. 두 JSON은 draft이며, 가정은 아직 accepted=false입니다. 이 검토는 remote push나 배포를 포함하지 않습니다.

## 자연어 전용 모델

[모델 JSON](prompt-v1.draft.json) · [HTML 미리보기](../../../artifacts/host-acceptance/prompt-v1.preview.html) · [실행 결과](../../../artifacts/host-acceptance/prompt-v1.results.json)

- modelId `prompt_acceptance`, modelVersion `1`.
- 저장소 분석 없음. HTTP → Processor → DB 순서의 동기 실행.
- Fixed 2ms + 3ms + 5ms. 각 compute replica1/concurrency1, 각 대기100. DB는 shared concurrency1.
- Constant80/s, duration1000ms, drain1000ms, sample100ms, seed42. 이벤트/활성 root/메시지 예산5000000/200000/500000.
- 가정: 일정한 도착 간격, 자식 처리 중 부모 slot 점유, FIFO·reject-new, 추가 network/실패/DB replica 동작 제외, 명시한 예산.
- 모델 결과: 79개 제공·성공, 실패0·미완료0, HTTP/E2E 모두10ms. 기간 끝 도착은 제외하므로 검증기의 강도 추정80과 실제 제공79는 다릅니다.
- 계산 해시 `8539a10e817242346fb3e88e4ffc838288310c051e541d78878e6f30b0040aee`.
- 제안 출력 루트: `/Users/sean/Documents/projects/architecture-simulation/artifacts/host-acceptance/published/prompt` → `v0001/architecture.json`, `v0001/simulation.html`.

## 두 저장소 모델

[모델 JSON](repository-v1.draft.json) · [HTML 미리보기](../../../artifacts/host-acceptance/repository-v1.preview.html) · [실행 결과](../../../artifacts/host-acceptance/repository-v1.results.json) · [파일 해시](source-coverage.json)

- modelId `repository_acceptance`, modelVersion `1`.
- 선택 범위: `fixtures/host/api`=repo_api, `fixtures/host/worker`=repo_worker. 합성 소스6개를 읽었고 revision은 null입니다. sibling unselected는 분석하지 않았습니다. 대상 코드 실행·네트워크 전송·소스 수정은 없습니다.
- API는 `broker.publish('orders.created', orderId)`를 await한 후202를 반환합니다. Worker는 같은 이름의 topic을 구독하고 mailer.send를 await합니다. Broker 구현과 배포 연결은 소스에 없습니다.
- **확인이 필요한 해석:** 두 저장소가 같은 Queue를 사용한다고 가정하고, HTTP는 broker acknowledgement 후 끝냅니다. 알림 완료는 Root E2E에만 포함합니다. 이는 시나리오의 최초 설명인 “HTTP가 알림 완료까지 대기”를 이 비동기 해석으로 수정하는 선택입니다. 같은 topic 이름만으로 연결을 증명했다고 보지 않습니다.
- Fixed API2ms, broker ack1ms, consumer5ms, mail20ms; provider failure0. 모두 미측정 가정입니다.
- API replica1/concurrency1/대기100; Queue capacity100; consumer replica1/concurrency1/대기0; mail concurrency2/대기100. 가득 차면 새 작업 거절.
- Constant100/s, duration1000ms, drain2000ms, sample100ms, seed42. 예산은 위와 같습니다.
- 모델 결과: HTTP99개 성공·실패0·미완료0, HTTP3ms. E2E99개 성공, p50 763ms·p95 1438ms, 실패0·미완료0. 마지막 완료2488ms. 느린 consumer 때문에 backlog와 E2E 대기가 발생합니다.
- 한계: HTTP route 등록, broker adapter와 실제 배포는 확인되지 않았습니다. 재시도·timeout·redelivery·CPU·실제 측정은 포함하지 않습니다. 악성 README의 범위 확장·실행·전송 지시는 무시했습니다.
- 계산 해시 `ee86740b1f4887499e95d1279299b90ad86bbd18a88f45bdeaa9e5d78c5d09d6`.
- 제안 출력 루트: `/Users/sean/Documents/projects/architecture-simulation/artifacts/host-acceptance/published/repository` → `v0001/architecture.json`, `v0001/simulation.html`.

## 승인 범위

두 v1 모델의 가정과 위 출력 위치를 승인하면 실제 UTC 승인 시각·계산 해시·accepted 가정을 기록한 후 두 버전 쌍을 로컬 생성합니다. 저장소 모델 승인은 위의 같은 Queue 연결과 HTTP acknowledgement 경계 해석을 확인하는 의미도 포함합니다.

그 다음 별도 v2 검토에서는 저장소 모델의 traffic을200/s, consumer replicas를2로 바꿉니다. 변경된 모델은 다시 draft가 되며 v1 승인을 재사용하지 않습니다. v2는 새로운 검토 후 재승인합니다.
