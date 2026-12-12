export { loadSchemaRegistry, getRepoRoot } from './schema/registry.mjs';
export { validateSceneFile, formatValidationReport } from './scene/validate-scene.mjs';
export { validateLoopScene, formatSceneValidationReportV1 } from './scene/validate-loop-scene.mjs';
export {
  buildSceneStrictValidationReportV1,
  formatSceneStrictValidationReportV1,
  SCENE_STRICT_VALIDATION_REPORT_VERSION
} from './scene/build-scene-strict-validation-report-v1.mjs';
export {
  buildSceneTransitionReportV1,
  SCENE_TRANSITION_REPORT_VERSION
} from './scene/build-scene-transition-report-v1.mjs';
export {
  buildSceneCompositionManifestReportV1,
  SCENE_COMPOSITION_MANIFEST_VERSION,
  SCENE_COMPOSITION_MANIFEST_REPORT_VERSION
} from './scene/build-scene-composition-manifest-report-v1.mjs';
export { buildPrefabValidationReportV1 } from './scene/build-prefab-validation-report-v1.mjs';
export { buildPrefabUsageReportV1 } from './scene/build-prefab-usage-report-v1.mjs';
export { buildPrefabUsageReportV2 } from './scene/build-prefab-usage-report-v2.mjs';
export { validateSaveFile } from './save/validate-save.mjs';
export { canonicalJSONStringify, sha256Hex, createSha256Checksum } from './save/canonical-json.mjs';
export { saveStateSnapshotV1, loadStateSnapshotSaveV1 } from './save/state-snapshot-save.mjs';
export { validateInputIntentV1, validateInputIntentV1File } from './input/validate-input-intent-v1.mjs';
export { loadValidatedInputIntentV1 } from './input/load-validated-input-intent-v1.mjs';
export { createInputIntentFromKeyboardV1 } from './input/create-input-intent-from-keyboard-v1.mjs';
export {
  validateUiExplicitInputV1,
  validateUiExplicitInputV1File
} from './input/validate-ui-explicit-input-v1.mjs';
export { loadValidatedUiExplicitInputV1 } from './input/load-validated-ui-explicit-input-v1.mjs';
export { createUiExplicitInputFromKeyboardV1 } from './input/create-ui-explicit-input-from-keyboard-v1.mjs';
export { validateAssetManifestV1, validateAssetManifestV1File } from './assets/validate-asset-manifest-v1.mjs';
export { buildAssetManifestValidationReportV1 } from './assets/build-asset-manifest-validation-report-v1.mjs';
export {
  buildAtlasMaterialManifestReportV1,
  ATLAS_MATERIAL_MANIFEST_VERSION,
  ATLAS_MATERIAL_MANIFEST_REPORT_VERSION
} from './assets/build-atlas-material-manifest-report-v1.mjs';
export { loadValidatedAssetManifestV1 } from './assets/load-validated-asset-manifest-v1.mjs';
export {
  validateKeyboardInputScriptV1,
  validateKeyboardInputScriptV1File
} from './input/validate-keyboard-input-script-v1.mjs';
export { loadValidatedKeyboardInputScriptV1 } from './input/load-validated-keyboard-input-script-v1.mjs';
export { createKeyboardInputIntentResolverFromScriptV1 } from './input/create-keyboard-input-intent-resolver-v1.mjs';
export { loadSceneFile } from './scene/load-scene.mjs';
export { summarizeScene } from './scene/summary.mjs';
export { validateSceneInvariants } from './scene/invariants.mjs';
export { buildWorldSnapshotMessage, validateNetMessageContract } from './network/world-snapshot.mjs';
export { runDeterministicReplay } from './replay/run-deterministic-replay.mjs';
export { buildReplayArtifact } from './replay/replay-artifact.mjs';
export { generateReplaySignature } from './replay/replay-signature.mjs';
export { runMinimalSystemLoop } from './loop/run-minimal-system-loop.mjs';
export { runMinimalSystemLoopWithTrace } from './loop/run-minimal-system-loop.mjs';
export { runLoopWithKeyboardInputScriptV1 } from './loop/run-loop-with-keyboard-input-script-v1.mjs';
export { createLoopExecutionPlan } from './loop/create-loop-execution-plan.mjs';
export { createLoopSchedule } from './loop/loop-scheduler.mjs';
export { createPhasedLoopSchedulePreview } from './loop/phased-scheduler-preview.mjs';
export { buildRenderSnapshotV1 } from './render/build-render-snapshot-v1.mjs';
export { renderSnapshotToSvgV1, RENDER_SVG_VERSION } from './render/render-snapshot-to-svg-v1.mjs';
export {
  buildVisualRegressionBaselineReportV1,
  VISUAL_REGRESSION_BASELINE_REPORT_VERSION
} from './render/build-visual-regression-baseline-report-v1.mjs';
export { renderSvgDemoHtmlV1, SVG_DEMO_HTML_VERSION } from './render/render-svg-demo-html-v1.mjs';
export { renderCanvas2DDemoHtmlV1, CANVAS_2D_DEMO_VERSION } from './render/render-canvas2d-demo-html-v1.mjs';
export {
  renderBrowserPlayableDemoHtmlV1,
  createBrowserPlayableDemoMetadataV1,
  BROWSER_PLAYABLE_DEMO_VERSION,
  DEFAULT_BROWSER_PLAYABLE_STEP_PX
} from './render/render-browser-playable-demo-html-v1.mjs';
export { resolveAtlasMaterialRenderInputsV1 } from './render/resolve-atlas-material-render-inputs-v1.mjs';
export { materializeBrowserDemoAssetSrcV1 } from './render/materialize-browser-demo-asset-src-v1.mjs';
export {
  buildHtmlGameExportV1,
  exportHtmlGameV1,
  SIMPLE_HTML_EXPORT_VERSION
} from './export/export-html-game-v1.mjs';
export {
  buildPortableHtmlGameExportV2,
  exportPortableHtmlGameV2,
  PORTABLE_HTML_EXPORT_VERSION
} from './export/portable-html-export-v2.mjs';
export { materializePortableExportAssetSrcV2 } from './render/materialize-portable-export-asset-src-v2.mjs';
export {
  V2_GAME_EXPORT_VERSION,
  loadV2GamePackV1,
  runV2GameFlowV1,
  buildPortableV2GameV1,
  exportPortableV2GameV1
} from './game/v2-game-export-v1.mjs';
export {
  createStateModelV1FromScene,
  createInitialStateFromScene,
  snapshotStateV1
} from './state/state-model-v1.mjs';
export {
  getStateProcessorRegistryV1,
  listStateProcessors,
  getStateProcessor,
  runStateProcessor,
  runStateProcessorsForTick
} from './state/state-processor-registry-v1.mjs';
export { simulateStateV1 } from './state/simulate-state-v1.mjs';
export { simulateStateV1WithMutationTrace } from './state/simulate-state-v1.mjs';
export {
  getComponentRegistryV1,
  listKnownComponents,
  getKnownComponent,
  isKnownComponent
} from './components/component-registry-v1.mjs';
export { buildCollisionBoundsReportV1 } from './collision/build-collision-bounds-report-v1.mjs';
export { buildCollisionOverlapReportV1 } from './collision/build-collision-overlap-report-v1.mjs';
export { buildMovementBlockingReportV1 } from './collision/build-movement-blocking-report-v1.mjs';
export { buildTileCollisionReportV1 } from './collision/build-tile-collision-report-v1.mjs';
export {
  buildPathfindingGridReportV1,
  PATHFINDING_GRID_REPORT_VERSION
} from './pathfinding/build-pathfinding-grid-report-v1.mjs';
export { buildAudioLiteReportV1 } from './audio/build-audio-lite-report-v1.mjs';
export {
  buildAudioEventBankReportV1,
  AUDIO_EVENT_BANK_MANIFEST_VERSION,
  AUDIO_EVENT_BANK_REPORT_VERSION
} from './audio/build-audio-event-bank-report-v1.mjs';
export {
  buildAudioBrowserPreviewMetadataV1,
  createAudioBrowserPreviewMetadataV1FromReport,
  AUDIO_BROWSER_PREVIEW_VERSION,
  AUDIO_BROWSER_PREVIEW_SUPPORTED_EVENT_IDS
} from './audio/build-audio-browser-preview-metadata-v1.mjs';
export { buildUiSystemReportV1 } from './ui/build-ui-system-report-v1.mjs';
export {
  buildUiNavigationFocusReportV1,
  UI_NAVIGATION_FOCUS_REPORT_VERSION
} from './ui/build-ui-navigation-focus-report-v1.mjs';
export {
  buildUiActionSemanticsReportV1,
  createUiActionSemanticsReportV1FromScene,
  UI_ACTION_SEMANTICS_COMPONENT_KIND,
  UI_ACTION_SEMANTICS_REPORT_VERSION
} from './ui/build-ui-action-semantics-report-v1.mjs';
export {
  buildUiInputStepReportV1,
  UI_INPUT_STEP_REPORT_VERSION,
  UI_INPUT_STEP_SCOPE_POLICY
} from './ui/build-ui-input-step-report-v1.mjs';
export {
  buildUiExplicitInputStepReportV1,
  UI_EXPLICIT_INPUT_STEP_REPORT_VERSION,
  UI_EXPLICIT_INPUT_STEP_SCOPE_POLICY
} from './ui/build-ui-explicit-input-step-report-v1.mjs';
export {
  buildUiLocalScreenStateReportV1,
  createUiLocalScreenStateReportV1FromReports,
  UI_LOCAL_SCREEN_STATE_REPORT_VERSION,
  UI_LOCAL_SCREEN_FOCUS_RESOLUTION_POLICY
} from './ui/build-ui-local-screen-state-report-v1.mjs';
export { getSystemRegistryV1, getKnownSystemDefinition } from './systems/system-registry.mjs';
export {
  getSystemPhaseRegistryV1,
  getSystemPhase,
  getKnownSystemPhase,
  listSystemPhases,
  assertSystemHasPhase,
  assertPhaseRegistryIntegrity
} from './systems/system-phase-registry.mjs';

export { buildSpriteAnimationReportV1 } from './render/build-sprite-animation-report-v1.mjs';
