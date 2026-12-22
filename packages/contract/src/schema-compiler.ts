/** Trusted-schema optimization only. The public Draft 2020-12 schema is unchanged. */
export function schemaForCompiler(source: unknown): Record<string, unknown> {
  const schema = JSON.parse(JSON.stringify(source)) as Record<string, unknown>;
  const definitions = schema['$defs'] as Record<string, Record<string, unknown>> | undefined;
  if (definitions) for (const name of ['Component', 'Distribution', 'Traffic', 'Step', 'Source', 'Review', 'ScheduleTrigger', 'ScheduleOverlap']) {
    const definition = definitions[name];
    if (definition && Array.isArray(definition['oneOf'])) {
      definition['type'] = 'object';
      definition['discriminator'] = { propertyName: name === 'Review' ? 'status' : name === 'ScheduleOverlap' ? 'policy' : 'kind' };
    }
  }
  return schema;
}
