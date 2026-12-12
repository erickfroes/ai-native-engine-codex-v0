import { renderMetadataBlock } from './render-metadata-block.mjs';
import { canonicalJSONStringify } from '../save/canonical-json.mjs';
import {
  AUDIO_BROWSER_PREVIEW_SUPPORTED_EVENT_IDS,
  AUDIO_BROWSER_PREVIEW_VERSION
} from '../audio/build-audio-browser-preview-metadata-v1.mjs';
import { createSpriteAnimationReportV1FromScene } from './build-sprite-animation-report-v1.mjs';
import { createUiActionSemanticsReportV1FromScene } from '../ui/build-ui-action-semantics-report-v1.mjs';
import { UI_EXPLICIT_INPUT_STEP_REPORT_VERSION } from '../ui/build-ui-explicit-input-step-report-v1.mjs';
import { createUiLocalScreenStateReportV1FromReports } from '../ui/build-ui-local-screen-state-report-v1.mjs';
import {
  createUiNavigationFocusReportV1FromUiSystemReport
} from '../ui/build-ui-navigation-focus-report-v1.mjs';
import { buildUiStepInitialStateV1 } from '../ui/build-ui-step-summary-v1.mjs';
import { createUiSystemReportV1FromScene } from '../ui/build-ui-system-report-v1.mjs';

export const BROWSER_PLAYABLE_DEMO_VERSION = 1;
export const BROWSER_UI_INPUT_PREVIEW_VERSION = 1;
export const DEFAULT_BROWSER_PLAYABLE_STEP_PX = 4;

const CAMERA_VIEWPORT_COMPONENT_KIND = 'camera.viewport';
const COLLISION_BOUNDS_COMPONENT_KIND = 'collision.bounds';
const TILE_LAYER_COMPONENT_KIND = 'tile.layer';
const AUDIO_CLIP_COMPONENT_KIND = 'audio.clip';
const AUDIO_LITE_TRIGGERS = ['onDemoStart', 'onMove', 'onBlockedMove', 'manual'];
const AUDIO_BROWSER_PREVIEW_EVENT_ID_SET = new Set(AUDIO_BROWSER_PREVIEW_SUPPORTED_EVENT_IDS);

function assertObject(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}\` must be an object`);
  }
}

function assertInteger(name, value, minimum = undefined) {
  if (!Number.isInteger(value) || (minimum !== undefined && value < minimum)) {
    const suffix = minimum === undefined ? 'an integer' : `an integer >= ${minimum}`;
    throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}\` must be ${suffix}`);
  }
}

function assertNonEmptyString(name, value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}\` must be a non-empty string`);
  }
}

function getComponent(entity, kind) {
  return (entity.components ?? []).find((component) => component?.kind === kind);
}

function toInteger(value, fallback) {
  return Number.isFinite(value) ? Math.trunc(value) : fallback;
}

function resolveTransformPosition(entity) {
  const transform = getComponent(entity, 'transform');
  const fields = transform?.fields ?? {};
  const position = fields.position && typeof fields.position === 'object'
    ? fields.position
    : fields;

  return {
    x: toInteger(position.x, 0),
    y: toInteger(position.y, 0)
  };
}

function resolveCameraPosition(scene) {
  const cameraEntity = (scene.entities ?? [])
    .find((entity) => getComponent(entity, CAMERA_VIEWPORT_COMPONENT_KIND));
  const fields = getComponent(cameraEntity ?? {}, CAMERA_VIEWPORT_COMPONENT_KIND)?.fields ?? {};

  return {
    x: toInteger(fields.x, 0),
    y: toInteger(fields.y, 0)
  };
}

function toScreenRect(rect, cameraPosition) {
  return {
    x: rect.x - cameraPosition.x,
    y: rect.y - cameraPosition.y,
    width: rect.width,
    height: rect.height
  };
}

function resolveEntityCollisionBounds(entity, cameraPosition) {
  const bounds = getComponent(entity, COLLISION_BOUNDS_COMPONENT_KIND)?.fields;
  if (!bounds || typeof bounds !== 'object') {
    return undefined;
  }

  const position = resolveTransformPosition(entity);
  return {
    id: entity.id,
    ...toScreenRect({
      x: position.x + toInteger(bounds.x, 0),
      y: position.y + toInteger(bounds.y, 0),
      width: toInteger(bounds.width, 0),
      height: toInteger(bounds.height, 0)
    }, cameraPosition),
    solid: bounds.solid === undefined ? true : bounds.solid === true
  };
}

function resolveTileCollisionBounds(entity, cameraPosition) {
  const tileLayer = getComponent(entity, TILE_LAYER_COMPONENT_KIND);
  const fields = tileLayer?.fields ?? {};
  const tiles = Array.isArray(fields.tiles) ? fields.tiles : [];
  const palette = fields.palette && typeof fields.palette === 'object' ? fields.palette : {};
  const tileBounds = [];

  for (const [rowIndex, row] of tiles.entries()) {
    if (!Array.isArray(row)) {
      continue;
    }

    for (const [columnIndex, tileId] of row.entries()) {
      const paletteId = String(tileId);
      const paletteEntry = palette[paletteId];
      if (!paletteEntry || paletteEntry.kind !== 'rect' || paletteEntry.solid !== true) {
        continue;
      }

      tileBounds.push({
        id: `${entity.id}.tile.${rowIndex}.${columnIndex}`,
        ...toScreenRect({
          x: columnIndex * fields.tileWidth,
          y: rowIndex * fields.tileHeight,
          width: paletteEntry.width ?? fields.tileWidth,
          height: paletteEntry.height ?? fields.tileHeight
        }, cameraPosition)
      });
    }
  }

  return tileBounds;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeInlineJson(value) {
  return canonicalJSONStringify(value)
    .replaceAll('&', '\\u0026')
    .replaceAll('<', '\\u003C')
    .replaceAll('>', '\\u003E')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029');
}

function normalizeDrawCall(drawCall, index) {
  assertObject(drawCall, `renderSnapshot.drawCalls[${index}]`);

  assertNonEmptyString(`renderSnapshot.drawCalls[${index}].id`, drawCall.id);
  assertInteger(`renderSnapshot.drawCalls[${index}].x`, drawCall.x);
  assertInteger(`renderSnapshot.drawCalls[${index}].y`, drawCall.y);
  assertInteger(`renderSnapshot.drawCalls[${index}].width`, drawCall.width, 1);
  assertInteger(`renderSnapshot.drawCalls[${index}].height`, drawCall.height, 1);
  assertInteger(`renderSnapshot.drawCalls[${index}].layer`, drawCall.layer);

  if (drawCall.kind !== 'rect' && drawCall.kind !== 'sprite') {
    throw new Error(`renderBrowserPlayableDemoHtmlV1: drawCalls[${index}].kind must be \`rect\` or \`sprite\``);
  }

  if (drawCall.kind === 'sprite') {
    assertNonEmptyString(`renderSnapshot.drawCalls[${index}].assetId`, drawCall.assetId);
    if (drawCall.assetSrc !== undefined) {
      assertNonEmptyString(`renderSnapshot.drawCalls[${index}].assetSrc`, drawCall.assetSrc);
    }
  }

  return {
    kind: drawCall.kind,
    id: drawCall.id,
    ...(drawCall.kind === 'sprite' ? { assetId: drawCall.assetId } : {}),
    ...(drawCall.kind === 'sprite' && drawCall.assetSrc !== undefined ? { assetSrc: drawCall.assetSrc } : {}),
    x: drawCall.x,
    y: drawCall.y,
    width: drawCall.width,
    height: drawCall.height,
    layer: drawCall.layer
  };
}

function validateRenderSnapshot(renderSnapshot) {
  assertObject(renderSnapshot, 'renderSnapshot');
  assertInteger('renderSnapshot.renderSnapshotVersion', renderSnapshot.renderSnapshotVersion, 1);
  if (renderSnapshot.renderSnapshotVersion !== 1) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `renderSnapshot.renderSnapshotVersion` must be exactly 1');
  }

  assertNonEmptyString('renderSnapshot.scene', renderSnapshot.scene);
  assertInteger('renderSnapshot.tick', renderSnapshot.tick, 0);
  assertObject(renderSnapshot.viewport, 'renderSnapshot.viewport');
  assertInteger('renderSnapshot.viewport.width', renderSnapshot.viewport.width, 1);
  assertInteger('renderSnapshot.viewport.height', renderSnapshot.viewport.height, 1);

  if (!Array.isArray(renderSnapshot.drawCalls)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `renderSnapshot.drawCalls` must be an array');
  }

  renderSnapshot.drawCalls.forEach(normalizeDrawCall);
}

function validateMetadata(metadata) {
  assertObject(metadata, 'metadata');

  if (metadata.controllableEntityId !== undefined) {
    assertNonEmptyString('metadata.controllableEntityId', metadata.controllableEntityId);
  }

  if (metadata.stepPx !== undefined) {
    assertInteger('metadata.stepPx', metadata.stepPx, 1);
  }

  if (metadata.movementBlocking !== undefined) {
    validateMovementBlockingMetadata(metadata.movementBlocking);
  }

  if (metadata.gameplayHud !== undefined) {
    validateGameplayHudMetadata(metadata.gameplayHud);
    const movementBlockingEnabled = metadata.movementBlocking?.enabled === true;
    if (metadata.gameplayHud.movementBlockingEnabled !== movementBlockingEnabled) {
      throw new Error(
        'renderBrowserPlayableDemoHtmlV1: `metadata.gameplayHud.movementBlockingEnabled` must match `metadata.movementBlocking.enabled`'
      );
    }
  }

  if (metadata.playableSaveLoad !== undefined) {
    validatePlayableSaveLoadMetadata(metadata.playableSaveLoad);
  }

  if (metadata.audioLite !== undefined) {
    validateAudioLiteMetadata(metadata.audioLite);
  }

  if (metadata.audioBrowserPreview !== undefined) {
    validateAudioBrowserPreviewMetadata(metadata.audioBrowserPreview);
  }

  if (metadata.audioLite?.enabled === true && metadata.audioBrowserPreview?.enabled === true) {
    throw new Error(
      'renderBrowserPlayableDemoHtmlV1: `metadata.audioLite` cannot be combined with `metadata.audioBrowserPreview`'
    );
  }

  if (metadata.spriteAnimation !== undefined) {
    validateSpriteAnimationMetadata(metadata.spriteAnimation);
  }

  if (metadata.atlasMaterial !== undefined) {
    validateAtlasMaterialMetadata(metadata.atlasMaterial);
  }

  if (metadata.spriteAnimation?.enabled === true && metadata.atlasMaterial?.enabled === true) {
    throw new Error(
      'renderBrowserPlayableDemoHtmlV1: `metadata.spriteAnimation` cannot be combined with `metadata.atlasMaterial`'
    );
  }

  if (metadata.uiSystem !== undefined) {
    validateUiSystemMetadata(metadata.uiSystem);
  }

  if (metadata.browserUiInputPreview !== undefined) {
    validateBrowserUiInputPreviewMetadata(metadata.browserUiInputPreview);
    if (metadata.uiSystem?.enabled !== true) {
      throw new Error(
        'renderBrowserPlayableDemoHtmlV1: `metadata.browserUiInputPreview` requires `metadata.uiSystem.enabled`'
      );
    }
  }
}

function validateMetadataOverrides(overrides) {
  assertObject(overrides, 'metadata overrides');

  if (overrides.controllableEntityId !== undefined) {
    assertNonEmptyString('metadata.controllableEntityId', overrides.controllableEntityId);
  }

  if (overrides.stepPx !== undefined) {
    assertInteger('metadata.stepPx', overrides.stepPx, 1);
  }

  if (overrides.movementBlocking !== undefined && typeof overrides.movementBlocking !== 'boolean') {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.movementBlocking` override must be a boolean');
  }

  if (overrides.gameplayHud !== undefined && typeof overrides.gameplayHud !== 'boolean') {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.gameplayHud` override must be a boolean');
  }

  if (overrides.playableSaveLoad !== undefined && typeof overrides.playableSaveLoad !== 'boolean') {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.playableSaveLoad` override must be a boolean');
  }

  if (overrides.audioLite !== undefined && typeof overrides.audioLite !== 'boolean') {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.audioLite` override must be a boolean');
  }

  if (overrides.audioBrowserPreview !== undefined) {
    validateAudioBrowserPreviewMetadata(overrides.audioBrowserPreview);
  }

  if (overrides.audioLite === true && overrides.audioBrowserPreview !== undefined) {
    throw new Error(
      'renderBrowserPlayableDemoHtmlV1: `metadata.audioLite` cannot be combined with `metadata.audioBrowserPreview`'
    );
  }

  if (overrides.spriteAnimation !== undefined && typeof overrides.spriteAnimation !== 'boolean') {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.spriteAnimation` override must be a boolean');
  }

  if (overrides.atlasMaterial !== undefined) {
    validateAtlasMaterialMetadata(overrides.atlasMaterial);
  }

  if (overrides.spriteAnimation === true && overrides.atlasMaterial !== undefined) {
    throw new Error(
      'renderBrowserPlayableDemoHtmlV1: `metadata.spriteAnimation` cannot be combined with `metadata.atlasMaterial`'
    );
  }

  if (overrides.uiSystem !== undefined && typeof overrides.uiSystem !== 'boolean') {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.uiSystem` override must be a boolean');
  }

  if (
    overrides.browserUiInputPreview !== undefined &&
    typeof overrides.browserUiInputPreview !== 'boolean'
  ) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.browserUiInputPreview` override must be a boolean');
  }

  if (overrides.browserUiInputPreview === true && overrides.uiSystem !== true) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.browserUiInputPreview` requires `metadata.uiSystem`');
  }
}

function validateBoundsRect(value, name) {
  assertObject(value, name);
  assertNonEmptyString(`${name}.id`, value.id);
  assertInteger(`${name}.x`, value.x);
  assertInteger(`${name}.y`, value.y);
  assertInteger(`${name}.width`, value.width, 1);
  assertInteger(`${name}.height`, value.height, 1);
}

function validateControllableBounds(value, name) {
  assertObject(value, name);
  assertInteger(`${name}.offsetX`, value.offsetX);
  assertInteger(`${name}.offsetY`, value.offsetY);
  assertInteger(`${name}.width`, value.width, 1);
  assertInteger(`${name}.height`, value.height, 1);
}

function validateMovementBlockingMetadata(movementBlocking) {
  assertObject(movementBlocking, 'metadata.movementBlocking');

  if (movementBlocking.enabled !== true) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.movementBlocking.enabled` must be exactly true');
  }

  if (movementBlocking.controllableBounds !== null) {
    validateControllableBounds(
      movementBlocking.controllableBounds,
      'metadata.movementBlocking.controllableBounds'
    );
  }

  if (!Array.isArray(movementBlocking.blockers)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.movementBlocking.blockers` must be an array');
  }

  movementBlocking.blockers.forEach((blocker, index) => {
    validateBoundsRect(blocker, `metadata.movementBlocking.blockers[${index}]`);
  });
}

function validateGameplayHudMetadata(gameplayHud) {
  assertObject(gameplayHud, 'metadata.gameplayHud');

  if (gameplayHud.enabled !== true) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.gameplayHud.enabled` must be exactly true');
  }

  assertInteger('metadata.gameplayHud.snapshotTick', gameplayHud.snapshotTick, 0);

  if (typeof gameplayHud.movementBlockingEnabled !== 'boolean') {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.gameplayHud.movementBlockingEnabled` must be a boolean');
  }
}

function validatePlayableSaveLoadMetadata(playableSaveLoad) {
  assertObject(playableSaveLoad, 'metadata.playableSaveLoad');

  if (playableSaveLoad.enabled !== true) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.playableSaveLoad.enabled` must be exactly true');
  }

  if (playableSaveLoad.kind !== 'browser.playable-demo.local-state') {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.playableSaveLoad.kind` must be `browser.playable-demo.local-state`');
  }

  if (playableSaveLoad.version !== 1) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.playableSaveLoad.version` must be exactly 1');
  }
}

function validateAudioLiteMetadata(audioLite) {
  assertObject(audioLite, 'metadata.audioLite');

  if (audioLite.enabled !== true) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.audioLite.enabled` must be exactly true');
  }

  if (audioLite.version !== 1) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.audioLite.version` must be exactly 1');
  }

  if (!Array.isArray(audioLite.clips)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.audioLite.clips` must be an array');
  }

  audioLite.clips.forEach((clip, index) => {
    const name = `metadata.audioLite.clips[${index}]`;
    assertObject(clip, name);
    assertNonEmptyString(`${name}.entityId`, clip.entityId);
    assertNonEmptyString(`${name}.clipId`, clip.clipId);
    if (clip.kind !== 'sfx' && clip.kind !== 'music') {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.kind\` must be \`sfx\` or \`music\``);
    }
    if (!AUDIO_LITE_TRIGGERS.includes(clip.trigger)) {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.trigger\` must be a supported Audio Lite trigger`);
    }
    if (typeof clip.volume !== 'number' || !Number.isFinite(clip.volume) || clip.volume < 0 || clip.volume > 1) {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.volume\` must be a number between 0 and 1`);
    }
    if (typeof clip.loop !== 'boolean') {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.loop\` must be a boolean`);
    }
    if (clip.src !== null && (typeof clip.src !== 'string' || clip.src.trim().length === 0)) {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.src\` must be null or a non-empty string`);
    }
  });

  if (!Array.isArray(audioLite.triggers)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.audioLite.triggers` must be an array');
  }

  audioLite.triggers.forEach((entry, index) => {
    const name = `metadata.audioLite.triggers[${index}]`;
    assertObject(entry, name);
    if (!AUDIO_LITE_TRIGGERS.includes(entry.trigger)) {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.trigger\` must be a supported Audio Lite trigger`);
    }
    if (!Array.isArray(entry.clipIds) || entry.clipIds.some((clipId) => typeof clipId !== 'string' || clipId.trim().length === 0)) {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.clipIds\` must be an array of non-empty strings`);
    }
  });

  if (!Array.isArray(audioLite.warnings)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.audioLite.warnings` must be an array');
  }

  if (!Array.isArray(audioLite.invalidRefs)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.audioLite.invalidRefs` must be an array');
  }
}

function validateAudioBrowserPreviewEvent(event, name) {
  assertNonEmptyString(name, event);
  if (!AUDIO_BROWSER_PREVIEW_EVENT_ID_SET.has(event)) {
    throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}\` must be a supported browser audio preview event`);
  }
}

function validateAudioBrowserPreviewMetadata(audioBrowserPreview) {
  assertObject(audioBrowserPreview, 'metadata.audioBrowserPreview');

  if (audioBrowserPreview.enabled !== true) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.audioBrowserPreview.enabled` must be exactly true');
  }

  if (audioBrowserPreview.audioBrowserPreviewVersion !== AUDIO_BROWSER_PREVIEW_VERSION) {
    throw new Error(
      'renderBrowserPlayableDemoHtmlV1: `metadata.audioBrowserPreview.audioBrowserPreviewVersion` must be exactly 1'
    );
  }

  if (!Array.isArray(audioBrowserPreview.events)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.audioBrowserPreview.events` must be an array');
  }

  const seenEventIds = new Set();
  audioBrowserPreview.events.forEach((event, eventIndex) => {
    validateAudioBrowserPreviewEvent(event, `metadata.audioBrowserPreview.events[${eventIndex}]`);
    if (seenEventIds.has(event)) {
      throw new Error(
        `renderBrowserPlayableDemoHtmlV1: \`metadata.audioBrowserPreview.events[${eventIndex}]\` must be unique`
      );
    }
    seenEventIds.add(event);
  });
}

function validateSpriteAnimationMetadata(spriteAnimation) {
  assertObject(spriteAnimation, 'metadata.spriteAnimation');

  if (spriteAnimation.enabled !== true) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.spriteAnimation.enabled` must be exactly true');
  }

  if (spriteAnimation.spriteAnimationReportVersion !== 1) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.spriteAnimation.spriteAnimationReportVersion` must be exactly 1');
  }

  assertNonEmptyString('metadata.spriteAnimation.scene', spriteAnimation.scene);

  if (!Array.isArray(spriteAnimation.animations)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.spriteAnimation.animations` must be an array');
  }

  spriteAnimation.animations.forEach((animation, animationIndex) => {
    const name = `metadata.spriteAnimation.animations[${animationIndex}]`;
    assertObject(animation, name);
    assertNonEmptyString(`${name}.entityId`, animation.entityId);
    assertNonEmptyString(`${name}.animationId`, animation.animationId);
    assertNonEmptyString(`${name}.assetId`, animation.assetId);
    assertInteger(`${name}.frameWidth`, animation.frameWidth, 1);
    assertInteger(`${name}.frameHeight`, animation.frameHeight, 1);
    assertInteger(`${name}.fps`, animation.fps, 1);
    if (animation.fps > 60) {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.fps\` must be an integer between 1 and 60`);
    }
    if (typeof animation.loop !== 'boolean') {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.loop\` must be a boolean`);
    }
    assertNonEmptyString(`${name}.state`, animation.state);
    if (!Array.isArray(animation.frames) || animation.frames.length === 0) {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.frames\` must be a non-empty array`);
    }
    animation.frames.forEach((frame, frameIndex) => {
      const frameName = `${name}.frames[${frameIndex}]`;
      assertObject(frame, frameName);
      assertInteger(`${frameName}.x`, frame.x, 0);
      assertInteger(`${frameName}.y`, frame.y, 0);
      assertInteger(`${frameName}.index`, frame.index, 0);
    });
  });

  if (!Array.isArray(spriteAnimation.warnings)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.spriteAnimation.warnings` must be an array');
  }

  if (!Array.isArray(spriteAnimation.invalidRefs)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.spriteAnimation.invalidRefs` must be an array');
  }
}

function validateAtlasMaterialMetadata(atlasMaterial) {
  assertObject(atlasMaterial, 'metadata.atlasMaterial');

  if (atlasMaterial.enabled !== true) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.atlasMaterial.enabled` must be exactly true');
  }

  if (atlasMaterial.atlasRegionBindingContractVersion !== 1) {
    throw new Error(
      'renderBrowserPlayableDemoHtmlV1: `metadata.atlasMaterial.atlasRegionBindingContractVersion` must be exactly 1'
    );
  }

  if (atlasMaterial.atlasMaterialManifestReportVersion !== 1) {
    throw new Error(
      'renderBrowserPlayableDemoHtmlV1: `metadata.atlasMaterial.atlasMaterialManifestReportVersion` must be exactly 1'
    );
  }

  if (atlasMaterial.hashAlgorithm !== 'sha256') {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.atlasMaterial.hashAlgorithm` must be `sha256`');
  }

  if (typeof atlasMaterial.bindingHash !== 'string' || !/^[a-f0-9]{64}$/.test(atlasMaterial.bindingHash)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.atlasMaterial.bindingHash` must be a sha256 hex string');
  }

  assertNonEmptyString('metadata.atlasMaterial.scene', atlasMaterial.scene);

  if (!Array.isArray(atlasMaterial.sprites)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.atlasMaterial.sprites` must be an array');
  }

  atlasMaterial.sprites.forEach((sprite, spriteIndex) => {
    const name = `metadata.atlasMaterial.sprites[${spriteIndex}]`;
    assertObject(sprite, name);
    for (const key of ['drawCallId', 'entityId', 'bindingId', 'atlasId', 'regionId', 'materialId', 'assetId']) {
      assertNonEmptyString(`${name}.${key}`, sprite[key]);
    }
    if (sprite.bindingSource !== 'atlasBindingId' && sprite.bindingSource !== 'assetId') {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.bindingSource\` must be \`atlasBindingId\` or \`assetId\``);
    }
    assertInteger(`${name}.sourceX`, sprite.sourceX, 0);
    assertInteger(`${name}.sourceY`, sprite.sourceY, 0);
    assertInteger(`${name}.sourceWidth`, sprite.sourceWidth, 1);
    assertInteger(`${name}.sourceHeight`, sprite.sourceHeight, 1);
    if (sprite.sampler !== 'nearest' && sprite.sampler !== 'linear') {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.sampler\` must be \`nearest\` or \`linear\``);
    }
    if (sprite.alphaMode !== 'opaque' && sprite.alphaMode !== 'blend' && sprite.alphaMode !== 'mask') {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.alphaMode\` must be \`opaque\`, \`blend\` or \`mask\``);
    }
  });

  if (!Array.isArray(atlasMaterial.warnings)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.atlasMaterial.warnings` must be an array');
  }

  if (!Array.isArray(atlasMaterial.invalidRefs)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.atlasMaterial.invalidRefs` must be an array');
  }
}

function validateUiSystemWidget(widget, name, { flat = false } = {}) {
  assertObject(widget, name);
  assertNonEmptyString(`${name}.widgetId`, widget.widgetId);
  if (widget.kind !== 'panel' && widget.kind !== 'label') {
    throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.kind\` must be \`panel\` or \`label\``);
  }

  if (widget.kind === 'label') {
    assertNonEmptyString(`${name}.text`, widget.text);
  } else if (widget.text !== null) {
    throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.text\` must be null for panel widgets`);
  }

  assertInteger(`${name}.x`, widget.x);
  assertInteger(`${name}.y`, widget.y);

  if (widget.width !== null) {
    assertInteger(`${name}.width`, widget.width, 1);
  }

  if (widget.height !== null) {
    assertInteger(`${name}.height`, widget.height, 1);
  }

  if (flat) {
    if (widget.parentWidgetId !== null) {
      assertNonEmptyString(`${name}.parentWidgetId`, widget.parentWidgetId);
    }
    assertInteger(`${name}.depth`, widget.depth, 0);
  } else {
    if (!Array.isArray(widget.children)) {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.children\` must be an array`);
    }
    widget.children.forEach((child, index) => {
      validateUiSystemWidget(child, `${name}.children[${index}]`);
    });
  }
}

function validateUiSystemMetadata(uiSystem) {
  assertObject(uiSystem, 'metadata.uiSystem');

  if (uiSystem.enabled !== true) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.uiSystem.enabled` must be exactly true');
  }

  if (uiSystem.uiSystemReportVersion !== 1) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.uiSystem.uiSystemReportVersion` must be exactly 1');
  }

  assertNonEmptyString('metadata.uiSystem.scene', uiSystem.scene);

  if (!Array.isArray(uiSystem.screens)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.uiSystem.screens` must be an array');
  }

  uiSystem.screens.forEach((screen, screenIndex) => {
    const name = `metadata.uiSystem.screens[${screenIndex}]`;
    assertObject(screen, name);
    assertNonEmptyString(`${name}.screenId`, screen.screenId);
    assertNonEmptyString(`${name}.entityId`, screen.entityId);
    if (typeof screen.active !== 'boolean') {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.active\` must be a boolean`);
    }
    assertInteger(`${name}.layer`, screen.layer);
    if (!Array.isArray(screen.widgets)) {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.widgets\` must be an array`);
    }
    screen.widgets.forEach((widget, widgetIndex) => {
      validateUiSystemWidget(widget, `${name}.widgets[${widgetIndex}]`, { flat: true });
    });
    if (!Array.isArray(screen.widgetTree)) {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`${name}.widgetTree\` must be an array`);
    }
    screen.widgetTree.forEach((widget, widgetIndex) => {
      validateUiSystemWidget(widget, `${name}.widgetTree[${widgetIndex}]`);
    });
  });

  if (!Array.isArray(uiSystem.warnings)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.uiSystem.warnings` must be an array');
  }
}

function validateBrowserUiInputPreviewWarning(warning, name) {
  assertObject(warning, name);
  assertNonEmptyString(`${name}.code`, warning.code);
  assertNonEmptyString(`${name}.message`, warning.message);
}

function validateBrowserUiInputPreviewActionCandidate(candidate, name) {
  assertObject(candidate, name);
  assertInteger(`${name}.actionIndex`, candidate.actionIndex, 0);
  assertNonEmptyString(`${name}.actionId`, candidate.actionId);
  assertNonEmptyString(`${name}.widgetId`, candidate.widgetId);
}

function validateBrowserUiInputPreviewMetadata(browserUiInputPreview) {
  assertObject(browserUiInputPreview, 'metadata.browserUiInputPreview');

  if (browserUiInputPreview.enabled !== true) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.browserUiInputPreview.enabled` must be exactly true');
  }

  if (browserUiInputPreview.browserUiInputPreviewVersion !== BROWSER_UI_INPUT_PREVIEW_VERSION) {
    throw new Error(
      'renderBrowserPlayableDemoHtmlV1: `metadata.browserUiInputPreview.browserUiInputPreviewVersion` must be exactly 1'
    );
  }

  for (const key of [
    'sourceUiSystemReportVersion',
    'sourceUiNavigationFocusReportVersion',
    'sourceUiActionSemanticsReportVersion',
    'sourceUiLocalScreenStateReportVersion',
    'sourceUiExplicitInputStepReportVersion',
    'uiExplicitInputVersion'
  ]) {
    if (browserUiInputPreview[key] !== 1) {
      throw new Error(`renderBrowserPlayableDemoHtmlV1: \`metadata.browserUiInputPreview.${key}\` must be exactly 1`);
    }
  }

  if (browserUiInputPreview.scopePolicy !== 'topmost-active-screen') {
    throw new Error(
      'renderBrowserPlayableDemoHtmlV1: `metadata.browserUiInputPreview.scopePolicy` must be `topmost-active-screen`'
    );
  }

  if (
    browserUiInputPreview.focusedScreenId !== null &&
    (typeof browserUiInputPreview.focusedScreenId !== 'string' ||
      browserUiInputPreview.focusedScreenId.trim().length === 0)
  ) {
    throw new Error(
      'renderBrowserPlayableDemoHtmlV1: `metadata.browserUiInputPreview.focusedScreenId` must be null or a non-empty string'
    );
  }

  if (
    browserUiInputPreview.focusedEntityId !== null &&
    (typeof browserUiInputPreview.focusedEntityId !== 'string' ||
      browserUiInputPreview.focusedEntityId.trim().length === 0)
  ) {
    throw new Error(
      'renderBrowserPlayableDemoHtmlV1: `metadata.browserUiInputPreview.focusedEntityId` must be null or a non-empty string'
    );
  }

  if (browserUiInputPreview.focusedActionIndex !== null) {
    assertInteger('metadata.browserUiInputPreview.focusedActionIndex', browserUiInputPreview.focusedActionIndex, 0);
  }

  for (const key of ['focusedActionId', 'focusedWidgetId']) {
    if (
      browserUiInputPreview[key] !== null &&
      (typeof browserUiInputPreview[key] !== 'string' || browserUiInputPreview[key].trim().length === 0)
    ) {
      throw new Error(
        `renderBrowserPlayableDemoHtmlV1: \`metadata.browserUiInputPreview.${key}\` must be null or a non-empty string`
      );
    }
  }

  if (!Array.isArray(browserUiInputPreview.actionCandidates)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.browserUiInputPreview.actionCandidates` must be an array');
  }

  browserUiInputPreview.actionCandidates.forEach((candidate, index) => {
    validateBrowserUiInputPreviewActionCandidate(
      candidate,
      `metadata.browserUiInputPreview.actionCandidates[${index}]`
    );
  });

  if (!Array.isArray(browserUiInputPreview.warnings)) {
    throw new Error('renderBrowserPlayableDemoHtmlV1: `metadata.browserUiInputPreview.warnings` must be an array');
  }

  browserUiInputPreview.warnings.forEach((warning, index) => {
    validateBrowserUiInputPreviewWarning(warning, `metadata.browserUiInputPreview.warnings[${index}]`);
  });
}

function normalizeMetadataEntries(metadata) {
  return Object.entries(metadata)
    .sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey))
    .map(([key, value]) => [escapeHtml(key), escapeHtml(value)]);
}

function resolveControllableEntityId(drawCalls, preferredEntityId) {
  if (typeof preferredEntityId === 'string') {
    const matched = drawCalls.find((drawCall) => drawCall.id === preferredEntityId);
    if (matched) {
      return matched.id;
    }
  }

  return drawCalls[0]?.id;
}

function createInitialStatusText(renderSnapshot, drawCalls, controllableEntityId, stepPx) {
  const controllableDrawCall = drawCalls.find((drawCall) => drawCall.id === controllableEntityId);

  if (!controllableDrawCall) {
    return `Snapshot tick ${renderSnapshot.tick}. No controllable rect. Step ${stepPx} px.`;
  }

  return `Snapshot tick ${renderSnapshot.tick}. Inputs 0. Controlled rect ${controllableDrawCall.id} at (${controllableDrawCall.x}, ${controllableDrawCall.y}). Step ${stepPx} px.`;
}

function createInitialPositionText(drawCalls, controllableEntityId) {
  const controllableDrawCall = drawCalls.find((drawCall) => drawCall.id === controllableEntityId);

  if (!controllableDrawCall) {
    return 'Position: none';
  }

  return `Position: x ${controllableDrawCall.x}, y ${controllableDrawCall.y}`;
}

function createInitialGameplayHudRows(renderSnapshot, drawCalls, controllableEntityId, metadata) {
  const controllableDrawCall = drawCalls.find((drawCall) => drawCall.id === controllableEntityId);
  const movementBlockingEnabled = metadata.gameplayHud?.movementBlockingEnabled === true;

  return {
    entity: controllableDrawCall?.id ?? 'none',
    tick: renderSnapshot.tick,
    position: controllableDrawCall ? `x ${controllableDrawCall.x}, y ${controllableDrawCall.y}` : 'none',
    inputs: 0,
    blockedMoves: 0,
    lastInput: 'none',
    lastResult: 'idle',
    rendering: 'running',
    movementBlocking: movementBlockingEnabled ? 'enabled' : 'disabled'
  };
}

function renderGameplayHudBlock(rows) {
  if (!rows) {
    return '';
  }

  return [
    '      <dl id="browser-gameplay-hud" class="gameplay-hud" aria-label="Browser gameplay HUD lite">',
    '        <div>',
    '          <dt>Controlled entity</dt>',
    `          <dd id="browser-gameplay-hud-entity">${escapeHtml(rows.entity)}</dd>`,
    '        </div>',
    '        <div>',
    '          <dt>Snapshot tick</dt>',
    `          <dd id="browser-gameplay-hud-tick">${rows.tick}</dd>`,
    '        </div>',
    '        <div>',
    '          <dt>Position</dt>',
    `          <dd id="browser-gameplay-hud-position">${escapeHtml(rows.position)}</dd>`,
    '        </div>',
    '        <div>',
    '          <dt>Inputs local</dt>',
    `          <dd id="browser-gameplay-hud-inputs">${rows.inputs}</dd>`,
    '        </div>',
    '        <div>',
    '          <dt>Blocked moves</dt>',
    `          <dd id="browser-gameplay-hud-blocked-moves">${rows.blockedMoves}</dd>`,
    '        </div>',
    '        <div>',
    '          <dt>Last input</dt>',
    `          <dd id="browser-gameplay-hud-last-input">${escapeHtml(rows.lastInput)}</dd>`,
    '        </div>',
    '        <div>',
    '          <dt>Last result</dt>',
    `          <dd id="browser-gameplay-hud-last-result">${escapeHtml(rows.lastResult)}</dd>`,
    '        </div>',
    '        <div>',
    '          <dt>Rendering</dt>',
    `          <dd id="browser-gameplay-hud-rendering">${escapeHtml(rows.rendering)}</dd>`,
    '        </div>',
    '        <div>',
    '          <dt>Movement blocking</dt>',
    `          <dd id="browser-gameplay-hud-movement-blocking">${escapeHtml(rows.movementBlocking)}</dd>`,
    '        </div>',
    '      </dl>'
  ].join('\n');
}

function renderPlayableSaveLoadBlock(enabled) {
  if (!enabled) {
    return '';
  }

  return [
    '      <section id="browser-playable-save-load" class="save-load" aria-label="Playable save load lite">',
    '        <h3>Playable Save/Load Lite</h3>',
    '        <p>Export or import this demo local state as deterministic JSON. It stays in this page and is not saved automatically.</p>',
    '        <div class="save-load-actions">',
    '          <button id="browser-playable-demo-export-state" type="button">Export State</button>',
    '          <button id="browser-playable-demo-import-state" type="button">Import State</button>',
    '        </div>',
    '        <textarea id="browser-playable-demo-local-state" rows="10" spellcheck="false" aria-label="Playable local state JSON"></textarea>',
    '        <p id="browser-playable-demo-save-load-status" class="save-load-status" aria-live="polite">No local state exported.</p>',
    '      </section>'
  ].join('\n');
}

function renderAudioLiteBlock(audioLite) {
  if (!audioLite) {
    return '';
  }

  const clipCount = audioLite.clips.length;
  const triggerCount = audioLite.triggers.length;
  const warningText = audioLite.warnings.length > 0
    ? ` Warnings: ${audioLite.warnings.length}.`
    : '';

  return [
    '      <section id="browser-audio-lite" class="audio-lite" aria-label="Audio Lite v1">',
    '        <h3>Audio Lite v1</h3>',
    `        <p>Diagnostic audio is opt-in and starts only after a user gesture. Clips: ${clipCount}. Triggers: ${triggerCount}.${escapeHtml(warningText)}</p>`,
    '        <div class="audio-lite-actions">',
    '          <button id="browser-audio-lite-enable" type="button">Enable Audio Lite</button>',
    '          <button id="browser-audio-lite-test" type="button">Trigger manual cue</button>',
    '        </div>',
    '        <p id="browser-audio-lite-status" class="audio-lite-status" aria-live="polite">Audio Lite disabled until user gesture.</p>',
    '        <p id="browser-audio-lite-event-count" class="audio-lite-status" aria-live="polite">Audio events: 0</p>',
    '      </section>'
  ].join('\n');
}

function renderAudioBrowserPreviewBlock(audioBrowserPreview) {
  if (!audioBrowserPreview) {
    return '';
  }

  const eventButtons = audioBrowserPreview.events
    .map((eventId) => (
      `          <button id="browser-audio-preview-event-${escapeHtml(eventId)}" type="button">Preview ${escapeHtml(eventId)}</button>`
    ))
    .join('\n');

  return [
    '      <section id="browser-audio-preview" class="audio-lite" aria-label="Audio Browser Preview v1">',
    '        <h3>Audio Browser Preview v1</h3>',
    `        <p>Local event cues stay browser-local and activate on click or key press. Events: ${audioBrowserPreview.events.length}.</p>`,
    ...(eventButtons.length > 0
      ? [
          '        <div class="audio-lite-actions">',
          eventButtons,
          '        </div>'
        ]
      : []),
    '        <p id="browser-audio-preview-status" class="audio-lite-status" aria-live="polite">Preview waits for input.</p>',
    '      </section>'
  ].join('\n');
}

function toCssPercent(value, total) {
  return `${(value / total) * 100}%`;
}

function renderUiSystemWidget(widget, screenId, parentSize, browserUiInputPreview) {
  const style = [
    `left:${toCssPercent(widget.x, parentSize.width)}`,
    `top:${toCssPercent(widget.y, parentSize.height)}`,
    ...(widget.width === null ? [] : [`width:${toCssPercent(widget.width, parentSize.width)}`]),
    ...(widget.height === null ? [] : [`height:${toCssPercent(widget.height, parentSize.height)}`])
  ].join(';');
  const elementId = `browser-ui-widget-${screenId}-${widget.widgetId}`;
  const isPreviewFocused =
    browserUiInputPreview?.focusedScreenId === screenId &&
    browserUiInputPreview.focusedWidgetId === widget.widgetId;
  const previewAction = browserUiInputPreview?.focusedScreenId === screenId
    ? browserUiInputPreview.actionCandidates.find((action) => action.widgetId === widget.widgetId)
    : undefined;
  const widgetAttributes = [
    `id="${escapeHtml(elementId)}"`,
    `data-widget-id="${escapeHtml(widget.widgetId)}"`,
    ...(previewAction
      ? [
          `data-ui-preview-action-id="${escapeHtml(previewAction.actionId)}"`
        ]
      : []),
    ...(isPreviewFocused ? ['data-ui-preview-focus="true"'] : [])
  ].join(' ');

  if (widget.kind === 'label') {
    return `          <div ${widgetAttributes} class="ui-widget ui-label" style="${style}">${escapeHtml(widget.text)}</div>`;
  }

  const childParentSize = {
    width: widget.width ?? parentSize.width,
    height: widget.height ?? parentSize.height
  };
  const children = widget.children
    .map((child) => renderUiSystemWidget(child, screenId, childParentSize, browserUiInputPreview))
    .join('\n');

  return [
    `          <div ${widgetAttributes} class="ui-widget ui-panel" style="${style}">`,
    children,
    '          </div>'
  ].filter((line) => line !== '').join('\n');
}

function renderUiSystemBlock(uiSystem, viewport, browserUiInputPreview) {
  const activeScreens = uiSystem?.screens?.filter((screen) => screen.active === true) ?? [];
  if (activeScreens.length === 0) {
    return '';
  }

  const lines = [
    '        <div id="browser-ui-system" class="ui-system-overlay" aria-label="UI System v1 visual overlay">'
  ];

  for (const screen of activeScreens) {
    lines.push(
      `          <section class="ui-screen" data-screen-id="${escapeHtml(screen.screenId)}" data-layer="${screen.layer}">`
    );
    for (const widget of screen.widgetTree) {
      lines.push(renderUiSystemWidget(widget, screen.screenId, viewport, browserUiInputPreview));
    }
    lines.push('          </section>');
  }

  lines.push('        </div>');
  return lines.join('\n');
}

function createBrowserUiInputPreviewStatus(browserUiInputPreview) {
  if (!browserUiInputPreview || browserUiInputPreview.focusedActionId === null) {
    return 'UI focus: none';
  }

  return `UI focus: ${browserUiInputPreview.focusedActionId}`;
}

function renderBrowserUiInputPreviewBlock(browserUiInputPreview) {
  if (!browserUiInputPreview) {
    return '';
  }

  return [
    `      <p id="browser-ui-input-preview-status" class="ui-input-preview" aria-live="polite">${escapeHtml(createBrowserUiInputPreviewStatus(browserUiInputPreview))}</p>`
  ].join('\n');
}

function createMovementBlockingMetadata(scene, renderSnapshot, controllableEntityId) {
  const cameraPosition = resolveCameraPosition(scene);
  const controllableDrawCall = renderSnapshot.drawCalls.find((drawCall) => drawCall.id === controllableEntityId);
  const controllableEntity = (scene.entities ?? []).find((entity) => entity?.id === controllableEntityId);
  const controllableBounds = controllableEntity
    ? resolveEntityCollisionBounds(controllableEntity, cameraPosition)
    : undefined;
  const blockers = (scene.entities ?? [])
    .flatMap((entity) => {
      const entityBounds = resolveEntityCollisionBounds(entity, cameraPosition);
      const collisionBounds = entityBounds?.solid === true && entity.id !== controllableEntityId
        ? [{
            id: entityBounds.id,
            x: entityBounds.x,
            y: entityBounds.y,
            width: entityBounds.width,
            height: entityBounds.height
          }]
        : [];

      return [
        ...collisionBounds,
        ...resolveTileCollisionBounds(entity, cameraPosition)
      ];
    })
    .sort((left, right) => left.id.localeCompare(right.id));

  return {
    enabled: true,
    controllableBounds: controllableDrawCall && controllableBounds?.solid === true
      ? {
          offsetX: controllableBounds.x - controllableDrawCall.x,
          offsetY: controllableBounds.y - controllableDrawCall.y,
          width: controllableBounds.width,
          height: controllableBounds.height
        }
      : null,
    blockers
  };
}

function createGameplayHudMetadata(renderSnapshot, movementBlockingEnabled) {
  return {
    enabled: true,
    movementBlockingEnabled,
    snapshotTick: renderSnapshot.tick
  };
}

function createPlayableSaveLoadMetadata() {
  return {
    enabled: true,
    kind: 'browser.playable-demo.local-state',
    version: 1
  };
}

function getAudioClipComponents(scene) {
  const clips = [];

  for (const entity of scene.entities ?? []) {
    for (const component of entity.components ?? []) {
      if (component?.kind !== AUDIO_CLIP_COMPONENT_KIND) {
        continue;
      }

      const fields = component.fields ?? {};
      clips.push({
        entityId: entity.id,
        clipId: fields.clipId,
        kind: fields.kind,
        trigger: fields.trigger ?? 'manual',
        volume: fields.volume ?? 1,
        loop: fields.loop === true,
        src: fields.src ?? null
      });
    }
  }

  return clips.sort((left, right) => {
    const clipOrder = left.clipId < right.clipId ? -1 : left.clipId > right.clipId ? 1 : 0;
    if (clipOrder !== 0) {
      return clipOrder;
    }
    return left.entityId < right.entityId ? -1 : left.entityId > right.entityId ? 1 : 0;
  });
}

function createAudioLiteTriggers(clips) {
  return AUDIO_LITE_TRIGGERS
    .map((trigger) => ({
      trigger,
      clipIds: clips
        .filter((clip) => clip.trigger === trigger)
        .map((clip) => clip.clipId)
        .sort((left, right) => left < right ? -1 : left > right ? 1 : 0)
    }))
    .filter((entry) => entry.clipIds.length > 0);
}

function createAudioLiteMetadata(scene) {
  const clips = getAudioClipComponents(scene);
  return {
    enabled: true,
    version: 1,
    clips,
    triggers: createAudioLiteTriggers(clips),
    warnings: clips
      .filter((clip) => clip.src === null)
      .map((clip) => ({
        code: 'AUDIO_CLIP_SRC_MISSING',
        entityId: clip.entityId,
        clipId: clip.clipId,
        message: 'audio.clip src is missing; browser playback will use silent diagnostic fallback'
      })),
    invalidRefs: []
  };
}

function createSpriteAnimationMetadata(scene) {
  return {
    enabled: true,
    ...createSpriteAnimationReportV1FromScene(scene)
  };
}

function createUiSystemMetadata(scene) {
  return {
    enabled: true,
    ...createUiSystemReportV1FromScene(scene)
  };
}

function createBrowserUiInputPreviewMetadata(scene) {
  const uiSystemReport = createUiSystemReportV1FromScene(scene);
  const uiNavigationFocusReport = createUiNavigationFocusReportV1FromUiSystemReport(uiSystemReport);
  const uiActionSemanticsReport = createUiActionSemanticsReportV1FromScene(scene);
  const uiLocalScreenStateReport = createUiLocalScreenStateReportV1FromReports({
    uiSystemReport,
    uiNavigationFocusReport,
    uiActionSemanticsReport
  });
  const initialState = buildUiStepInitialStateV1(
    uiActionSemanticsReport.actions,
    uiLocalScreenStateReport
  );

  return {
    enabled: true,
    browserUiInputPreviewVersion: BROWSER_UI_INPUT_PREVIEW_VERSION,
    sourceUiSystemReportVersion: uiLocalScreenStateReport.sourceUiSystemReportVersion,
    sourceUiNavigationFocusReportVersion: uiLocalScreenStateReport.sourceUiNavigationFocusReportVersion,
    sourceUiActionSemanticsReportVersion: uiActionSemanticsReport.uiActionSemanticsReportVersion,
    sourceUiLocalScreenStateReportVersion: uiLocalScreenStateReport.uiLocalScreenStateReportVersion,
    sourceUiExplicitInputStepReportVersion: UI_EXPLICIT_INPUT_STEP_REPORT_VERSION,
    scopePolicy: uiLocalScreenStateReport.scopePolicy,
    uiExplicitInputVersion: 1,
    focusedScreenId: uiLocalScreenStateReport.focusedScreenId,
    focusedEntityId: uiLocalScreenStateReport.focusedEntityId,
    focusedActionIndex: initialState.focusedActionIndex,
    focusedActionId: initialState.focusedActionId,
    focusedWidgetId: initialState.focusedWidgetId,
    actionCandidates: initialState.actionCandidates,
    warnings: [
      ...uiLocalScreenStateReport.warnings,
      ...initialState.warnings
    ]
  };
}

export function createBrowserPlayableDemoMetadataV1(scene, renderSnapshot, overrides = {}) {
  assertObject(scene, 'scene');
  validateRenderSnapshot(renderSnapshot);
  validateMetadataOverrides(overrides);

  const drawCallIds = new Set(renderSnapshot.drawCalls.map((drawCall) => drawCall.id));
  const sceneEntities = Array.isArray(scene.entities) ? scene.entities : [];
  const scenePreferredEntityId = sceneEntities
    .map((entity) => entity?.id)
    .find((entityId) => typeof entityId === 'string' && drawCallIds.has(entityId));

  const controllableEntityId =
    overrides.controllableEntityId ??
    scenePreferredEntityId ??
    renderSnapshot.drawCalls[0]?.id;

  return {
    ...(controllableEntityId ? { controllableEntityId } : {}),
    stepPx: overrides.stepPx ?? DEFAULT_BROWSER_PLAYABLE_STEP_PX,
    ...(overrides.movementBlocking === true
      ? { movementBlocking: createMovementBlockingMetadata(scene, renderSnapshot, controllableEntityId) }
      : {}),
    ...(overrides.gameplayHud === true
      ? { gameplayHud: createGameplayHudMetadata(renderSnapshot, overrides.movementBlocking === true) }
      : {}),
    ...(overrides.playableSaveLoad === true
      ? { playableSaveLoad: createPlayableSaveLoadMetadata() }
      : {}),
    ...(overrides.audioLite === true
      ? { audioLite: createAudioLiteMetadata(scene) }
      : {}),
    ...(overrides.audioBrowserPreview !== undefined
      ? { audioBrowserPreview: overrides.audioBrowserPreview }
      : {}),
    ...(overrides.spriteAnimation === true
      ? { spriteAnimation: createSpriteAnimationMetadata(scene) }
      : {}),
    ...(overrides.atlasMaterial !== undefined
      ? { atlasMaterial: overrides.atlasMaterial }
      : {}),
    ...(overrides.uiSystem === true
      ? { uiSystem: createUiSystemMetadata(scene) }
      : {}),
    ...(overrides.browserUiInputPreview === true
      ? { browserUiInputPreview: createBrowserUiInputPreviewMetadata(scene) }
      : {})
  };
}

export function renderBrowserPlayableDemoHtmlV1({ title, renderSnapshot, metadata = {} }) {
  assertNonEmptyString('title', title);
  validateRenderSnapshot(renderSnapshot);
  validateMetadata(metadata);

  const resolvedTitle = title.trim();
  const controllableEntityId = resolveControllableEntityId(renderSnapshot.drawCalls, metadata.controllableEntityId);
  const playableSaveLoadEnabled = Boolean(metadata.playableSaveLoad && typeof controllableEntityId === 'string');
  const audioLiteEnabled = metadata.audioLite?.enabled === true;
  const audioBrowserPreviewEnabled = metadata.audioBrowserPreview?.enabled === true;
  const audioBrowserPreviewEventIds = audioBrowserPreviewEnabled
    ? [...metadata.audioBrowserPreview.events]
    : [];
  const spriteAnimationEnabled = metadata.spriteAnimation?.enabled === true;
  const atlasMaterialEnabled = metadata.atlasMaterial?.enabled === true;
  const uiSystemEnabled = metadata.uiSystem?.enabled === true;
  const browserUiInputPreviewEnabled = metadata.browserUiInputPreview?.enabled === true;
  const stepPx = metadata.stepPx ?? DEFAULT_BROWSER_PLAYABLE_STEP_PX;
  const normalizedMetadata = {
    ...(controllableEntityId ? { controllableEntityId } : {}),
    stepPx,
    ...(metadata.movementBlocking ? { movementBlocking: metadata.movementBlocking } : {}),
    ...(metadata.gameplayHud ? { gameplayHud: metadata.gameplayHud } : {}),
    ...(playableSaveLoadEnabled ? { playableSaveLoad: metadata.playableSaveLoad } : {}),
    ...(audioLiteEnabled ? { audioLite: metadata.audioLite } : {}),
    ...(spriteAnimationEnabled ? { spriteAnimation: metadata.spriteAnimation } : {}),
    ...(atlasMaterialEnabled ? { atlasMaterial: metadata.atlasMaterial } : {}),
    ...(uiSystemEnabled ? { uiSystem: metadata.uiSystem } : {}),
    ...(browserUiInputPreviewEnabled ? { browserUiInputPreview: metadata.browserUiInputPreview } : {})
  };
  const metadataEntries = normalizeMetadataEntries({
    ...(controllableEntityId ? { controllableEntityId } : {}),
    stepPx
  });
  const metadataBlock = renderMetadataBlock(metadataEntries);
  const initialStatusText = createInitialStatusText(
    renderSnapshot,
    renderSnapshot.drawCalls,
    controllableEntityId,
    stepPx
  );
  const initialPositionText = createInitialPositionText(renderSnapshot.drawCalls, controllableEntityId);
  const gameplayHudRows = metadata.gameplayHud
    ? createInitialGameplayHudRows(renderSnapshot, renderSnapshot.drawCalls, controllableEntityId, metadata)
    : null;
  const gameplayHudBlock = renderGameplayHudBlock(gameplayHudRows);
  const playableSaveLoadBlock = renderPlayableSaveLoadBlock(playableSaveLoadEnabled);
  const audioLiteBlock = renderAudioLiteBlock(audioLiteEnabled ? metadata.audioLite : undefined);
  const audioBrowserPreviewBlock = renderAudioBrowserPreviewBlock(
    audioBrowserPreviewEnabled ? metadata.audioBrowserPreview : undefined
  );
  const browserUiInputPreviewBlock = renderBrowserUiInputPreviewBlock(
    browserUiInputPreviewEnabled ? metadata.browserUiInputPreview : undefined
  );
  const uiSystemBlock = renderUiSystemBlock(
    uiSystemEnabled ? metadata.uiSystem : undefined,
    renderSnapshot.viewport,
    browserUiInputPreviewEnabled ? metadata.browserUiInputPreview : undefined
  );
  const inlineData = escapeInlineJson({
    metadata: normalizedMetadata,
    renderSnapshot,
    version: BROWSER_PLAYABLE_DEMO_VERSION
  });

  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1" />',
    `  <title>${escapeHtml(resolvedTitle)}</title>`,
    '  <style>',
    '    :root { color-scheme: light; }',
    '    body { margin: 0; padding: 24px; font-family: "Courier New", monospace; background: #f4efe6; color: #201a13; }',
    '    main { display: grid; gap: 16px; max-width: 960px; margin: 0 auto; }',
    '    .frame { background: #fffdf8; border: 1px solid #d7cfc2; padding: 16px; overflow: auto; }',
    '    .instructions { display: grid; gap: 8px; margin: 0 0 12px; }',
    '    .instructions h2 { margin: 0; font-size: 1rem; }',
    '    .instructions p { margin: 0; }',
    '    .controls-list { display: grid; gap: 4px; margin: 0; padding-left: 20px; }',
    '    .hint { margin: 0 0 12px; }',
    '    .hud { margin: 0 0 12px; font-weight: 700; }',
    ...(metadata.gameplayHud
      ? [
          '    .gameplay-hud { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin: 0 0 12px; padding: 12px; border: 1px dashed #9d8f7e; background: #fff8ec; }',
          '    .gameplay-hud div { display: grid; gap: 2px; }',
          '    .gameplay-hud dt { font-weight: 700; }',
          '    .gameplay-hud dd { margin: 0; }'
        ]
      : []),
    ...(playableSaveLoadEnabled
      ? [
          '    .save-load { display: grid; gap: 8px; margin: 12px 0 0; padding: 12px; border: 1px dashed #7e9170; background: #f5ffef; }',
          '    .save-load h3 { margin: 0; font-size: 1rem; }',
          '    .save-load p { margin: 0; }',
          '    .save-load-actions { display: flex; flex-wrap: wrap; gap: 8px; }',
          '    .save-load textarea { width: 100%; min-height: 140px; box-sizing: border-box; font: inherit; border: 1px solid #201a13; background: #fffdf8; color: #201a13; }',
          '    .save-load-status { font-weight: 700; }'
        ]
      : []),
    ...(audioLiteEnabled || audioBrowserPreviewEnabled
      ? [
          '    .audio-lite { display: grid; gap: 8px; margin: 12px 0 0; padding: 12px; border: 1px dashed #7b8fa8; background: #eef6ff; }',
          '    .audio-lite h3 { margin: 0; font-size: 1rem; }',
          '    .audio-lite p { margin: 0; }',
          '    .audio-lite-actions { display: flex; flex-wrap: wrap; gap: 8px; }',
          '    .audio-lite-status { font-weight: 700; }'
        ]
      : []),
    ...(uiSystemEnabled
      ? [
          '    .canvas-stage { position: relative; width: min(100%, 640px); }',
          '    .ui-system-overlay { position: absolute; inset: 0; pointer-events: none; overflow: hidden; font-size: 12px; line-height: 1.2; color: #201a13; }',
          '    .ui-screen { position: absolute; inset: 0; }',
          '    .ui-widget { position: absolute; box-sizing: border-box; }',
          '    .ui-panel { border: 1px solid rgba(32, 26, 19, 0.55); background: rgba(255, 248, 236, 0.86); }',
          '    .ui-label { min-width: max-content; padding: 2px 4px; background: rgba(255, 253, 248, 0.92); border: 1px solid rgba(32, 26, 19, 0.35); font-weight: 700; }'
        ]
      : [
          '    .canvas-stage { width: min(100%, 640px); }'
        ]),
    ...(browserUiInputPreviewEnabled
      ? [
          '    .ui-input-preview { margin: 0 0 12px; padding: 8px 12px; border: 1px dashed #7b8fa8; background: #eef6ff; font-weight: 700; }',
          '    [data-ui-preview-focus="true"] { outline: 2px solid #2d6cdf; outline-offset: 2px; }'
        ]
      : []),
    '    canvas { display: block; width: 100%; height: auto; border: 1px solid #d7cfc2; background: #fffdf8; image-rendering: pixelated; }',
    '    canvas:focus { outline: 2px solid #201a13; outline-offset: 3px; }',
    '    .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px; }',
    '    button { font: inherit; padding: 8px 12px; border: 1px solid #201a13; background: #fffdf8; color: #201a13; cursor: pointer; }',
    '    button:focus { outline: 2px solid #201a13; outline-offset: 3px; }',
    '    button:disabled { cursor: not-allowed; opacity: 0.6; }',
    '    .meta { display: grid; gap: 8px; margin: 0; }',
    '    .meta div { display: grid; gap: 2px; }',
    '    .meta dt { font-weight: 700; }',
    '    .meta dd { margin: 0; }',
    '  </style>',
    '</head>',
    '<body>',
    '  <main>',
    '    <header>',
    `      <h1>${escapeHtml(resolvedTitle)}</h1>`,
    '    </header>',
    '    <section class="frame" aria-labelledby="browser-playable-demo-instructions-title">',
    '      <div class="instructions">',
    `        <h2 id="browser-playable-demo-instructions-title">${escapeHtml(resolvedTitle)}</h2>`,
    '        <p id="browser-playable-demo-instructions">Click the canvas and use WASD or Arrow Keys to move.</p>',
    '        <ul class="controls-list" aria-label="Controls">',
    `          <li>W or ArrowUp moves up by ${stepPx} px.</li>`,
    `          <li>A or ArrowLeft moves left by ${stepPx} px.</li>`,
    `          <li>S or ArrowDown moves down by ${stepPx} px.</li>`,
    `          <li>D or ArrowRight moves right by ${stepPx} px.</li>`,
    '        </ul>',
    '      </div>',
    `      <p class="hint">Click the canvas, then use Arrow Keys or WASD to move the highlighted rectangle by ${stepPx} px per keydown. Pause rendering stops the local redraw loop. Reset restores the snapshot position.</p>`,
    `      <p id="browser-playable-demo-position" class="hud" aria-live="polite">${escapeHtml(initialPositionText)}</p>`,
    gameplayHudBlock,
    playableSaveLoadBlock,
    audioLiteBlock,
    audioBrowserPreviewBlock,
    browserUiInputPreviewBlock,
    '      <noscript>This demo needs JavaScript enabled to capture keyboard input.</noscript>',
    '      <div class="canvas-stage">',
    `        <canvas id="browser-playable-demo-canvas" data-browser-demo-version="${BROWSER_PLAYABLE_DEMO_VERSION}" data-scene="${escapeHtml(renderSnapshot.scene)}" data-tick="${renderSnapshot.tick}" data-controllable-entity="${escapeHtml(controllableEntityId ?? '')}" width="${renderSnapshot.viewport.width}" height="${renderSnapshot.viewport.height}" tabindex="0" aria-label="Browser playable demo canvas" aria-describedby="browser-playable-demo-instructions browser-playable-demo-status"></canvas>`,
    uiSystemBlock,
    '      </div>',
    '      <div class="actions">',
    '        <button id="browser-playable-demo-pause" type="button">Pause rendering</button>',
    `        <button id="browser-playable-demo-reset" type="button" aria-controls="browser-playable-demo-canvas"${controllableEntityId ? '' : ' disabled'}>Reset position</button>`,
    '      </div>',
    '    </section>',
    '    <section class="frame">',
    `      <p id="browser-playable-demo-status" aria-live="polite">${escapeHtml(initialStatusText)}</p>`,
    '    </section>',
    metadataBlock.trimEnd(),
    '  </main>',
    `  <script id="browser-playable-demo-data" type="application/json">${inlineData}</script>`,
    '  <script>',
    '    (() => {',
    '      const dataElement = document.getElementById("browser-playable-demo-data");',
    '      const canvas = document.getElementById("browser-playable-demo-canvas");',
    '      const positionElement = document.getElementById("browser-playable-demo-position");',
    '      const pauseButton = document.getElementById("browser-playable-demo-pause");',
    '      const resetButton = document.getElementById("browser-playable-demo-reset");',
    '      const statusElement = document.getElementById("browser-playable-demo-status");',
    '      const payload = JSON.parse(dataElement.textContent);',
    ...(metadata.gameplayHud
      ? [
          '      const gameplayHudEnabled = payload.metadata.gameplayHud?.enabled === true;',
          '      const gameplayHudElements = gameplayHudEnabled',
          '        ? {',
          '            entity: document.getElementById("browser-gameplay-hud-entity"),',
          '            tick: document.getElementById("browser-gameplay-hud-tick"),',
          '            position: document.getElementById("browser-gameplay-hud-position"),',
          '            inputs: document.getElementById("browser-gameplay-hud-inputs"),',
          '            blockedMoves: document.getElementById("browser-gameplay-hud-blocked-moves"),',
          '            lastInput: document.getElementById("browser-gameplay-hud-last-input"),',
          '            lastResult: document.getElementById("browser-gameplay-hud-last-result"),',
          '            rendering: document.getElementById("browser-gameplay-hud-rendering"),',
          '            movementBlocking: document.getElementById("browser-gameplay-hud-movement-blocking")',
          '          }',
          '        : null;'
        ]
      : [
          '      const gameplayHudEnabled = false;',
          '      const gameplayHudElements = null;'
        ]),
    ...(playableSaveLoadEnabled
      ? [
          '      const playableSaveLoadEnabled = payload.metadata.playableSaveLoad?.enabled === true;',
          '      const exportStateButton = document.getElementById("browser-playable-demo-export-state");',
          '      const importStateButton = document.getElementById("browser-playable-demo-import-state");',
          '      const localStateTextArea = document.getElementById("browser-playable-demo-local-state");',
          '      const saveLoadStatusElement = document.getElementById("browser-playable-demo-save-load-status");'
        ]
      : [
          '      const playableSaveLoadEnabled = false;',
          '      const exportStateButton = null;',
          '      const importStateButton = null;',
          '      const localStateTextArea = null;',
          '      const saveLoadStatusElement = null;'
        ]),
    ...(audioLiteEnabled
      ? [
          '      const audioLiteEnabled = payload.metadata.audioLite?.enabled === true;',
          '      const audioLiteEnableButton = document.getElementById("browser-audio-lite-enable");',
          '      const audioLiteTestButton = document.getElementById("browser-audio-lite-test");',
          '      const audioLiteStatusElement = document.getElementById("browser-audio-lite-status");',
          '      const audioLiteEventCountElement = document.getElementById("browser-audio-lite-event-count");'
        ]
      : [
          '      const audioLiteEnabled = false;',
          '      const audioLiteEnableButton = null;',
          '      const audioLiteTestButton = null;',
          '      const audioLiteStatusElement = null;',
          '      const audioLiteEventCountElement = null;'
        ]),
    ...(audioBrowserPreviewEnabled
      ? [
          '      const audioBrowserPreviewEnabled = true;',
          `      const abpIds=${escapeInlineJson(audioBrowserPreviewEventIds)};`,
          '      const abpStatus=document.getElementById("browser-audio-preview-status");',
          '      const abpBtns=new Map(abpIds.map((id)=>[id,document.getElementById("browser-audio-preview-event-"+id)]).filter((entry)=>entry[1]));'
        ]
      : []),
    ...(spriteAnimationEnabled
      ? ['      const spriteAnimationEnabled = payload.metadata.spriteAnimation?.enabled === true;']
      : ['      const spriteAnimationEnabled = false;']),
    '      const atlasMaterialEnabled = payload.metadata.atlasMaterial?.enabled === true;',
    ...(browserUiInputPreviewEnabled
      ? [
          '      const uiP=payload.metadata.browserUiInputPreview,uiPS=document.getElementById("browser-ui-input-preview-status"),uiKD={ArrowRight:1,ArrowDown:1,KeyD:1,KeyS:1,ArrowLeft:-1,ArrowUp:-1,KeyA:-1,KeyW:-1,Enter:0,NumpadEnter:0,Space:0};'
        ]
      : []),
    '      const context = canvas.getContext("2d");',
    '      if (!context) {',
    '        if (resetButton) {',
    '          resetButton.disabled = true;',
    '        }',
    '        statusElement.textContent = "Canvas 2D is unavailable in this browser.";',
    '        return;',
    '      }',
    '      const initialDrawCalls = payload.renderSnapshot.drawCalls.map((drawCall) => ({ ...drawCall }));',
    '      const drawCalls = initialDrawCalls.map((drawCall) => ({ ...drawCall }));',
    '      const spriteImageStateById = new Map();',
    '      const spriteImageStateByAssetSrc = new Map();',
    '      function makeSpriteImageState(assetSrc) {',
    '        if (typeof Image !== "function") {',
    '          return { image: null, loaded: false, failed: true };',
    '        }',
    '        const image = new Image();',
    '        const state = {',
    '          image,',
    '          loaded: false,',
    '          failed: false',
    '        };',
    '        image.onload = () => {',
    '          state.loaded = true;',
    '          state.failed = false;',
    '          redraw();',
    '        };',
    '        image.onerror = () => {',
    '          state.loaded = false;',
    '          state.failed = true;',
    '          redraw();',
    '        };',
    '        image.src = assetSrc;',
    '        return state;',
    '      }',
    '      function getSpriteImageState(assetSrc) {',
    '        let state = spriteImageStateByAssetSrc.get(assetSrc);',
    '        if (!state) {',
    '          state = makeSpriteImageState(assetSrc);',
    '          spriteImageStateByAssetSrc.set(assetSrc, state);',
    '        }',
    '        return state;',
    '      }',
    '      for (let index = 0; index < drawCalls.length; index += 1) {',
    '        const drawCall = drawCalls[index];',
    '        if (drawCall.kind === "sprite" && typeof drawCall.assetSrc === "string") {',
    '          spriteImageStateById.set(drawCall.id, getSpriteImageState(drawCall.assetSrc));',
    '        }',
    '      }',
    '      const atlasSpriteByDrawCallId = new Map();',
    '      if (atlasMaterialEnabled) {',
    '        for (const sprite of payload.metadata.atlasMaterial.sprites) {',
    '          const drawCall = drawCalls.find((candidate) =>',
    '            candidate.kind === "sprite" && candidate.id === sprite.drawCallId && candidate.assetId === sprite.assetId',
    '          );',
    '          if (drawCall) {',
    '            atlasSpriteByDrawCallId.set(drawCall.id, sprite);',
    '          }',
    '        }',
    '      }',
    '      function drawAtlasSpriteImage(image, sprite, drawCall) {',
    '        const previousImageSmoothingEnabled = context.imageSmoothingEnabled;',
    '        context.imageSmoothingEnabled = sprite.sampler !== "nearest";',
    '        context.drawImage(',
    '          image,',
    '          sprite.sourceX,',
    '          sprite.sourceY,',
    '          sprite.sourceWidth,',
    '          sprite.sourceHeight,',
    '          drawCall.x,',
    '          drawCall.y,',
    '          drawCall.width,',
    '          drawCall.height',
    '        );',
    '        context.imageSmoothingEnabled = previousImageSmoothingEnabled;',
    '      }',
    ...(spriteAnimationEnabled
      ? [
          '      const spriteAnimationByDrawCallId = new Map();',
          '      let spriteAnimationTimeMs = 0;',
          '      let spriteAnimationLastFrameTimeMs = null;',
          '      if (spriteAnimationEnabled) {',
          '        for (const animation of payload.metadata.spriteAnimation.animations) {',
          '          const drawCall = drawCalls.find((candidate) =>',
          '            candidate.kind === "sprite" && candidate.id === animation.entityId && candidate.assetId === animation.assetId',
          '          );',
          '          if (drawCall) {',
          '            spriteAnimationByDrawCallId.set(drawCall.id, animation);',
          '          }',
          '        }',
          '      }',
          '      function syncSpriteAnimationTime(nextFrameTimeMs) {',
          '        if (typeof nextFrameTimeMs === "number" && Number.isFinite(nextFrameTimeMs) && nextFrameTimeMs >= 0) {',
          '          if (spriteAnimationLastFrameTimeMs !== null) {',
          '            spriteAnimationTimeMs += Math.max(0, nextFrameTimeMs - spriteAnimationLastFrameTimeMs);',
          '          }',
          '          spriteAnimationLastFrameTimeMs = nextFrameTimeMs;',
          '          return;',
          '        }',
          '        spriteAnimationTimeMs += 1000 / 60;',
          '        spriteAnimationLastFrameTimeMs = null;',
          '      }',
          '      function resolveSpriteAnimationFrame(animation) {',
          '        if (!animation || !Array.isArray(animation.frames) || animation.frames.length === 0) {',
          '          return null;',
          '        }',
          '        const frameDurationMs = 1000 / animation.fps;',
          '        const rawFrameIndex = Math.floor(spriteAnimationTimeMs / frameDurationMs);',
          '        const frameIndex = animation.loop',
          '          ? rawFrameIndex % animation.frames.length',
          '          : Math.min(rawFrameIndex, animation.frames.length - 1);',
          '        return animation.frames[frameIndex] ?? animation.frames[0] ?? null;',
          '      }'
        ]
      : []),
    '      const controllableEntityId = payload.metadata.controllableEntityId ?? null;',
    '      let controllableIndex = controllableEntityId === null',
    '        ? -1',
    '        : drawCalls.findIndex((drawCall) => drawCall.id === controllableEntityId);',
    '      if (controllableIndex === -1 && drawCalls.length > 0) {',
    '        controllableIndex = 0;',
    '      }',
    '      const initialControlledPosition = controllableIndex === -1',
    '        ? null',
    '        : { x: drawCalls[controllableIndex].x, y: drawCalls[controllableIndex].y };',
    '      const stepPx = payload.metadata.stepPx;',
    '      const snapshotTick = payload.renderSnapshot.tick;',
    '      let inputCount = 0;',
    '      let blockedMoveCount = 0;',
    '      let lastInput = "none";',
    '      let lastResult = "idle";',
    '      let animationFrameHandle = null;',
    '      let redrawLoopPaused = false;',
    '      let audioLiteUnlocked = false;',
    '      let audioLiteEventCount = 0;',
    '      let audioLiteContext = null;',
    ...(audioBrowserPreviewEnabled
      ? ['      let abpC=0,abpX=undefined;']
      : []),
    ...(browserUiInputPreviewEnabled
      ? ['      let uiI=uiP.focusedActionIndex; const uiScreen=uiP.focusedScreenId,uiA=uiP.actionCandidates.map((a)=>({...a}));']
      : []),
    '      if (resetButton && controllableIndex === -1) {',
    '        resetButton.disabled = true;',
    '      }',
    '      function updatePositionHud() {',
    '        if (controllableIndex === -1) {',
    '          positionElement.textContent = "Position: none";',
    '          return;',
    '        }',
    '        const controlled = drawCalls[controllableIndex];',
    '        positionElement.textContent = "Position: x " + controlled.x + ", y " + controlled.y;',
    '      }',
    '      function updateStatus() {',
    '        if (controllableIndex === -1) {',
    '          statusElement.textContent = "Snapshot tick " + snapshotTick + ". No controllable rect. Step " + stepPx + " px.";',
    '          return;',
    '        }',
    '        const controlled = drawCalls[controllableIndex];',
    '        statusElement.textContent =',
    '          "Snapshot tick " +',
    '          snapshotTick +',
    '          ". Inputs " +',
    '          inputCount +',
    '          ". Controlled rect " +',
    '          controlled.id +',
    '          " at (" +',
    '          controlled.x +',
    '          ", " +',
    '          controlled.y +',
    '          "). Step " +',
    '          stepPx +',
    '          " px.";',
    '      }',
    '      function updateGameplayHud() {',
    '        if (!gameplayHudElements) {',
    '          return;',
    '        }',
    '        const controlled = controllableIndex === -1 ? null : drawCalls[controllableIndex];',
    '        gameplayHudElements.entity.textContent = controlled ? controlled.id : "none";',
    '        gameplayHudElements.tick.textContent = String(snapshotTick);',
    '        gameplayHudElements.position.textContent = controlled',
    '          ? "x " + controlled.x + ", y " + controlled.y',
    '          : "none";',
    '        gameplayHudElements.inputs.textContent = String(inputCount);',
    '        gameplayHudElements.blockedMoves.textContent = String(blockedMoveCount);',
    '        gameplayHudElements.lastInput.textContent = lastInput;',
    '        gameplayHudElements.lastResult.textContent = lastResult;',
    '        gameplayHudElements.rendering.textContent = redrawLoopPaused ? "paused" : "running";',
    '        gameplayHudElements.movementBlocking.textContent = payload.metadata.gameplayHud?.movementBlockingEnabled === true',
    '          ? "enabled"',
    '          : "disabled";',
    '      }',
    '      function updatePauseButton() {',
    '        pauseButton.textContent = redrawLoopPaused ? "Resume rendering" : "Pause rendering";',
    '      }',
    '      function buildPlayableLocalState() {',
    '        const controlled = controllableIndex === -1 ? null : drawCalls[controllableIndex];',
    '        const state = {',
    '          version: 1,',
    '          kind: "browser.playable-demo.local-state",',
    '          sceneId: payload.renderSnapshot.scene,',
    '          tick: snapshotTick,',
    '          controlledEntityId: controlled ? controlled.id : null,',
    '          positions: controlled ? [{ entityId: controlled.id, x: controlled.x, y: controlled.y }] : [],',
    '          options: {',
    '            movementBlocking: payload.metadata.movementBlocking?.enabled === true,',
    '            gameplayHud: gameplayHudEnabled,',
    '            playableSaveLoad: playableSaveLoadEnabled,',
    '            ...(audioLiteEnabled ? { audioLite: true } : {})',
    '          }',
    '        };',
    '        if (gameplayHudEnabled) {',
    '          state.gameplayHud = {',
    '            inputs: inputCount,',
    '            blockedMoves: blockedMoveCount,',
    '            lastInput,',
    '            lastResult',
    '          };',
    '        }',
    '        return state;',
    '      }',
    '      function formatPlayableLocalState(state) {',
    '        return JSON.stringify(state, null, 2);',
    '      }',
    '      function updateSaveLoadStatus(message) {',
    '        if (saveLoadStatusElement) {',
    '          saveLoadStatusElement.textContent = message;',
    '        }',
    '      }',
    '      function exportPlayableLocalState() {',
    '        if (!localStateTextArea) {',
    '          return;',
    '        }',
    '        localStateTextArea.value = formatPlayableLocalState(buildPlayableLocalState());',
    '        updateSaveLoadStatus("Local state exported.");',
    '        canvas.focus();',
    '      }',
    '      function assertPlayableLocalState(condition, message) {',
    '        if (!condition) {',
    '          throw new Error(message);',
    '        }',
    '      }',
    '      function readPlayableLocalStatePosition(state) {',
    '        assertPlayableLocalState(state && typeof state === "object" && !Array.isArray(state), "state must be an object");',
    '        assertPlayableLocalState(state.version === 1, "version must be 1");',
    '        assertPlayableLocalState(state.kind === "browser.playable-demo.local-state", "kind is unsupported");',
    '        assertPlayableLocalState(state.sceneId === payload.renderSnapshot.scene, "sceneId does not match this demo");',
    '        assertPlayableLocalState(state.tick === snapshotTick, "tick does not match this demo");',
    '        const controlled = controllableIndex === -1 ? null : drawCalls[controllableIndex];',
    '        assertPlayableLocalState(controlled !== null, "this demo has no controllable entity");',
    '        assertPlayableLocalState(state.controlledEntityId === controlled.id, "controlledEntityId does not match this demo");',
    '        assertPlayableLocalState(Array.isArray(state.positions), "positions must be an array");',
    '        const position = state.positions.find((entry) => entry && entry.entityId === controlled.id);',
    '        assertPlayableLocalState(position !== undefined, "controlled position is missing");',
    '        assertPlayableLocalState(Number.isInteger(position.x), "position.x must be an integer");',
    '        assertPlayableLocalState(Number.isInteger(position.y), "position.y must be an integer");',
    '        if (state.options !== undefined) {',
    '          assertPlayableLocalState(state.options && typeof state.options === "object" && !Array.isArray(state.options), "options must be an object");',
    '          assertPlayableLocalState(state.options.playableSaveLoad === true, "options.playableSaveLoad must be true");',
    '          assertPlayableLocalState(state.options.gameplayHud === gameplayHudEnabled, "options.gameplayHud does not match this demo");',
    '          assertPlayableLocalState(state.options.movementBlocking === (payload.metadata.movementBlocking?.enabled === true), "options.movementBlocking does not match this demo");',
    '          if (state.options.audioLite !== undefined) {',
    '            assertPlayableLocalState(state.options.audioLite === audioLiteEnabled, "options.audioLite does not match this demo");',
    '          }',
    '        }',
    '        return position;',
    '      }',
    '      function applyPlayableLocalState(state) {',
    '        const position = readPlayableLocalStatePosition(state);',
    '        if (movementWouldBeBlocked(position.x, position.y)) {',
    '          throw new Error("position is blocked in this demo");',
    '        }',
    '        const controlled = drawCalls[controllableIndex];',
    '        controlled.x = position.x;',
    '        controlled.y = position.y;',
    '        if (gameplayHudEnabled) {',
    '          const loadedHud = state.gameplayHud && typeof state.gameplayHud === "object" ? state.gameplayHud : {};',
    '          inputCount = Number.isInteger(loadedHud.inputs) ? loadedHud.inputs : 0;',
    '          blockedMoveCount = Number.isInteger(loadedHud.blockedMoves) ? loadedHud.blockedMoves : 0;',
    '          lastInput = typeof loadedHud.lastInput === "string" && loadedHud.lastInput.length > 0 ? loadedHud.lastInput : "none";',
    '          lastResult = typeof loadedHud.lastResult === "string" && loadedHud.lastResult.length > 0 ? loadedHud.lastResult : "loaded";',
    '        } else {',
    '          lastResult = "loaded";',
    '        }',
    '        redraw();',
    '        updateGameplayHud();',
    '        updateSaveLoadStatus("Local state imported.");',
    '        canvas.focus();',
    '      }',
    '      function importPlayableLocalState() {',
    '        if (!localStateTextArea) {',
    '          return;',
    '        }',
    '        try {',
    '          applyPlayableLocalState(JSON.parse(localStateTextArea.value));',
    '        } catch (error) {',
    '          updateSaveLoadStatus("Import failed: " + error.message);',
    '          canvas.focus();',
    '        }',
    '      }',
    '      function resetDrawCalls() {',
    '        drawCalls.length = 0;',
    '        for (let index = 0; index < initialDrawCalls.length; index += 1) {',
    '          drawCalls.push({ ...initialDrawCalls[index] });',
    '        }',
    ...(spriteAnimationEnabled
      ? ['        spriteAnimationTimeMs = 0;', '        spriteAnimationLastFrameTimeMs = null;']
      : []),
    '        inputCount = 0;',
    '        blockedMoveCount = 0;',
    '        lastInput = "none";',
    '        lastResult = "reset";',
    '        updateSaveLoadStatus("Local state reset.");',
    '      }',
    ...(audioLiteEnabled
      ? [
          '      function updateAudioLiteStatus(message) {',
          '        if (audioLiteStatusElement) {',
          '          audioLiteStatusElement.textContent = message;',
          '        }',
          '      }',
          '      function updateAudioLiteEventCount() {',
          '        if (audioLiteEventCountElement) {',
          '          audioLiteEventCountElement.textContent = "Audio events: " + audioLiteEventCount;',
          '        }',
          '      }',
          '      function audioLiteClipIdsForTrigger(trigger) {',
          '        const entry = payload.metadata.audioLite.triggers.find((candidate) => candidate.trigger === trigger);',
          '        return entry ? entry.clipIds : [];',
          '      }',
          '      function audioLiteVolumeForClipIds(clipIds) {',
          '        let volume = 0.25;',
          '        for (const clipId of clipIds) {',
          '          const clip = payload.metadata.audioLite.clips.find((candidate) => candidate.clipId === clipId);',
          '          if (clip) {',
          '            volume = Math.max(volume, clip.volume);',
          '          }',
          '        }',
          '        return Math.min(volume, 1) * 0.08;',
          '      }',
          '      function enableAudioLite() {',
          '        audioLiteUnlocked = true;',
          '        if (audioLiteContext === null) {',
          '          const AudioContextCtor = globalThis.AudioContext || globalThis.webkitAudioContext;',
          '          if (typeof AudioContextCtor === "function") {',
          '            try {',
          '              audioLiteContext = new AudioContextCtor();',
          '            } catch (error) {',
          '              audioLiteContext = false;',
          '            }',
          '          } else {',
          '            audioLiteContext = false;',
          '          }',
          '        }',
          '        updateAudioLiteStatus(audioLiteContext ? "Audio Lite enabled. Diagnostic cues active." : "Audio Lite enabled. Silent diagnostic fallback active.");',
          '        recordAudioLiteTrigger("onDemoStart");',
          '        canvas.focus();',
          '      }',
          '      function playAudioLiteDiagnosticCue(trigger, clipIds) {',
          '        if (!audioLiteContext || typeof audioLiteContext.createOscillator !== "function") {',
          '          return;',
          '        }',
          '        const oscillator = audioLiteContext.createOscillator();',
          '        const gain = audioLiteContext.createGain();',
          '        const baseFrequency = trigger === "onBlockedMove" ? 164 : trigger === "onMove" ? 330 : trigger === "manual" ? 440 : 220;',
          '        oscillator.type = "square";',
          '        oscillator.frequency.value = baseFrequency;',
          '        gain.gain.value = audioLiteVolumeForClipIds(clipIds);',
          '        oscillator.connect(gain);',
          '        gain.connect(audioLiteContext.destination);',
          '        oscillator.start(audioLiteContext.currentTime);',
          '        oscillator.stop(audioLiteContext.currentTime + 0.08);',
          '      }',
          '      function recordAudioLiteTrigger(trigger) {',
          '        const clipIds = audioLiteClipIdsForTrigger(trigger);',
          '        if (clipIds.length === 0) {',
          '          return;',
          '        }',
          '        audioLiteEventCount += 1;',
          '        updateAudioLiteEventCount();',
          '        if (!audioLiteUnlocked) {',
          '          updateAudioLiteStatus("Audio Lite cue queued until user gesture: " + trigger + ".");',
          '          return;',
          '        }',
          '        playAudioLiteDiagnosticCue(trigger, clipIds);',
          '        updateAudioLiteStatus("Audio Lite trigger: " + trigger + " (" + clipIds.join(", ") + ").");',
          '      }'
        ]
      : [
          '      function recordAudioLiteTrigger() {}',
          '      function updateAudioLiteEventCount() {}'
        ]),
    ...(audioBrowserPreviewEnabled
      ? [
          '      function abpI(){if(abpX!==undefined)return;const A=globalThis.AudioContext||globalThis.webkitAudioContext;if(typeof A==="function"){try{abpX=new A();}catch{abpX=false;}}else{abpX=false;}}',
          '      function abpP(id){abpI();if(!abpX?.createOscillator)return false;try{if(abpX.state==="suspended")abpX.resume()?.catch?.(()=>abpStatus.textContent="Audio unavailable.");const o=abpX.createOscillator(),g=abpX.createGain(),f={"scene.start":220,"ui.navigate":392,"ui.activate":494,"player.move":330,"player.blocked":164,"manual.preview":440}[id]??220;o.type=id==="scene.start"?"triangle":"square";o.frequency.value=f;g.gain.value=.08;o.connect(g);g.connect(abpX.destination);o.start(abpX.currentTime);o.stop(abpX.currentTime+.08);return true;}catch{return false;}}',
          '      function abp(id){if(!abpBtns.has(id))return;abpC+=1;abpStatus.textContent=(abpP(id)?"Preview: ":"Audio unavailable: ")+id+" ("+abpC+").";}'
        ]
      : []),
    '      function resetControlledPosition() {',
    '        if (controllableIndex === -1 || initialControlledPosition === null) {',
    '          return;',
    '        }',
    '        resetDrawCalls();',
    '        redraw();',
    '        updateGameplayHud();',
    '        canvas.focus();',
    '      }',
    '      function redraw() {',
    '        context.clearRect(0, 0, canvas.width, canvas.height);',
    '        context.strokeStyle = "#201a13";',
    '        context.lineWidth = 1;',
    '        for (let index = 0; index < drawCalls.length; index += 1) {',
    '          const drawCall = drawCalls[index];',
    '          const isControlled = index === controllableIndex;',
    '          const fillStyle = isControlled ? "#b74f2a" : "#201a13";',
    '          const spriteImageState = drawCall.kind === "sprite" ? spriteImageStateById.get(drawCall.id) : undefined;',
    '          const canDrawImage = spriteImageState !== undefined && spriteImageState.loaded && !spriteImageState.failed;',
    '          if (canDrawImage) {',
    '            try {',
    ...(spriteAnimationEnabled
      ? [
          '              const spriteAnimation = drawCall.kind === "sprite" ? spriteAnimationByDrawCallId.get(drawCall.id) : undefined;',
          '              const spriteAnimationFrame = resolveSpriteAnimationFrame(spriteAnimation);',
          '              if (spriteAnimationFrame) {',
          '                context.drawImage(',
          '                  spriteImageState.image,',
          '                  spriteAnimationFrame.x,',
          '                  spriteAnimationFrame.y,',
          '                  spriteAnimation.frameWidth,',
          '                  spriteAnimation.frameHeight,',
          '                  drawCall.x,',
          '                  drawCall.y,',
          '                  drawCall.width,',
          '                  drawCall.height',
          '                );',
          '              } else {',
          '                const atlasSprite = drawCall.kind === "sprite" ? atlasSpriteByDrawCallId.get(drawCall.id) : undefined;',
          '                if (atlasSprite) {',
          '                  drawAtlasSpriteImage(spriteImageState.image, atlasSprite, drawCall);',
          '                } else {',
          '                context.drawImage(',
          '                  spriteImageState.image,',
          '                  drawCall.x,',
          '                  drawCall.y,',
          '                  drawCall.width,',
          '                  drawCall.height',
          '                );',
          '                }',
          '              }'
        ]
      : [
          '              const atlasSprite = drawCall.kind === "sprite" ? atlasSpriteByDrawCallId.get(drawCall.id) : undefined;',
          '              if (atlasSprite) {',
          '                drawAtlasSpriteImage(spriteImageState.image, atlasSprite, drawCall);',
          '              } else {',
          '              context.drawImage(',
          '                spriteImageState.image,',
          '                drawCall.x,',
          '                drawCall.y,',
          '                drawCall.width,',
          '                drawCall.height',
          '              );',
          '              }'
        ]),
    '              context.strokeRect(drawCall.x, drawCall.y, drawCall.width, drawCall.height);',
    '              continue;',
    '            } catch (error) {',
    '              spriteImageState.failed = true;',
    '            }',
    '          }',
    '          context.fillStyle = fillStyle;',
    '          context.fillRect(drawCall.x, drawCall.y, drawCall.width, drawCall.height);',
    '          context.strokeRect(drawCall.x, drawCall.y, drawCall.width, drawCall.height);',
    '        }',
    '        updatePositionHud();',
    '        updateStatus();',
    '      }',
    '      function scheduleRedrawLoop() {',
    '        if (redrawLoopPaused || animationFrameHandle !== null) {',
    '          return;',
    '        }',
    '        animationFrameHandle = requestAnimationFrame(renderFrame);',
    '      }',
    '      function renderFrame(frameTimeMs) {',
    '        animationFrameHandle = null;',
    '        if (redrawLoopPaused) {',
    '          return;',
    '        }',
    ...(spriteAnimationEnabled
      ? ['        syncSpriteAnimationTime(frameTimeMs);']
      : []),
    '        redraw();',
    '        scheduleRedrawLoop();',
    '      }',
    '      function setRedrawLoopPaused(nextPaused) {',
    '        if (redrawLoopPaused === nextPaused) {',
    '          return;',
    '        }',
    '        redrawLoopPaused = nextPaused;',
    ...(spriteAnimationEnabled
      ? ['        spriteAnimationLastFrameTimeMs = null;']
      : []),
    '        if (redrawLoopPaused) {',
    '          if (animationFrameHandle !== null) {',
    '            cancelAnimationFrame(animationFrameHandle);',
    '            animationFrameHandle = null;',
    '          }',
    '        } else {',
    '          redraw();',
    '          scheduleRedrawLoop();',
    '        }',
    '        updatePauseButton();',
    '        updateGameplayHud();',
    '      }',
    '      function getMovementDelta(code) {',
    '        if (code === "ArrowRight" || code === "KeyD") {',
    '          return { x: 1, y: 0 };',
    '        }',
    '        if (code === "ArrowLeft" || code === "KeyA") {',
    '          return { x: -1, y: 0 };',
    '        }',
    '        if (code === "ArrowUp" || code === "KeyW") {',
    '          return { x: 0, y: -1 };',
    '        }',
    '        if (code === "ArrowDown" || code === "KeyS") {',
    '          return { x: 0, y: 1 };',
    '        }',
    '        return undefined;',
    '      }',
    '      function boundsOverlap(left, right) {',
    '        return (',
    '          left.x < right.x + right.width &&',
    '          left.x + left.width > right.x &&',
    '          left.y < right.y + right.height &&',
    '          left.y + left.height > right.y',
    '        );',
    '      }',
    '      function movementWouldBeBlocked(candidateX, candidateY) {',
    '        const movementBlocking = payload.metadata.movementBlocking;',
    '        if (!movementBlocking || movementBlocking.enabled !== true || movementBlocking.controllableBounds === null) {',
    '          return false;',
    '        }',
    '        const candidateBounds = {',
    '          x: candidateX + movementBlocking.controllableBounds.offsetX,',
    '          y: candidateY + movementBlocking.controllableBounds.offsetY,',
    '          width: movementBlocking.controllableBounds.width,',
    '          height: movementBlocking.controllableBounds.height',
    '        };',
    '        return movementBlocking.blockers.some((blocker) => boundsOverlap(candidateBounds, blocker));',
    '      }',
    ...(browserUiInputPreviewEnabled
      ? [
          '      function uiKey(e){const d=uiKD[e.code];if(d===undefined)return false;if(uiA.length===0){if(uiPS)uiPS.textContent="UI preview noop: no actions";return false;}e.preventDefault();if(uiI===null)uiI=0;const el=(a)=>a&&uiScreen?document.getElementById("browser-ui-widget-"+uiScreen+"-"+a.widgetId):null;for(const a of uiA){const n=el(a);if(n){n.removeAttribute("data-ui-preview-focus");n.removeAttribute("data-ui-preview-activated");}}let a=uiA[uiI]??null;if(d===0){const n=el(a);if(n){n.setAttribute("data-ui-preview-focus","true");n.setAttribute("data-ui-preview-activated","true");}if(uiPS)uiPS.textContent=a?"UI activated: "+a.actionId:"UI preview noop: no action focus";return true;}const next=uiI+d;uiI=Math.max(0,Math.min(next,uiA.length-1));a=uiA[uiI]??null;const n=el(a);if(n)n.setAttribute("data-ui-preview-focus","true");if(uiPS)uiPS.textContent=a?(uiI===next?"UI focus: ":"UI focus boundary: ")+a.actionId:"UI focus: none";return true;}'
        ]
      : []),
    '      canvas.addEventListener("click", () => {',
    '        canvas.focus();',
    '      });',
    '      pauseButton.addEventListener("click", () => {',
    '        setRedrawLoopPaused(!redrawLoopPaused);',
    '      });',
    '      resetButton.addEventListener("click", () => {',
    '        resetControlledPosition();',
    '      });',
    '      if (exportStateButton) {',
    '        exportStateButton.addEventListener("click", exportPlayableLocalState);',
    '      }',
    '      if (importStateButton) {',
    '        importStateButton.addEventListener("click", importPlayableLocalState);',
    '      }',
    '      if (audioLiteEnableButton) {',
    '        audioLiteEnableButton.addEventListener("click", enableAudioLite);',
    '      }',
    '      if (audioLiteTestButton) {',
    '        audioLiteTestButton.addEventListener("click", () => {',
    '          if (!audioLiteUnlocked) {',
    '            enableAudioLite();',
    '          }',
    '          recordAudioLiteTrigger("manual");',
    '          canvas.focus();',
    '        });',
    '      }',
    ...(audioBrowserPreviewEnabled
      ? [
          '      for (const [eventId, button] of abpBtns.entries()) {',
          '        if (!button) {',
          '          continue;',
          '        }',
          '        button.addEventListener("click", () => {',
          '          abp(eventId);',
          '          canvas.focus();',
          '        });',
          '      }'
        ]
      : []),
    '      canvas.addEventListener("keydown", (event) => {',
    ...(browserUiInputPreviewEnabled
      ? [
          '        if (uiKey(event)) {',
          ...(audioBrowserPreviewEnabled
            ? ['          abp(event.code === "Enter" || event.code === "NumpadEnter" || event.code === "Space" ? "ui.activate" : "ui.navigate");']
            : []),
          '          lastInput = event.code || "unknown";',
          '          lastResult = "ui-preview";',
          '          updateGameplayHud();',
          '          return;',
          '        }'
        ]
      : []),
    '        const delta = getMovementDelta(event.code);',
    '        if (!delta) {',
    '          lastInput = event.code || "unknown";',
    '          lastResult = "ignored";',
    '          updateGameplayHud();',
    '          return;',
    '        }',
    '        if (controllableIndex === -1) {',
    '          lastInput = event.code || "unknown";',
    '          lastResult = "ignored";',
    '          updateGameplayHud();',
    '          return;',
    '        }',
    '        event.preventDefault();',
    '        const controlled = drawCalls[controllableIndex];',
    '        const candidateX = controlled.x + delta.x * stepPx;',
    '        const candidateY = controlled.y + delta.y * stepPx;',
    '        lastInput = event.code || "unknown";',
    '        if (movementWouldBeBlocked(candidateX, candidateY)) {',
    '          blockedMoveCount += 1;',
    '          lastResult = "blocked";',
    '          recordAudioLiteTrigger("onBlockedMove");',
    ...(audioBrowserPreviewEnabled
      ? ['          abp("player.blocked");']
      : []),
    '          redraw();',
    '          updateGameplayHud();',
    '          return;',
    '        }',
    '        controlled.x = candidateX;',
    '        controlled.y = candidateY;',
    '        inputCount += 1;',
    '        lastResult = "moved";',
    '        recordAudioLiteTrigger("onMove");',
    ...(audioBrowserPreviewEnabled
      ? ['        abp("player.move");']
      : []),
    '        redraw();',
    '        updateGameplayHud();',
    '      });',
    '      updatePauseButton();',
    '      redraw();',
    '      updateGameplayHud();',
    '      updateAudioLiteEventCount();',
    '      scheduleRedrawLoop();',
    '      canvas.focus();',
    '    })();',
    '  </script>',
    '</body>',
    '</html>',
    ''
  ].filter((line, index, lines) => !(line === '' && lines[index - 1] === '')).join('\n');
}
