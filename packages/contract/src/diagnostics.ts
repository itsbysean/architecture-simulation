export interface Diagnostic {
  code: string;
  path: string;
  message: string;
  severity: 'error' | 'warning';
}

export const pointerToken = (value: string): string => value.replaceAll('~', '~0').replaceAll('/', '~1');

export class InputError extends Error {
  constructor(public readonly code: string, public readonly path: string, message: string) {
    super(message);
  }
}
