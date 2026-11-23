import type { Distribution, RoutingDistribution } from '@architecture-simulation/contract';
import { portableCos, portableExp, portableLog, portableLog1p, portableSqrt, TAU } from './math';
import type { RandomStream } from './random';

export interface Sample { timeUs: number; clamped: boolean }
export type DurationSampler = (random: RandomStream) => Sample;

/** Convert units once; quantize sampled durations once, never accumulate float ms. */
export function compileDistribution(distribution: Distribution | RoutingDistribution, allowZero = false): DurationSampler {
  if (distribution.kind === 'fixed' || (distribution.kind === 'lognormal' && distribution.stddevMs === 0)) {
    const rawUs = (distribution.kind === 'fixed' ? distribution.valueMs : distribution.meanMs) * 1_000;
    const minimum = allowZero && rawUs === 0 ? 0 : 1;
    const timeUs = Math.max(minimum, Math.round(rawUs));
    return () => ({ timeUs, clamped: rawUs < minimum });
  }
  if (distribution.kind === 'uniform') {
    const minUs = distribution.minMs * 1_000; const rangeUs = distribution.maxMs * 1_000 - minUs;
    return random => {
      const value = minUs + random.uniform() * rangeUs;
      return { timeUs: Math.max(1, Math.round(value)), clamped: value < 1 };
    };
  }
  const meanUs = distribution.meanMs * 1_000;
  const stddevUs = distribution.stddevMs * 1_000;
  const maximumUs = Math.max(1, distribution.maxMs * 1_000);
  const logMean = portableLog(meanUs);
  const logVarianceRatio = 2 * (portableLog(stddevUs) - logMean);
  const sigmaSquared = logVarianceRatio > 0 ? logVarianceRatio + portableLog1p(portableExp(-logVarianceRatio)) : portableLog1p(portableExp(logVarianceRatio));
  const sigma = portableSqrt(sigmaSquared);
  const mu = logMean - sigmaSquared / 2;
  return random => {
    const first = random.uniform(); const second = random.uniform();
    const normal = portableSqrt(-2 * portableLog(first)) * portableCos(TAU * second);
    const value = portableExp(mu + sigma * normal);
    return { timeUs: Math.max(1, Math.round(Math.min(maximumUs, Math.max(1, value)))), clamped: value < 1 || value > maximumUs };
  };
}
