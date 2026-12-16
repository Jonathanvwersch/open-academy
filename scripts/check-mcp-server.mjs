import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const schema = JSON.parse(
  readFileSync(new URL('./mcp/server.schema.json', import.meta.url), 'utf8'),
);

export function validateAgainstSchema(document, schemaDocument = schema) {
  const errors = [];
  check(schemaDocument, document, '$', schemaDocument, errors);
  return errors;
}

function deref(definition, rootSchema) {
  if (!definition.$ref) return definition;
  const prefix = '#/definitions/';
  if (!definition.$ref.startsWith(prefix)) {
    throw new Error(`Unsupported schema reference ${definition.$ref}`);
  }
  const target = rootSchema.definitions?.[definition.$ref.slice(prefix.length)];
  if (!target) throw new Error(`Missing schema definition ${definition.$ref}`);
  return target;
}

function typeMatches(type, value) {
  if (type === 'array') return Array.isArray(value);
  if (type === 'integer') return Number.isInteger(value);
  if (type === 'null') return value === null;
  if (type === 'object')
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  return typeof value === type;
}

function check(definition, value, path, rootSchema, errors) {
  const schemaDocument = deref(definition, rootSchema);
  if (schemaDocument.allOf) {
    for (const part of schemaDocument.allOf) check(part, value, path, rootSchema, errors);
  }
  if (schemaDocument.anyOf) {
    const matched = schemaDocument.anyOf.some((part) => {
      const nested = [];
      check(part, value, path, rootSchema, nested);
      return nested.length === 0;
    });
    if (!matched) errors.push(`${path} matched no allowed option`);
  }
  if (schemaDocument.not?.const !== undefined && value === schemaDocument.not.const) {
    errors.push(`${path} must not be ${schemaDocument.not.const}`);
  }
  if (schemaDocument.enum && !schemaDocument.enum.includes(value)) {
    errors.push(`${path} must be one of ${schemaDocument.enum.join(', ')}`);
  }
  if (schemaDocument.type) {
    const types = Array.isArray(schemaDocument.type) ? schemaDocument.type : [schemaDocument.type];
    if (!types.some((type) => typeMatches(type, value))) {
      errors.push(`${path} expected ${types.join(' or ')}`);
      return;
    }
  }
  if (typeof value === 'string') {
    if (schemaDocument.minLength !== undefined && [...value].length < schemaDocument.minLength) {
      errors.push(`${path} is shorter than ${schemaDocument.minLength}`);
    }
    if (schemaDocument.maxLength !== undefined && [...value].length > schemaDocument.maxLength) {
      errors.push(`${path} is longer than ${schemaDocument.maxLength}`);
    }
    if (schemaDocument.pattern && !new RegExp(schemaDocument.pattern).test(value)) {
      errors.push(`${path} does not match ${schemaDocument.pattern}`);
    }
    if (schemaDocument.format === 'uri') {
      try {
        const url = new URL(value);
        if (url.protocol !== 'https:' && url.protocol !== 'http:') {
          errors.push(`${path} must be an http(s) URI`);
        }
      } catch {
        errors.push(`${path} must be a URI`);
      }
    }
  }
  if (schemaDocument.type === 'object' && value && typeof value === 'object') {
    for (const key of schemaDocument.required ?? []) {
      if (!(key in value)) errors.push(`${path}.${key} is required`);
    }
    const properties = schemaDocument.properties ?? {};
    for (const [key, item] of Object.entries(value)) {
      if (properties[key]) check(properties[key], item, `${path}.${key}`, rootSchema, errors);
      else if (
        schemaDocument.additionalProperties &&
        typeof schemaDocument.additionalProperties === 'object'
      ) {
        check(schemaDocument.additionalProperties, item, `${path}.${key}`, rootSchema, errors);
      }
    }
  }
  if (schemaDocument.type === 'array' && Array.isArray(value) && schemaDocument.items) {
    for (const [index, item] of value.entries()) {
      check(schemaDocument.items, item, `${path}[${index}]`, rootSchema, errors);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const document = JSON.parse(readFileSync(`${root}server.json`, 'utf8'));
  if (document.$schema !== schema.$id) {
    console.error(`server.json $schema must be ${schema.$id}`);
    process.exit(1);
  }
  const errors = validateAgainstSchema(document);
  if (errors.length > 0) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
}
