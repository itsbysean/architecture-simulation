// Portable mathVersion 1.0.0. Fixed operation order, IEEE-754 binary64 arithmetic.
// No host transcendental functions. See docs/contracts/engine-v1.md.
const LN2_HI = 0.6931471803691238;
const LN2_LO = 1.9082149292705877e-10;
const LOG2_E = 1.4426950408889634;
const PI_2_HI = 1.5707963267341256;
const PI_2_LO = 6.077100506506192e-11;
export const TAU = 6.283185307179586;
const bits = new DataView(new ArrayBuffer(8));

function powerOfTwo(exponent: number): number {
  if (exponent > 1023) return Infinity;
  if (exponent < -1074) return 0;
  if (exponent < -1022) return powerOfTwo(exponent + 52) * 2.220446049250313e-16;
  bits.setUint32(0, (exponent + 1023) << 20, false); bits.setUint32(4, 0, false);
  return bits.getFloat64(0, false);
}

function decompose(value: number): [number, number] {
  let adjustment = 0;
  if (value < 2.2250738585072014e-308) { value *= 4503599627370496; adjustment = -52; }
  bits.setFloat64(0, value, false);
  const high = bits.getUint32(0, false);
  const exponent = ((high >>> 20) & 0x7ff) - 1023 + adjustment;
  bits.setUint32(0, (high & 0xfffff) | 0x3ff00000, false);
  return [bits.getFloat64(0, false), exponent];
}

export function portableLog(value: number): number {
  if (value === 0) return -Infinity;
  if (value < 0 || Number.isNaN(value)) return NaN;
  if (value === Infinity) return Infinity;
  let [mantissa, exponent] = decompose(value);
  if (mantissa > 1.4142135623730951) { mantissa *= 0.5; exponent++; }
  const z = (mantissa - 1) / (mantissa + 1);
  const z2 = z * z;
  let term = z; let sum = z;
  for (let odd = 3; odd <= 41; odd += 2) { term *= z2; sum += term / odd; }
  return exponent * LN2_HI + (2 * sum + exponent * LN2_LO);
}

export function portableLog1p(value: number): number {
  if (Math.abs(value) > 0.5) return portableLog(1 + value);
  const z = value / (2 + value); const z2 = z * z;
  let term = z; let sum = z;
  for (let odd = 3; odd <= 61; odd += 2) { term *= z2; sum += term / odd; }
  return 2 * sum;
}

export function portableSqrt(value: number): number {
  if (value === 0 || value === Infinity) return value;
  if (value < 0 || Number.isNaN(value)) return NaN;
  let [mantissa, exponent] = decompose(value);
  if (exponent % 2 !== 0) { mantissa *= 2; exponent--; }
  let root = (mantissa + 1) * 0.5;
  for (let i = 0; i < 8; i++) root = 0.5 * (root + mantissa / root);
  return root * powerOfTwo(exponent / 2);
}

export function portableExp(value: number): number {
  if (Number.isNaN(value)) return NaN;
  if (value > 709.782712893384) return Infinity;
  if (value < -745.1332191019411) return 0;
  const exponent = Math.round(value * LOG2_E);
  const remainder = (value - exponent * LN2_HI) - exponent * LN2_LO;
  let term = 1; let sum = 1;
  for (let i = 1; i <= 24; i++) { term *= remainder / i; sum += term; }
  if (exponent === 1024) return (sum * 2) * powerOfTwo(1023);
  if (exponent < -1022) return (sum * powerOfTwo(exponent + 52)) * 2.220446049250313e-16;
  return sum * powerOfTwo(exponent);
}

/** Required domain: Box–Muller angles in [0, 2π]. */
export function portableCos(angle: number): number {
  if (!Number.isFinite(angle) || Math.abs(angle) > TAU) throw new RangeError('Cosine angle is outside the portable domain.');
  const quadrant = Math.round(angle * 0.6366197723675814);
  const x = (angle - quadrant * PI_2_HI) - quadrant * PI_2_LO;
  const xx = -x * x;
  let cosine = 1; let cosTerm = 1;
  let sine = x; let sinTerm = x;
  for (let i = 1; i <= 10; i++) {
    cosTerm *= xx / ((2 * i - 1) * (2 * i)); cosine += cosTerm;
    sinTerm *= xx / ((2 * i) * (2 * i + 1)); sine += sinTerm;
  }
  switch ((quadrant % 4 + 4) % 4) {
    case 0: return cosine;
    case 1: return -sine;
    case 2: return -cosine;
    default: return sine;
  }
}
