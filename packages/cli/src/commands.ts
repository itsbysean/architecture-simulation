import { resolve } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { architectureSchema, canonicalJson, ENGINE_VERSION, LIMITS, MATH_VERSION, modelHash, parseArchitecture, SCHEDULE_VERSION, SCHEMA_VERSION, validateSimulationResult } from '@architecture-simulation/contract';
import type { Diagnostic } from '@architecture-simulation/contract';
import { Simulation } from '@architecture-simulation/engine';
import { buildHtml } from '@architecture-simulation/builder';
import { FileConflictError, InputSizeError, readModelBytes, writeNewFile } from './files';
import { PublicationInputError, publish } from './publish';

export const CLI_VERSION = '0.1.0';
export interface CommandIO { stdout: (text: string) => void; stderr: (text: string) => void }
interface Arguments { command: string; json: boolean; input?: string; output?: string; outputRoot?: string }
class CommandError extends Error {
  constructor(readonly exitCode: number, readonly diagnostics: Diagnostic[]) { super('Command failed.'); }
}
const diagnostic = (code: string, path: string, message: string, severity: Diagnostic['severity'] = 'error'): Diagnostic => ({ code, path, message, severity });
const help = `Architecture Simulation ${CLI_VERSION}

Usage: node architecture-simulation.mjs <command> [options]

Commands:
  schema                         Print the architecture JSON Schema
  validate --input <path>         Validate a draft or reviewed model
  run --input <path> [--output <path>]  Run the deterministic engine
  build --input <path> --output <path>  Create standalone offline HTML
  publish --input <path> --output-root <path>  Create an approved version pair
  help, --help                   Show this help
  version, --version             Show supported versions

Options:
  --json                         Emit {ok,command,data,diagnostics}

Outputs are created exclusively; existing files are never overwritten.
Run results describe model assumptions, not measured system performance.
`;

function argumentsFrom(argv: string[]): Arguments {
  const parsed: Arguments = { command: '', json: false };
  const seen = new Set<string>();
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index]!;
    if (argument === '--json') { if (parsed.json) throw new CommandError(2, [diagnostic('argument', `/argv/${index}`, 'Duplicate option.')]); parsed.json = true; }
    else if (argument === '--help' || argument === '-h') parsed.command = 'help';
    else if (argument === '--version' || argument === '-v') parsed.command = 'version';
    else if (argument === '--input' || argument === '--output' || argument === '--output-root') {
      const value = argv[++index];
      if (!value || value.startsWith('--') || value.includes('\0') || seen.has(argument)) throw new CommandError(2, [diagnostic('argument', `/argv/${index}`, 'Option requires one path and cannot be repeated.')]);
      seen.add(argument);
      if (argument === '--input') parsed.input = value;
      else if (argument === '--output') parsed.output = value;
      else parsed.outputRoot = value;
    } else if (!argument.startsWith('-') && parsed.command === '') parsed.command = argument;
    else throw new CommandError(2, [diagnostic('argument', `/argv/${index}`, 'Unknown argument.')]);
  }
  parsed.command ||= 'help';
  if (!['help', 'version', 'schema', 'validate', 'run', 'build', 'publish'].includes(parsed.command)) throw new CommandError(2, [diagnostic('command', '/argv', 'Unknown command.')]);
  if (['validate', 'run', 'build', 'publish'].includes(parsed.command) && !parsed.input) throw new CommandError(2, [diagnostic('argument', '/argv', 'This command requires --input.')]);
  if ((!['validate', 'run', 'build', 'publish'].includes(parsed.command) && parsed.input) || (!['run', 'build'].includes(parsed.command) && parsed.output) || (parsed.command !== 'publish' && parsed.outputRoot)) throw new CommandError(2, [diagnostic('argument', '/argv', 'Option does not apply to this command.')]);
  if ((parsed.command === 'build' && !parsed.output) || (parsed.command === 'publish' && !parsed.outputRoot)) throw new CommandError(2, [diagnostic('argument', '/argv', 'This command requires an output target.')]);
  if (parsed.input && parsed.output && resolve(parsed.input) === resolve(parsed.output)) throw new CommandError(3, [diagnostic('output-conflict', '/argv', 'Input and output must be different files.')]);
  return parsed;
}

/** Returns an exit code. No process.exit, target commands, shell strings, or auto-approval. */
export async function main(argv: string[], io: CommandIO = { stdout: text => process.stdout.write(text), stderr: text => process.stderr.write(text) }): Promise<number> {
  let args: Arguments = { command: argv.find(argument => !argument.startsWith('-')) ?? 'help', json: argv.includes('--json') };
  const emit = (ok: boolean, data: unknown, diagnostics: Diagnostic[], plain?: string): void => {
    if (args.json) io.stdout(canonicalJson({ ok, command: args.command, data, diagnostics }));
    else {
      if (plain !== undefined) io.stdout(plain);
      for (const item of diagnostics) io.stderr(`${item.severity}: ${item.code} ${item.path}: ${item.message}\n`);
    }
  };
  try {
    if (Number(process.versions.node.split('.')[0]) < 24) throw new CommandError(2, [diagnostic('node-version', '', 'Node.js 24 or newer is required.')]);
    args = argumentsFrom(argv);
    if (args.command === 'help') { emit(true, { help }, [], help); return 0; }
    if (args.command === 'version') { emit(true, { version: CLI_VERSION, schemaVersion: SCHEMA_VERSION, engineVersion: ENGINE_VERSION, mathVersion: MATH_VERSION, supportedSchemaVersions: [SCHEMA_VERSION, SCHEDULE_VERSION], supportedEngineVersions: [ENGINE_VERSION, SCHEDULE_VERSION] }, [], `Architecture Simulation ${CLI_VERSION}\nModel versions: ${SCHEMA_VERSION}, ${SCHEDULE_VERSION} (scheduled jobs)\n`); return 0; }
    if (args.command === 'schema') { emit(true, architectureSchema, [], canonicalJson(architectureSchema)); return 0; }
    let bytes: Uint8Array;
    try { bytes = await readModelBytes(args.input!, LIMITS.inputBytes); }
    catch (error) {
      if (error instanceof InputSizeError) throw new CommandError(2, [diagnostic('input-size', '', 'Input exceeds 5 MiB.')]);
      throw new CommandError(3, [diagnostic('input-io', '', 'Cannot read a regular model file without following a final symlink.')]);
    }
    const validation = parseArchitecture(bytes, args.command === 'publish' ? 'publish' : args.command === 'validate' ? 'draft' : 'execute');
    if (!validation.ok) throw new CommandError(2, validation.diagnostics);
    if (args.command === 'validate') {
      emit(true, { valid: true, modelHash: modelHash(validation.model), reviewStatus: validation.model.review.status, estimate: validation.estimate }, validation.diagnostics, `Valid ${validation.model.review.status} model ${modelHash(validation.model)}\n`);
      return 0;
    }
    if (args.command === 'build' || args.command === 'publish') {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      let data: unknown;
      try {
        if (args.command === 'build') {
          const html = buildHtml(text); await writeNewFile(args.output!, html);
          data = { output: resolve(args.output!), modelHash: modelHash(validation.model), bytes: Buffer.byteLength(html) };
        } else data = await publish(text, args.outputRoot!);
      } catch (error) {
        if (error instanceof PublicationInputError) throw new CommandError(2, [diagnostic('publication-input', '/modelVersion', error.message)]);
        if (error instanceof FileConflictError) throw new CommandError(3, [diagnostic('output-conflict', '', error.message)]);
        const code = (error as NodeJS.ErrnoException).code;
        if (code) throw new CommandError(3, [diagnostic('output-io', '', code === 'EEXIST' ? 'Output or publication lock exists. Preserve unknown locks; inspect their owner before manual recovery.' : 'Cannot create output in the selected real directory.')]);
        throw error;
      }
      const warnings = validation.model.review.status === 'draft' ? [diagnostic('unreviewed-model', '/review/status', 'UNREVIEWED model; performance values are assumptions.', 'warning')] : [];
      emit(true, data, [...validation.diagnostics, ...warnings], canonicalJson(data)); return 0;
    }
    const simulation = new Simulation(validation.model);
    const stop = (): void => simulation.cancel();
    process.once('SIGINT', stop);
    try { while (!simulation.terminal) { simulation.batch(); if (!simulation.terminal) await setImmediate(); } }
    finally { process.removeListener('SIGINT', stop); }
    const result = simulation.result();
    const checked = validateSimulationResult(result);
    if (!checked.ok) throw new CommandError(1, [diagnostic('result-invariant', '', 'The engine produced an invalid result.')]);
    const serialized = canonicalJson(result);
    if (args.output) {
      try { await writeNewFile(args.output, serialized); }
      catch { throw new CommandError(3, [diagnostic('output-io', '', 'Cannot create a new output file in a real directory. Existing files and symlinks are forbidden.')]); }
    }
    const completed = result.status === 'completed';
    const diagnostics = [...validation.diagnostics,
      ...(validation.model.review.status === 'draft' ? [diagnostic('unreviewed-model', '/review/status', 'UNREVIEWED model; performance values are assumptions.', 'warning')] : []),
      ...(!completed ? [diagnostic(result.cutoffReason, '', 'Execution stopped with partial results.')] : [])];
    emit(completed, result, diagnostics, serialized);
    return completed ? 0 : 4;
  } catch (error) {
    if (error instanceof CommandError) { emit(false, null, error.diagnostics); return error.exitCode; }
    emit(false, null, [diagnostic('internal', '', 'Unexpected internal error.')]); return 1;
  }
}
