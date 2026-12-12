import path from 'node:path';
import { readFile } from 'node:fs/promises';

import { loadSchemaRegistry } from '../schema/registry.mjs';
import { validateWithSchema } from '../schema/mini-json-schema.mjs';
import { validateSceneInvariants } from './invariants.mjs';
import { resolveScenePrefabsV1 } from './prefab-v1.mjs';
import { validateLoopScene } from './validate-loop-scene.mjs';

export const SCENE_STRICT_VALIDATION_REPORT_VERSION = 1;

function issue(code, path, message, extra = {}) {
  return { code, path, message, ...extra };
}

function report(scene, errors, warnings = [], systems = []) {
  return {
    sceneStrictValidationReportVersion: SCENE_STRICT_VALIDATION_REPORT_VERSION,
    scene,
    valid: errors.length === 0,
    errors,
    warnings,
    systems
  };
}

function invariantIssues(entries, warning = false) {
  return entries.map(({ path: issuePath, message }) => issue(
    warning ? 'SCENE_INVARIANT_WARNING' : issuePath.endsWith('.prefab')
      ? 'SCENE_PREFAB_INVALID'
      : 'SCENE_INVARIANT_INVALID',
    issuePath,
    message
  ));
}

export async function buildSceneStrictValidationReportV1(scenePath) {
  const absolutePath = path.resolve(scenePath);
  let raw;
  try {
    raw = await readFile(absolutePath, 'utf8');
  } catch (error) {
    return report(absolutePath, [issue(
      error?.code === 'ENOENT' ? 'SCENE_FILE_NOT_FOUND' : 'SCENE_FILE_READ_ERROR',
      '$',
      error?.code === 'ENOENT' ? 'scene file was not found' : 'scene file could not be read'
    )]);
  }

  let scene;
  try {
    scene = JSON.parse(raw);
  } catch {
    return report(absolutePath, [issue('SCENE_JSON_MALFORMED', '$', 'scene JSON is malformed')]);
  }

  const registry = await loadSchemaRegistry();
  const shapeErrors = validateWithSchema(scene, registry['scene.schema.json'].schema, registry, '$', []);
  if (shapeErrors.length > 0) {
    return report(absolutePath, shapeErrors.map(({ path: issuePath, message }) =>
      issue('SCENE_SCHEMA_INVALID', issuePath, message)
    ));
  }

  const systemReport = await validateLoopScene(absolutePath);
  const errors = [...systemReport.errors.map(({ code, path: issuePath, message, system }) =>
    issue(code, issuePath, message, system === undefined ? {} : { system })
  )];
  const warnings = [];
  const rawInvariants = validateSceneInvariants(scene);
  errors.push(...invariantIssues(rawInvariants.errors));
  warnings.push(...invariantIssues(rawInvariants.warnings, true));

  if (rawInvariants.errors.length === 0) {
    const resolved = await resolveScenePrefabsV1(scene, absolutePath);
    errors.push(...resolved.errors.map(({ path: issuePath, message }) =>
      issue('SCENE_PREFAB_INVALID', issuePath, message)
    ));
    if (resolved.errors.length === 0) {
      const resolvedInvariants = validateSceneInvariants(resolved.scene);
      errors.push(...invariantIssues(resolvedInvariants.errors));
      warnings.push(...invariantIssues(resolvedInvariants.warnings, true));
    }
  }

  return report(absolutePath, errors, warnings, systemReport.systems);
}

export function formatSceneStrictValidationReportV1(validationReport) {
  const lines = [
    `Scene: ${validationReport.scene}`,
    `Scene strict validation report version: ${validationReport.sceneStrictValidationReportVersion}`,
    `Status: ${validationReport.valid ? 'VALID' : 'INVALID'}`
  ];
  for (const entry of validationReport.errors) {
    lines.push(`- ${entry.code}: ${entry.path}: ${entry.message}`);
  }
  for (const entry of validationReport.warnings) {
    lines.push(`- ${entry.code}: ${entry.path}: ${entry.message}`);
  }
  return lines.join('\n');
}
