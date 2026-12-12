import path from 'node:path';

import { buildAudioEventBankReportV1 } from './build-audio-event-bank-report-v1.mjs';

export const AUDIO_BROWSER_PREVIEW_VERSION = 1;
export const AUDIO_BROWSER_PREVIEW_SUPPORTED_EVENT_IDS = [
  'scene.start',
  'ui.navigate',
  'ui.activate',
  'player.move',
  'player.blocked',
  'manual.preview'
];
const AUDIO_BROWSER_PREVIEW_SUPPORTED_EVENT_ID_SET = new Set(AUDIO_BROWSER_PREVIEW_SUPPORTED_EVENT_IDS);

function assertNonEmptyString(value, label) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`buildAudioBrowserPreviewMetadataV1: \`${label}\` must be a non-empty string`);
  }
}

function assertObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`buildAudioBrowserPreviewMetadataV1: \`${label}\` must be an object`);
  }
}

function normalizeAbsolutePath(value) {
  return path.resolve(value);
}

function formatReportIssues(issues) {
  return issues
    .map((issue) => {
      const ref = issue.ref === null || issue.ref === undefined ? '' : ` (${issue.ref})`;
      return `[${issue.target}] ${issue.message}${ref}`;
    })
    .join('; ');
}

function createInvalidReportError(report) {
  const details = formatReportIssues(report.errors);
  const error = new Error(
    details.length > 0
      ? `audio event bank report is invalid: ${details}`
      : 'audio event bank report is invalid'
  );
  error.name = 'AudioBrowserPreviewError';
  error.report = report;
  return error;
}

function createSceneMismatchError(report, expectedSceneAbsolutePath) {
  const error = new Error(
    `audio event bank scene mismatch: expected ${expectedSceneAbsolutePath}, got ${report.sceneAbsolutePath}`
  );
  error.name = 'AudioBrowserPreviewError';
  error.report = report;
  return error;
}

function cloneEvent(event) {
  if (!AUDIO_BROWSER_PREVIEW_SUPPORTED_EVENT_ID_SET.has(event.eventId)) {
    throw new Error(
      `buildAudioBrowserPreviewMetadataV1: unsupported audio browser preview eventId: ${event.eventId}`
    );
  }

  return event.eventId;
}

export function createAudioBrowserPreviewMetadataV1FromReport(report, options = {}) {
  assertObject(report, 'report');
  assertObject(options, 'options');

  if (report.ok !== true) {
    throw createInvalidReportError(report);
  }

  if (typeof report.scene !== 'string' || report.scene.length === 0) {
    throw new Error('buildAudioBrowserPreviewMetadataV1: `report.scene` must be a non-empty string');
  }

  if (typeof report.sceneAbsolutePath !== 'string' || report.sceneAbsolutePath.length === 0) {
    throw new Error(
      'buildAudioBrowserPreviewMetadataV1: `report.sceneAbsolutePath` must be a non-empty string'
    );
  }

  if (options.sceneAbsolutePath !== undefined) {
    assertNonEmptyString(options.sceneAbsolutePath, 'options.sceneAbsolutePath');
    const expectedSceneAbsolutePath = normalizeAbsolutePath(options.sceneAbsolutePath);
    if (normalizeAbsolutePath(report.sceneAbsolutePath) !== expectedSceneAbsolutePath) {
      throw createSceneMismatchError(report, expectedSceneAbsolutePath);
    }
  }

  const events = [];
  const seenEventIds = new Set();
  for (const bank of report.banks) {
    for (const event of bank.events) {
      if (seenEventIds.has(event.eventId)) {
        throw new Error(
          `buildAudioBrowserPreviewMetadataV1: duplicate audio browser preview eventId: ${event.eventId}`
        );
      }
      seenEventIds.add(event.eventId);
      events.push(cloneEvent(event));
    }
  }

  return {
    enabled: true,
    audioBrowserPreviewVersion: AUDIO_BROWSER_PREVIEW_VERSION,
    events
  };
}

export async function buildAudioBrowserPreviewMetadataV1(manifestPath, options = {}) {
  assertNonEmptyString(manifestPath, 'manifestPath');
  assertObject(options, 'options');

  const report = await buildAudioEventBankReportV1(manifestPath);
  return createAudioBrowserPreviewMetadataV1FromReport(report, options);
}
