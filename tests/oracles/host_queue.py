"""Independent integer calendar for the fixed-time approved host Queue scenarios.

No engine imports. API holds one slot for 2ms local work + 1ms acknowledgement;
arrival spacing is at least 5ms, so API contention cannot occur. Consumer service
is 5ms local work + 20ms external work. External slots equal the two-consumer
maximum, so external waiting cannot occur. Waiting capacity includes reservations.
"""
import heapq
import json
import math
from collections import deque
from pathlib import Path


def calculate(rate, consumers, drain_us):
    duration = 1_000_000
    cutoff = duration + drain_us
    events, sequence = [], 0
    waiting = deque()
    active = [None] * consumers
    arrivals, outcomes = {}, {}
    accepted = rejected = completed = maximum = 0
    backlog_area = inflight_area = 0
    previous = 0

    def schedule(time, priority, kind, job=None):
        nonlocal sequence
        sequence += 1
        heapq.heappush(events, (time, priority, sequence, kind, job))

    for job in range(1, rate):
        arrivals[job] = job * (1_000_000 // rate)
        schedule(arrivals[job] + 2_000, 1, 'publish', job)
    while events and events[0][0] <= cutoff:
        time, _, _, kind, job = heapq.heappop(events)
        occupied = sum(value is not None for value in active)
        backlog_area += (time - previous) * len(waiting)
        inflight_area += (time - previous) * occupied
        previous = time
        if kind == 'publish':
            if len(waiting) == 100:
                rejected += 1
                outcomes[job] = ('failed', 2_000)
            else:
                accepted += 1
                waiting.append([job, False])
                maximum = max(maximum, len(waiting))
                schedule(time + 1_000, 0, 'ack', job)
        elif kind == 'ack':
            for message in waiting:
                if message[0] == job:
                    message[1] = True
                    break
            schedule(time, 1, 'dispatch')
        elif kind == 'complete':
            slot = active.index(job)
            active[slot] = None
            completed += 1
            outcomes[job] = ('succeeded', time - arrivals[job])
            schedule(time, 1, 'dispatch')
        else:
            for slot, current in enumerate(active):
                if current is None and waiting and waiting[0][1]:
                    current = waiting.popleft()[0]
                    active[slot] = current
                    schedule(time + 25_000, 0, 'complete', current)
    if events:
        backlog_area += (cutoff - previous) * len(waiting)
        inflight_area += (cutoff - previous) * sum(value is not None for value in active)
        previous = cutoff
    samples = sorted(latency for outcome, latency in outcomes.values() if outcome == 'succeeded')
    latency = {f'p{p}Us': samples[math.ceil(p * len(samples) / 100) - 1] for p in (50, 95, 99)}
    latency['maxUs'] = max(samples)
    return {
        'offered': len(arrivals), 'httpSucceeded': accepted, 'failed': rejected,
        'e2eSucceeded': completed, 'e2eUnfinished': accepted - completed,
        'queuedCopies': len(waiting), 'inFlightCopies': sum(value is not None for value in active),
        'maxBacklog': maximum, 'backlogAreaUs': str(backlog_area),
        'inFlightAreaUs': str(inflight_area), 'simulatedUntilUs': previous,
        'e2eSuccessLatency': latency,
    }


if __name__ == '__main__':
    base = Path('artifacts/host-acceptance')
    comparisons = []
    for name, rate, consumers, drain, result_path in [
        ('repository-v1', 100, 1, 2_000_000, base / 'repository-v1.approved-results.json'),
        ('repository-v2', 200, 2, 2_000_000, base / 'review-v2/results.json'),
        ('diagnostic-drain0', 200, 2, 0, base / 'review-v2/diagnostic-drain0.results.json'),
    ]:
        expected = calculate(rate, consumers, drain)
        result = json.loads(result_path.read_text())
        actual = {
            'offered': result['http']['offered'], 'httpSucceeded': result['http']['succeeded'],
            'failed': result['http']['failed'], 'e2eSucceeded': result['e2e']['succeeded'],
            'e2eUnfinished': result['e2e']['unfinished'],
            'queuedCopies': result['messages']['queuedCopies'],
            'inFlightCopies': result['messages']['inFlightCopies'],
            'maxBacklog': result['brokers'][0]['maxBacklog'],
            'backlogAreaUs': result['brokers'][0]['backlogAreaUs'],
            'inFlightAreaUs': result['brokers'][0]['inFlightAreaUs'],
            'simulatedUntilUs': result['simulatedUntilUs'],
            'e2eSuccessLatency': {key: result['e2e']['successLatency'][key] for key in expected['e2eSuccessLatency']},
        }
        assert actual == expected, (name, actual, expected)
        assert result['e2e']['failed'] == expected['failed']
        assert result['http']['unfinished'] == 0
        assert result['messages']['acceptedCopies'] == expected['httpSucceeded']
        assert result['messages']['rejectedPublishes'] == expected['failed']
        assert result['messages']['failedCopies'] == 0
        assert result['messages']['acceptedCopies'] == sum(result['messages'][key] for key in ('completedCopies', 'failedCopies', 'queuedCopies', 'inFlightCopies'))
        comparisons.append({'scenario': name, 'pass': True, 'independentExpected': expected})
    target = Path('docs/verification/host-revision/independent-queue-check.json')
    target.write_text(json.dumps({'pass': True, 'oracle': 'tests/oracles/host_queue.py', 'comparisons': comparisons}, indent=2) + '\n')
    print(json.dumps({'pass': True, 'scenarios': len(comparisons)}))
