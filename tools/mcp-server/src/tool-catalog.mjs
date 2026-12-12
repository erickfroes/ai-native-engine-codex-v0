export const toolCatalog = [
  {
    name: 'run_v2_game',
    title: 'Run V2 Game',
    description: 'Run the V2 small game pack through menu, movement and scene transition; optionally save and reload a canonical StateSnapshot v1.',
    inputSchema: {
      type: 'object',
      required: ['path', 'actions'],
      properties: {
        path: { type: 'string', minLength: 1, description: 'Repository-relative or absolute V2 game pack path.' },
        actions: {
          type: 'array',
          items: {
            oneOf: [
              { type: 'object', required: ['type'], properties: { type: { const: 'start' } }, additionalProperties: false },
              {
                type: 'object', required: ['type', 'dx', 'dy'],
                properties: { type: { const: 'move' }, dx: { type: 'integer' }, dy: { type: 'integer' } },
                additionalProperties: false
              }
            ]
          },
          description: 'Ordered start and cardinal move actions.'
        },
        saveOutDir: { type: 'string', minLength: 1, description: 'Optional repository-contained save output directory.' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'export_v2_game',
    title: 'Export V2 Game',
    description: 'Write a standalone HTML file containing the two-scene V2 game and embedded sprite asset.',
    inputSchema: {
      type: 'object',
      required: ['path', 'outputPath'],
      properties: {
        path: { type: 'string', minLength: 1, description: 'Repository-relative or absolute V2 game pack path.' },
        outputPath: { type: 'string', minLength: 1, description: 'Repository-contained HTML output path.' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'validate_scene',
    title: 'Validate Scene',
    description: 'Validate a scene JSON file with the minimal SceneValidationReport v1 preflight for file/JSON readability and known systems.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'validate_scene_strict',
    title: 'Validate Scene Strict',
    description: 'Validate scene schema, systems, invariants and prefab references with SceneStrictValidationReport v1.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'validate_asset_manifest',
    title: 'Validate Asset Manifest',
    description: 'Validate an Asset Manifest v1 JSON file against the runtime contract.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_atlas_material_manifest',
    title: 'Inspect Atlas Material Manifest',
    description: 'Build an AtlasMaterialManifestReport v1 from an opt-in atlas/material manifest and its referenced Asset Manifest v1 file.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root for an Atlas/Material Manifest v1 JSON file.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'validate_input_intent',
    title: 'Validate Input Intent',
    description: 'Validate an Input Intent v1 JSON file against the runtime contract.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'validate_ui_explicit_input',
    title: 'Validate UI Explicit Input',
    description: 'Validate a UI Explicit Input v1 JSON file against the runtime contract.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'validate_prefab',
    title: 'Validate Prefab',
    description: 'Validate a declarative prefab JSON file against the prefab schema and prefab invariants.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'keyboard_to_input_intent',
    title: 'Keyboard To Input Intent',
    description: 'Translate declared keyboard keys into a deterministic Input Intent v1 payload.',
    inputSchema: {
      type: 'object',
      required: ['tick', 'entityId', 'keys'],
      properties: {
        tick: {
          type: 'integer',
          description: 'Target tick for the generated intent.'
        },
        entityId: {
          type: 'string',
          description: 'Entity identifier that will receive the generated intent.'
        },
        keys: {
          type: 'array',
          items: {
            type: 'string'
          },
          description: 'Ordered list of declared keyboard keys such as ArrowRight or KeyW.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'keyboard_to_ui_explicit_input',
    title: 'Keyboard To UI Explicit Input',
    description: 'Translate declared keyboard keys into a deterministic UI Explicit Input v1 payload.',
    inputSchema: {
      type: 'object',
      required: ['tick', 'keys'],
      properties: {
        tick: {
          type: 'integer',
          description: 'Target tick for the generated UI input.'
        },
        keys: {
          type: 'array',
          items: {
            type: 'string'
          },
          description: 'Ordered list of declared keyboard keys such as ArrowRight, ArrowLeft, Enter or Space.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'validate_save',
    title: 'Validate Save',
    description: 'Validate a savegame envelope JSON file against repository save schema.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'save_state_snapshot',
    title: 'Save State Snapshot',
    description: 'Simulate state ticks for a scene and write a minimal savegame v1 envelope plus snapshot payload.',
    inputSchema: {
      type: 'object',
      required: ['path', 'ticks', 'outDir'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        },
        ticks: {
          type: 'integer',
          description: 'Number of state simulation ticks to execute before saving the final snapshot.'
        },
        seed: {
          type: 'integer',
          description: 'Optional deterministic seed override.'
        },
        outDir: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root where save files will be written.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'load_save',
    title: 'Load Save',
    description: 'Load a minimal savegame v1 envelope, verify checksum, and return the referenced State Snapshot v1 payload.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'emit_world_snapshot',
    title: 'Emit World Snapshot',
    description: 'Load a scene and emit a deterministic world.snapshot message from replicated components.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_scene_transition',
    title: 'Inspect Scene Transition',
    description: 'Build a SceneTransitionReport v1 for an explicit switch from one valid scene path to another.',
    inputSchema: {
      type: 'object',
      required: ['fromPath', 'toPath'],
      properties: {
        fromPath: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root for the current scene.'
        },
        toPath: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root for the target scene.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_scene_composition',
    title: 'Inspect Scene Composition',
    description: 'Build a SceneCompositionManifestReport v1 from an external opt-in manifest and its referenced scene files.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root for a Scene Composition Manifest v1 JSON file.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'render_snapshot',
    title: 'Render Snapshot',
    description: 'Build a deterministic headless RenderSnapshot v1 JSON payload from a scene.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        },
        tick: {
          type: 'integer',
          description: 'Optional render tick. Defaults to 0.'
        },
        width: {
          type: 'integer',
          description: 'Optional viewport width. Defaults to 320.'
        },
        height: {
          type: 'integer',
          description: 'Optional viewport height. Defaults to 180.'
        },
        assetManifestPath: {
          type: 'string',
          description: 'Optional repository-relative or absolute path to an Asset Manifest v1 JSON file.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'render_svg',
    title: 'Render SVG',
    description: 'Build deterministic SVG v1 text from a scene via RenderSnapshot v1.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        },
        tick: {
          type: 'integer',
          description: 'Optional render tick. Defaults to 0.'
        },
        width: {
          type: 'integer',
          description: 'Optional viewport width. Defaults to 320.'
        },
        height: {
          type: 'integer',
          description: 'Optional viewport height. Defaults to 180.'
        },
        assetManifestPath: {
          type: 'string',
          description: 'Optional repository-relative or absolute path to an Asset Manifest v1 JSON file.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_visual_regression_baseline',
    title: 'Inspect Visual Regression Baseline',
    description: 'Build a deterministic VisualRegressionBaselineReport v1 from RenderSnapshot v1 and Render SVG v1 hashes.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        },
        tick: {
          type: 'integer',
          description: 'Optional render tick. Defaults to 0.'
        },
        width: {
          type: 'integer',
          description: 'Optional viewport width. Defaults to scene camera viewport or 320.'
        },
        height: {
          type: 'integer',
          description: 'Optional viewport height. Defaults to scene camera viewport or 180.'
        },
        assetManifestPath: {
          type: 'string',
          description: 'Optional repository-relative or absolute path to an Asset Manifest v1 JSON file.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'render_canvas_demo',
    title: 'Render Canvas Demo',
    description: 'Build deterministic self-contained Canvas2D Demo v1 HTML from a scene via RenderSnapshot v1.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        },
        tick: {
          type: 'integer',
          description: 'Optional render tick. Defaults to 0.'
        },
        width: {
          type: 'integer',
          description: 'Optional viewport width. Defaults to 320.'
        },
        height: {
          type: 'integer',
          description: 'Optional viewport height. Defaults to 180.'
        },
        assetManifestPath: {
          type: 'string',
          description: 'Optional repository-relative or absolute path to an Asset Manifest v1 JSON file for asset-backed Canvas2D sprite loading.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'render_browser_demo',
    title: 'Render Browser Demo',
    description: 'Build deterministic self-contained Browser Playable Demo v1 HTML from a scene via RenderSnapshot v1.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        },
        tick: {
          type: 'integer',
          description: 'Optional render tick. Defaults to 0.'
        },
        width: {
          type: 'integer',
          description: 'Optional viewport width. Defaults to 320.'
        },
        height: {
          type: 'integer',
          description: 'Optional viewport height. Defaults to 180.'
        },
        assetManifestPath: {
          type: 'string',
          description: 'Optional repository-relative or absolute path to an Asset Manifest v1 JSON file.'
        },
        atlasMaterialManifestPath: {
          type: 'string',
          description: 'Optional repository-relative or absolute path to an Atlas/Material Manifest v1 JSON file for atlas-backed sprite crop metadata.'
        },
        movementBlocking: {
          type: 'boolean',
          description: 'When true, embed local Browser Demo movement blocking data from collision.bounds and solid tile.layer tiles.'
        },
        gameplayHud: {
          type: 'boolean',
          description: 'When true, embed Browser Gameplay HUD Lite v1 local diagnostic state in the generated HTML.'
        },
        playableSaveLoad: {
          type: 'boolean',
          description: 'When true, embed Playable Save/Load Lite v1 local export/import controls in the generated HTML.'
        },
        audioLite: {
          type: 'boolean',
          description: 'When true, embed Audio Lite v1 diagnostic metadata and user-gesture controls in the generated HTML.'
        },
        spriteAnimation: {
          type: 'boolean',
          description: 'When true, embed Sprite Animation v1 metadata and animate asset-backed sprite drawCalls locally in the generated HTML.'
        },
        uiSystem: {
          type: 'boolean',
          description: 'When true, embed UI System v1 declarative screens as a passive screen-space overlay in the generated HTML.'
        },
        uiInputPreview: {
          type: 'boolean',
          description: 'When true, enable Browser UI Input Preview v1 local keyboard focus/activation on the Browser Demo canvas. Requires uiSystem.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'export_html_game',
    title: 'Export HTML Game',
    description: 'Write a deterministic Simple HTML Export v1 file by reusing Browser Playable Demo v1 HTML.',
    inputSchema: {
      type: 'object',
      required: ['scenePath', 'outputPath'],
      properties: {
        scenePath: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root for the scene to export.'
        },
        outputPath: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root where the HTML file will be written.'
        },
        assetManifestPath: {
          type: 'string',
          description: 'Optional repository-relative or absolute path to an Asset Manifest v1 JSON file for asset-backed Browser Demo sprite loading.'
        },
        movementBlocking: {
          type: 'boolean',
          description: 'When true, embed local Browser Demo movement blocking data.'
        },
        gameplayHud: {
          type: 'boolean',
          description: 'When true, embed Browser Gameplay HUD Lite v1 local diagnostic state.'
        },
        playableSaveLoad: {
          type: 'boolean',
          description: 'When true, embed Playable Save/Load Lite v1 local export/import controls.'
        },
        audioLite: {
          type: 'boolean',
          description: 'When true, embed Audio Lite v1 diagnostic metadata and user-gesture controls.'
        },
        uiSystem: {
          type: 'boolean',
          description: 'When true, embed UI System v1 declarative screens as a passive screen-space overlay.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'export_portable_html_game',
    title: 'Export Portable HTML Game',
    description: 'Write a deterministic Portable HTML Export v2 file with inline sprite assets for portable local playback.',
    inputSchema: {
      type: 'object',
      required: ['scenePath', 'outputPath'],
      properties: {
        scenePath: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root for the scene to export.'
        },
        outputPath: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root where the HTML file will be written.'
        },
        assetManifestPath: {
          type: 'string',
          description: 'Optional repository-relative or absolute path to an Asset Manifest v1 JSON file whose image assets will be embedded as data URLs.'
        },
        atlasMaterialManifestPath: {
          type: 'string',
          description: 'Optional repository-relative or absolute path to an Atlas/Material Manifest v1 JSON file whose referenced atlas image assets will be embedded as data URLs.'
        },
        movementBlocking: {
          type: 'boolean',
          description: 'When true, embed local Browser Demo movement blocking data.'
        },
        gameplayHud: {
          type: 'boolean',
          description: 'When true, embed Browser Gameplay HUD Lite v1 local diagnostic state.'
        },
        playableSaveLoad: {
          type: 'boolean',
          description: 'When true, embed Playable Save/Load Lite v1 local export/import controls.'
        },
        audioLite: {
          type: 'boolean',
          description: 'When true, embed Audio Lite v1 diagnostic metadata and user-gesture controls.'
        },
        spriteAnimation: {
          type: 'boolean',
          description: 'When true, embed Sprite Animation v1 metadata and animate embedded sprite-sheet assets locally in the exported HTML.'
        },
        uiSystem: {
          type: 'boolean',
          description: 'When true, embed UI System v1 declarative screens as a passive screen-space overlay.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'run_replay',
    title: 'Run Replay',
    description: 'Run deterministic replay for a scene and return the final snapshot.',
    inputSchema: {
      type: 'object',
      required: ['path', 'ticks'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        },
        ticks: {
          type: 'integer',
          description: 'Number of ticks to execute in deterministic replay.'
        },
        seed: {
          type: 'integer',
          description: 'Optional deterministic seed override.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'run_loop',
    title: 'Run Loop',
    description: 'Run headless minimal loop for a scene and return deterministic loop report.',
    inputSchema: {
      type: 'object',
      required: ['path', 'ticks'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        },
        ticks: {
          type: 'integer',
          description: 'Number of ticks to execute in the minimal loop.'
        },
        seed: {
          type: 'integer',
          description: 'Optional deterministic seed override.'
        },
        movementBlocking: {
          type: 'boolean',
          description: 'When true, apply movement blocking from solid collision.bounds and tile.layer tiles to input intent driven movement in the loop.'
        },
        inputIntentPath: {
          type: 'string',
          description: 'Optional repository-relative or absolute path to an Input Intent v1 JSON file.'
        },
        keyboardScriptPath: {
          type: 'string',
          description: 'Optional repository-relative or absolute path to a KeyboardInputScript v1 JSON file.'
        },
        trace: {
          type: 'boolean',
          description: 'Optional diagnostics flag. When true, returns LoopTrace envelope.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'plan_loop',
    title: 'Plan Loop',
    description: 'Plan headless loop execution without running handlers and return ExecutionPlan v1.',
    inputSchema: {
      type: 'object',
      required: ['path', 'ticks'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        },
        ticks: {
          type: 'integer',
          description: 'Number of ticks to plan.'
        },
        seed: {
          type: 'integer',
          description: 'Optional deterministic seed override.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'run_replay_artifact',
    title: 'Run Replay Artifact',
    description: 'Run deterministic replay for a scene and return the compact replay artifact.',
    inputSchema: {
      type: 'object',
      required: ['path', 'ticks'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        },
        ticks: {
          type: 'integer',
          description: 'Number of ticks to execute in deterministic replay.'
        },
        seed: {
          type: 'integer',
          description: 'Optional deterministic seed override.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_state',
    title: 'Inspect State',
    description: 'Build State Snapshot v1 from Scene Document v1 without running loop handlers.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        },
        seed: {
          type: 'integer',
          description: 'Optional deterministic seed override.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_collision_bounds',
    title: 'Inspect Collision Bounds',
    description: 'Build CollisionBoundsReport v1 from declarative collision.bounds components without physics.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_collision_overlaps',
    title: 'Inspect Collision Overlaps',
    description: 'Build CollisionOverlapReport v1 from collision.bounds AABBs without physics or movement resolution.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_tile_collision',
    title: 'Inspect Tile Collision',
    description: 'Build TileCollisionReport v1 from tile.layer solid palette entries without physics or movement resolution.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_pathfinding_grid',
    title: 'Inspect Pathfinding Grid',
    description: 'Build PathfindingGridReport v1 from tile.layer grids and solid collision blockers without route solving.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },

  {
    name: 'inspect_ui_system',
    title: 'Inspect UI System',
    description: 'Build UiSystemReport v1 from declarative ui.screen components and their widget trees.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_ui_navigation_focus',
    title: 'Inspect UI Navigation Focus',
    description: 'Build UiNavigationFocusReport v1 from UiSystemReport v1 without mutating ui.screen or runtime state.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_ui_action_semantics',
    title: 'Inspect UI Action Semantics',
    description: 'Build UiActionSemanticsReport v1 from authored ui.action.semantics components without mutating ui.screen or Browser Demo state.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_ui_local_screen_state',
    title: 'Inspect UI Local Screen State',
    description:
      'Build UiLocalScreenStateReport v1 from UiSystemReport v1, UiNavigationFocusReport v1 and UiActionSemanticsReport v1 without mutating Browser Demo state.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_ui_input_step',
    title: 'Inspect UI Input Step',
    description:
      'Build UiInputStepReport v1 from UiSystemReport v1, UiNavigationFocusReport v1, UiActionSemanticsReport v1 and an InputIntent v1.',
    inputSchema: {
      type: 'object',
      required: ['path', 'inputIntentPath'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root for a scene.'
        },
        inputIntentPath: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root for an Input Intent v1 JSON file.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_ui_explicit_input_step',
    title: 'Inspect UI Explicit Input Step',
    description:
      'Build UiExplicitInputStepReport v1 from UiSystemReport v1, UiNavigationFocusReport v1, UiActionSemanticsReport v1 and a UI Explicit Input v1.',
    inputSchema: {
      type: 'object',
      required: ['path', 'uiExplicitInputPath'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root for a scene.'
        },
        uiExplicitInputPath: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root for a UI Explicit Input v1 JSON file.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_sprite_animation',
    title: 'Inspect Sprite Animation',
    description: 'Build SpriteAnimationReport v1 from visual.sprite.animation components.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_prefab_usage',
    title: 'Inspect Prefab Usage',
    description: 'Build PrefabUsageReport v1 from scene entities that reference declarative prefab files.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_prefab_usage_v2',
    title: 'Inspect Prefab Usage V2',
    description: 'Build PrefabUsageReport v2 with scene/prefab/component path traceability and explicit override mapping.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_audio_lite',
    title: 'Inspect Audio Lite',
    description: 'Build AudioLiteReport v1 from declarative audio.clip components without playback side effects.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_audio_event_bank',
    title: 'Inspect Audio Event Bank',
    description: 'Build AudioEventBankReport v1 from an external bank/event manifest anchored to scene audio.clip declarations.',
    inputSchema: {
      type: 'object',
      required: ['path'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root for an Audio Event Bank Manifest v1 JSON file.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_movement_blocking',
    title: 'Inspect Movement Blocking',
    description: 'Build MovementBlockingReport v1 from solid collision.bounds, solid tile.layer tiles, and an Input Intent v1 without mutating the run loop.',
    inputSchema: {
      type: 'object',
      required: ['path', 'inputIntentPath'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        },
        inputIntentPath: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root for an Input Intent v1 JSON file.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'simulate_state',
    title: 'Simulate State',
    description: 'Run opt-in State Simulation v1 processors over a scene-derived state model.',
    inputSchema: {
      type: 'object',
      required: ['path', 'ticks'],
      properties: {
        path: {
          type: 'string',
          description: 'Absolute path or path relative to the repository root.'
        },
        ticks: {
          type: 'integer',
          description: 'Number of state simulation ticks to execute.'
        },
        seed: {
          type: 'integer',
          description: 'Optional deterministic seed override.'
        },
        processors: {
          type: 'array',
          items: {
            type: 'string'
          },
          description: 'Optional ordered list of state processor names.'
        },
        trace: {
          type: 'boolean',
          description: 'When true, returns report plus mutationTrace envelope.'
        }
      },
      additionalProperties: false
    }
  }
];
