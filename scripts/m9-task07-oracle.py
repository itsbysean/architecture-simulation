"""Compare fresh Task07 regression outputs with the historical fixed Queue oracle.

Import its calculation function only. Its historical __main__ writer must not run.
This is a calculation regression check, not new host consent or publication.
"""
import hashlib
import importlib.util
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.dont_write_bytecode = True
root = Path(__file__).resolve().parents[1]
oracle_path = root / 'tests/oracles/host_queue.py'
oracle_hash = hashlib.sha256(oracle_path.read_bytes()).hexdigest()
spec = importlib.util.spec_from_file_location('task07_queue_oracle', oracle_path)
oracle = importlib.util.module_from_spec(spec)
spec.loader.exec_module(oracle)
rows = []
for name, rate, replicas in [('repository-v1', 100, 1), ('repository-v2', 200, 2)]:
    result_path = root / f'artifacts/m9-task07/regression/{name}.node24.0.results.json'
    result = json.loads(result_path.read_text())
    expected = oracle.calculate(rate, replicas, 2_000_000)
    actual = {
        'offered': result['http']['offered'],
        'httpSucceeded': result['http']['succeeded'],
        'failed': result['http']['failed'],
        'e2eSucceeded': result['e2e']['succeeded'],
        'e2eUnfinished': result['e2e']['unfinished'],
        'queuedCopies': result['messages']['queuedCopies'],
        'inFlightCopies': result['messages']['inFlightCopies'],
        'maxBacklog': result['brokers'][0]['maxBacklog'],
        'backlogAreaUs': result['brokers'][0]['backlogAreaUs'],
        'inFlightAreaUs': result['brokers'][0]['inFlightAreaUs'],
        'simulatedUntilUs': result['simulatedUntilUs'],
        'e2eSuccessLatency': {
            key: result['e2e']['successLatency'][key]
            for key in expected['e2eSuccessLatency']
        },
    }
    assert actual == expected, (name, actual, expected)
    assert result['e2e']['failed'] == expected['failed']
    assert result['http']['unfinished'] == 0
    assert result['messages']['acceptedCopies'] == expected['httpSucceeded']
    assert result['messages']['rejectedPublishes'] == expected['failed']
    assert result['messages']['failedCopies'] == 0
    assert result['messages']['acceptedCopies'] == sum(
        result['messages'][key]
        for key in ('completedCopies', 'failedCopies', 'queuedCopies', 'inFlightCopies')
    )
    rows.append({
        'scenario': name, 'inputResult': str(result_path.relative_to(root)),
        'independentExpected': expected, 'pass': True,
    })
assert hashlib.sha256(oracle_path.read_bytes()).hexdigest() == oracle_hash
output = root / 'artifacts/m9-task07/regression/independent-queue-check.json'
with output.open('x') as stream:
    json.dump({
        'recordedAtUtc': datetime.now(timezone.utc).isoformat(),
        'purpose': 'Fresh installed-runtime regression; not new Task07 model approval.',
        'oracle': 'tests/oracles/host_queue.py', 'oracleSha256': oracle_hash,
        'method': 'Import calculate() only; historical main writer not executed.',
        'scope': 'Fixed API2ms+ack1ms, Queue100, Consumer5ms+Mailer20ms, '
                 'drain2000ms; (100/s,1 consumer) and (200/s,2 consumers) only.',
        'comparisons': rows, 'pass': True,
    }, stream, indent=2)
    stream.write('\n')
print('Task07 independent Queue oracle comparison: 2 PASS')
