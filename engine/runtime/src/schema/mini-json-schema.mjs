import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const supportedKeywords = new Set([
  '$schema', '$id', '$defs', '$ref', 'title', 'description', 'default',
  'type', 'const', 'enum', 'minimum', 'maximum', 'minLength', 'minItems',
  'minProperties', 'pattern', 'properties', 'required', 'additionalProperties',
  'items', 'allOf', 'oneOf', 'if', 'then'
]);
const supportedTypes = new Set(['object', 'array', 'string', 'integer', 'number', 'boolean', 'null']);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function appendPath(basePath, nextKey) {
  return typeof nextKey === 'number' ? `${basePath}[${nextKey}]` : `${basePath}.${nextKey}`;
}

function pushError(errors, valuePath, message) {
  errors.push({ path: valuePath, message });
}

function findDocument(schema, registry) {
  for (const [key, entry] of Object.entries(registry ?? {})) {
    if (entry?.schema === schema) {
      return { key, ...entry };
    }
  }
  return { key: schema?.$id ?? '', schema };
}

function resolveRef(ref, document, registry) {
  if (typeof ref !== 'string') {
    throw new Error(`Invalid schema reference: ${String(ref)}`);
  }
  const [relativePath, fragment, ...extra] = ref.split('#');
  if (extra.length > 0) {
    throw new Error(`Schema reference not found: ${ref}`);
  }

  let targetDocument = document;
  if (relativePath) {
    const entries = Object.entries(registry ?? {});
    const normalizedPath = path.posix.normalize(path.posix.join(
      path.posix.dirname(document.key?.replaceAll('\\', '/') ?? ''), relativePath
    ));
    const absolutePath = document.absolutePath
      ? path.resolve(path.dirname(document.absolutePath), relativePath)
      : null;
    const directKey = relativePath.replace(/^\.\//, '');
    const match = entries.find(([key, entry]) =>
      key.replaceAll('\\', '/') === normalizedPath ||
      key.replaceAll('\\', '/') === directKey ||
      (absolutePath && entry.absolutePath && path.resolve(entry.absolutePath) === absolutePath)
    );
    if (!match) {
      throw new Error(`Schema reference not found: ${ref}`);
    }
    targetDocument = { key: match[0], ...match[1] };
  }

  let target = targetDocument.schema;
  if (fragment) {
    if (!fragment.startsWith('/')) {
      throw new Error(`Schema reference not found: ${ref}`);
    }
    for (const token of fragment.slice(1).split('/')) {
      const key = token.replace(/~1/g, '/').replace(/~0/g, '~');
      if (!isPlainObject(target) || !Object.hasOwn(target, key)) {
        throw new Error(`Schema reference not found: ${ref}`);
      }
      target = target[key];
    }
  }
  if (!isPlainObject(target)) {
    throw new Error(`Schema reference not found: ${ref}`);
  }
  return { schema: target, document: targetDocument };
}

function checkSchema(schema, document, registry, visited) {
  if (!isPlainObject(schema)) {
    throw new Error('Schema must be an object');
  }
  if (visited.has(schema)) {
    return;
  }
  visited.add(schema);
  for (const keyword of Object.keys(schema)) {
    if (!supportedKeywords.has(keyword)) {
      throw new Error(`Unsupported schema keyword: ${keyword}`);
    }
  }
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (types.length === 0 || types.some((type) => !supportedTypes.has(type))) {
      throw new Error(`Unsupported schema type: ${JSON.stringify(schema.type)}`);
    }
  }
  for (const keyword of ['minimum', 'maximum', 'minLength', 'minItems', 'minProperties']) {
    if (schema[keyword] !== undefined &&
      (typeof schema[keyword] !== 'number' || !Number.isFinite(schema[keyword]) ||
        (keyword !== 'minimum' && keyword !== 'maximum' &&
          (!Number.isInteger(schema[keyword]) || schema[keyword] < 0)))) {
      throw new Error(`Invalid schema keyword value: ${keyword}`);
    }
  }
  if (schema.enum !== undefined && !Array.isArray(schema.enum)) {
    throw new Error('Invalid schema keyword value: enum');
  }
  if (schema.required !== undefined &&
    (!Array.isArray(schema.required) || schema.required.some((key) => typeof key !== 'string'))) {
    throw new Error('Invalid schema keyword value: required');
  }
  if (schema.pattern !== undefined) {
    if (typeof schema.pattern !== 'string') {
      throw new Error('Invalid schema keyword value: pattern');
    }
    new RegExp(schema.pattern);
  }
  if (schema.additionalProperties !== undefined &&
    typeof schema.additionalProperties !== 'boolean' &&
    !isPlainObject(schema.additionalProperties)) {
    throw new Error('Invalid schema keyword value: additionalProperties');
  }
  for (const keyword of ['items', 'if', 'then']) {
    if (schema[keyword] !== undefined && !isPlainObject(schema[keyword])) {
      throw new Error(`Unsupported schema keyword value: ${keyword}`);
    }
  }

  const visit = (child, childDocument = document) => checkSchema(child, childDocument, registry, visited);
  if (schema.$ref !== undefined) {
    const resolved = resolveRef(schema.$ref, document, registry);
    visit(resolved.schema, resolved.document);
  }
  for (const container of [schema.$defs, schema.properties]) {
    if (container !== undefined) {
      if (!isPlainObject(container)) {
        throw new Error('Schema properties and $defs must be objects');
      }
      Object.values(container).forEach((child) => visit(child));
    }
  }
  for (const child of [schema.additionalProperties, schema.items, schema.if, schema.then]) {
    if (isPlainObject(child)) {
      visit(child);
    }
  }
  for (const branches of [schema.allOf, schema.oneOf]) {
    if (branches !== undefined) {
      if (!Array.isArray(branches)) {
        throw new Error('Schema allOf and oneOf must be arrays');
      }
      branches.forEach((child) => visit(child));
    }
  }
}

function matchesType(value, type) {
  switch (type) {
    case 'object': return isPlainObject(value);
    case 'array': return Array.isArray(value);
    case 'string': return typeof value === 'string';
    case 'integer': return Number.isInteger(value);
    case 'number': return typeof value === 'number' && Number.isFinite(value);
    case 'boolean': return typeof value === 'boolean';
    case 'null': return value === null;
    default: return false;
  }
}

function validateValue(value, schema, document, registry, valuePath, errors, activeSchemas = new Set()) {
  if (activeSchemas.has(schema)) {
    throw new Error('Cyclic schema reference without nested data');
  }
  activeSchemas.add(schema);
  try {
    if (schema.$ref !== undefined) {
      const resolved = resolveRef(schema.$ref, document, registry);
      validateValue(value, resolved.schema, resolved.document, registry, valuePath, errors, activeSchemas);
    }
    if (schema.const !== undefined && !isDeepStrictEqual(value, schema.const)) {
      pushError(errors, valuePath, `must be ${JSON.stringify(schema.const)}`);
    }
    if (Array.isArray(schema.enum) && !schema.enum.some((item) => isDeepStrictEqual(item, value))) {
      pushError(errors, valuePath, `must be one of: ${schema.enum.join(', ')}`);
    }

    if (schema.type !== undefined) {
      const types = Array.isArray(schema.type) ? schema.type : [schema.type];
      if (!types.some((type) => matchesType(value, type))) {
        pushError(errors, valuePath, types.length === 1
          ? `expected ${types[0]}`
          : `expected ${types.join(' or ')}`);
        return;
      }
    }

    if (typeof value === 'string') {
      const blank = value.trim().length === 0;
      if (blank && schema.type === 'string') {
        pushError(errors, valuePath, 'must not be blank');
      }
      if (schema.minLength !== undefined && [...value].length < schema.minLength &&
        (!blank || schema.type !== 'string')) {
        pushError(errors, valuePath, `must contain at least ${schema.minLength} character(s)`);
      }
      if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(value)) {
        pushError(errors, valuePath, `must match pattern: ${schema.pattern}`);
      }
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
      if (schema.minimum !== undefined && value < schema.minimum) {
        pushError(errors, valuePath, `must be >= ${schema.minimum}`);
      }
      if (schema.maximum !== undefined && value > schema.maximum) {
        pushError(errors, valuePath, `must be <= ${schema.maximum}`);
      }
    }

    if (Array.isArray(value)) {
      if (schema.minItems !== undefined && value.length < schema.minItems) {
        pushError(errors, valuePath, `must contain at least ${schema.minItems} item(s)`);
      }
      if (schema.items && schema.items !== true) {
        value.forEach((item, index) => {
          validateValue(item, schema.items, document, registry, appendPath(valuePath, index), errors);
        });
      }
    }

    if (isPlainObject(value)) {
      const properties = schema.properties ?? {};
      if (schema.minProperties !== undefined && Object.keys(value).length < schema.minProperties) {
        pushError(errors, valuePath, `must contain at least ${schema.minProperties} property/properties`);
      }
      for (const key of schema.required ?? []) {
        if (!Object.hasOwn(value, key)) {
          pushError(errors, appendPath(valuePath, key), 'is required');
        }
      }
      for (const [key, childSchema] of Object.entries(properties)) {
        if (Object.hasOwn(value, key)) {
          validateValue(value[key], childSchema, document, registry, appendPath(valuePath, key), errors);
        }
      }
      for (const key of Object.keys(value)) {
        if (Object.hasOwn(properties, key)) {
          continue;
        }
        if (schema.additionalProperties === false) {
          pushError(errors, appendPath(valuePath, key), 'is not allowed by schema');
        } else if (isPlainObject(schema.additionalProperties)) {
          validateValue(value[key], schema.additionalProperties, document, registry, appendPath(valuePath, key), errors);
        }
      }
    }

    if (schema.allOf) {
      schema.allOf.forEach((child) => validateValue(value, child, document, registry, valuePath, errors, activeSchemas));
    }
    if (schema.oneOf) {
      const matches = schema.oneOf.filter((child) => {
        const branchErrors = [];
        validateValue(value, child, document, registry, valuePath, branchErrors, activeSchemas);
        return branchErrors.length === 0;
      }).length;
      if (matches !== 1) {
        pushError(errors, valuePath, 'must match exactly one schema in oneOf');
      }
    }
    if (schema.if) {
      const conditionErrors = [];
      validateValue(value, schema.if, document, registry, valuePath, conditionErrors, activeSchemas);
      if (conditionErrors.length === 0 && schema.then) {
        validateValue(value, schema.then, document, registry, valuePath, errors, activeSchemas);
      }
    }
  } finally {
    activeSchemas.delete(schema);
  }
}

export function validateWithSchema(value, rawSchema, registry, valuePath = '$', errors = []) {
  const document = findDocument(rawSchema, registry);
  checkSchema(rawSchema, document, registry, new WeakSet());
  validateValue(value, rawSchema, document, registry, valuePath, errors);
  return errors;
}
