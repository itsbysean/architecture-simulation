import Ajv2020 from 'ajv/dist/2020.js';
import schema from '../schema/architecture.schema.json' with { type: 'json' };
import { InputError, pointerToken } from './diagnostics';
import type { Diagnostic } from './diagnostics';
import type { Architecture } from './generated/architecture';
import { inspectJson, parseJson } from './json';
import { validateSemantics } from './semantics';
import type { BudgetEstimate, ValidationPurpose } from './semantics';
import { schemaForCompiler } from './schema-compiler';

const ajv = new Ajv2020({ allErrors: true, strict: true, strictNumbers: true, ownProperties: true, discriminator: true });
const structural = ajv.compile<Architecture>(schemaForCompiler(schema));

export { schema as architectureSchema };

export type ValidationResult =
  | { ok: true; model: Architecture; diagnostics: Diagnostic[]; estimate: BudgetEstimate }
  | { ok: false; diagnostics: Diagnostic[] };

function failure(error: unknown): ValidationResult {
  if (!(error instanceof InputError)) throw error;
  return { ok: false, diagnostics: [{ code: error.code, path: error.path, message: error.message, severity: 'error' }] };
}

/** No coercion, default injection, mutation, remote refs, or automatic approval. */
export function validateArchitecture(input: unknown, purpose: ValidationPurpose = 'draft'): ValidationResult {
  try { inspectJson(input); }
  catch (error) { return failure(error); }
  if (!structural(input)) {
    return {
      ok: false,
      diagnostics: (structural.errors ?? []).slice(0, 100).map(error => ({
        code: `schema-${error.keyword}`,
        path: error.instancePath + (error.keyword === 'additionalProperties' ? `/${pointerToken(String(error.params['additionalProperty']))}` : error.keyword === 'required' ? `/${pointerToken(String(error.params['missingProperty']))}` : ''),
        message: error.message ?? 'Input does not match the schema.',
        severity: 'error'
      }))
    };
  }
  const { diagnostics, estimate } = validateSemantics(input, purpose);
  if (diagnostics.some(item => item.severity === 'error')) return { ok: false, diagnostics };
  return { ok: true, model: input, diagnostics, estimate };
}

export function parseArchitecture(input: string | Uint8Array, purpose: ValidationPurpose = 'draft'): ValidationResult {
  try { return validateArchitecture(parseJson(input), purpose); }
  catch (error) { return failure(error); }
}
