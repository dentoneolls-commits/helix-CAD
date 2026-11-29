import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { FunctionDeclaration } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const FAST_MODEL_ID = 'gemini-3.1-flash-lite';
const DEEP_MODEL_ID = 'gemini-4-hydrogen';

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getAiClient(apiKey: string): GoogleGenAI {
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedAiClient;
}

const cadFunctionDeclarations: FunctionDeclaration[] = [
  {
    name: 'batch_create_scene',
    description:
      'FASTEST WAY TO BUILD MULTI-PART SCENES: Creates multiple 3D solids, architectural/nature prefabs, and/or 2D shapes in ONE single call. Use this whenever placing 2+ items (e.g. a house with roof, walls, windows, patio, pool, trees, grass, fences, solar panels). All prefabs are grounded at y=0.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        clearExisting: {
          type: Type.BOOLEAN,
          description: 'If true, clears existing scene objects before adding these items.',
        },
        renderMode: {
          type: Type.STRING,
          description: 'Optional render mode to switch to: pbr, shaded, wireframe, xray',
        },
        cameraPreset: {
          type: Type.STRING,
          description: 'Optional camera preset after build: iso, top, front, right, back, left, fit',
        },
        items: {
          type: Type.ARRAY,
          description: 'Array of CAD items to create in one batch.',
          items: {
            type: Type.OBJECT,
            properties: {
              category: {
                type: Type.STRING,
                description: 'One of: prefab, bim, primitive, 2d',
              },
              kind: {
                type: Type.STRING,
                description:
                  'For bim/staging/site/5d: bim_wall, bim_door, bim_window, bim_slab, bim_roof, bim_stair, bim_railing, bim_curtain_wall, mep_pipe, mep_duct, mep_conduit, struct_footing, struct_column, struct_beam, struct_ibeam, struct_truss, struct_gusset, site_terrain, site_boundary, site_drainage, site_septic, furn_sofa, furn_bed, furn_kitchen, furn_bath, furn_dining, furn_car, spatial_5d. For prefab: brick_wall, brick_pillar, foundation_slab, gable_roof, hip_roof, flat_roof, tiled_patio, paver_path, entry_door, garage_door, window_unit, bay_window, exterior_stairs, balcony, pergola, chimney, solar_panel, hvac_unit, water_tank, fence_panel, driveway_gate, wall_lamp, bollard_light, swimming_pool, garden_bench, gutter_pipe, tree_oak, tree_pine, tree_palm, hedge_bush, flower_bed, grass_lawn, rock_cluster, garden_pond. For primitive: box, cylinder, sphere, cone, torus. For 2d: line, rectangle, circle, polygon, polyline, spline, dimension_linear, text.',
              },
              shape: {
                type: Type.STRING,
                description: 'For spatial_5d: penteract or simplex5',
              },
              name: { type: Type.STRING },
              x: { type: Type.NUMBER, description: 'World X (m)' },
              y: { type: Type.NUMBER, description: 'World Y (m), omit for ground y=0' },
              z: { type: Type.NUMBER, description: 'World Z (m)' },
              rx: { type: Type.NUMBER, description: 'Rotation X deg' },
              ry: { type: Type.NUMBER, description: 'Rotation Y deg' },
              rz: { type: Type.NUMBER, description: 'Rotation Z deg' },
              sx: { type: Type.NUMBER, description: 'Scale X (default 1)' },
              sy: { type: Type.NUMBER, description: 'Scale Y (default 1)' },
              sz: { type: Type.NUMBER, description: 'Scale Z (default 1)' },
              width: { type: Type.NUMBER },
              height: { type: Type.NUMBER },
              depth: { type: Type.NUMBER },
              span: { type: Type.NUMBER },
              thickness: { type: Type.NUMBER },
              pitchDeg: { type: Type.NUMBER },
              risers: { type: Type.NUMBER },
              panels: { type: Type.NUMBER },
              radius: { type: Type.NUMBER },
              tube: { type: Type.NUMBER },
              materialPreset: { type: Type.STRING },
              color: { type: Type.STRING },
              fillet: { type: Type.NUMBER },
              chamfer: { type: Type.NUMBER },
              points: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: { x: { type: Type.NUMBER }, z: { type: Type.NUMBER } },
                  required: ['x', 'z'],
                },
              },
              textContent: { type: Type.STRING },
            },
            required: ['category', 'kind'],
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'get_scene_state',
    description:
      'Reads live CAD objects with calculated surface area, volume, and bounding box metrics. Only call when user asks for measurements/area/volume.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeMetrics: {
          type: Type.BOOLEAN,
          description: 'Include surface area, volume, and bounding box for every object.',
        },
      },
    },
  },
  {
    name: 'create_3d_primitive',
    description:
      'Creates a single 3D solid primitive (box, cylinder, sphere, cone, torus). Y-up, ground y=0.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        kind: { type: Type.STRING, description: 'box, cylinder, sphere, cone, or torus' },
        name: { type: Type.STRING },
        width: { type: Type.NUMBER },
        height: { type: Type.NUMBER },
        depth: { type: Type.NUMBER },
        radius: { type: Type.NUMBER },
        radiusTop: { type: Type.NUMBER },
        radiusBottom: { type: Type.NUMBER },
        tube: { type: Type.NUMBER },
        position: {
          type: Type.OBJECT,
          properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, z: { type: Type.NUMBER } },
        },
        rotationDeg: {
          type: Type.OBJECT,
          properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, z: { type: Type.NUMBER } },
        },
        materialPreset: { type: Type.STRING },
        color: { type: Type.STRING },
        fillet: { type: Type.NUMBER },
        chamfer: { type: Type.NUMBER },
        layerId: { type: Type.STRING },
      },
      required: ['kind'],
    },
  },
  {
    name: 'place_building_or_nature',
    description:
      'Places one architectural, building-equipment, or nature prefab grounded at y=0.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        prefabKind: {
          type: Type.STRING,
          description:
            'brick_wall, brick_pillar, foundation_slab, gable_roof, hip_roof, flat_roof, tiled_patio, paver_path, entry_door, garage_door, window_unit, bay_window, exterior_stairs, balcony, pergola, chimney, solar_panel, hvac_unit, water_tank, fence_panel, driveway_gate, wall_lamp, bollard_light, swimming_pool, garden_bench, gutter_pipe, tree_oak, tree_pine, tree_palm, hedge_bush, flower_bed, grass_lawn, rock_cluster, garden_pond',
        },
        name: { type: Type.STRING },
        position: {
          type: Type.OBJECT,
          properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, z: { type: Type.NUMBER } },
        },
        rotationDeg: {
          type: Type.OBJECT,
          properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, z: { type: Type.NUMBER } },
        },
        scale: {
          type: Type.OBJECT,
          properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, z: { type: Type.NUMBER } },
        },
        layerId: { type: Type.STRING },
      },
      required: ['prefabKind'],
    },
  },
  {
    name: 'create_2d_shape',
    description: 'Creates a 2D drafting shape on XZ ground plane (y=0).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        kind: {
          type: Type.STRING,
          description:
            'line, polyline, rectangle, circle, arc, polygon, spline, dimension_linear, dimension_radial, text',
        },
        name: { type: Type.STRING },
        points: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: { x: { type: Type.NUMBER }, z: { type: Type.NUMBER } },
            required: ['x', 'z'],
          },
        },
        radius: { type: Type.NUMBER },
        sides: { type: Type.NUMBER },
        startAngle: { type: Type.NUMBER },
        endAngle: { type: Type.NUMBER },
        closed: { type: Type.BOOLEAN },
        hatched: { type: Type.BOOLEAN },
        dimOffset: { type: Type.NUMBER },
        textContent: { type: Type.STRING },
        color: { type: Type.STRING },
        layerId: { type: Type.STRING },
      },
      required: ['kind'],
    },
  },
  {
    name: 'extrude_2d_shape',
    description: 'Extrudes a closed 2D shape into a 3D solid.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        objectIdOrName: { type: Type.STRING },
        depth: { type: Type.NUMBER },
        fillet: { type: Type.NUMBER },
        chamfer: { type: Type.NUMBER },
        materialPreset: { type: Type.STRING },
      },
      required: ['objectIdOrName'],
    },
  },
  {
    name: 'boolean_operation',
    description: 'CSG Boolean union or subtract between two 3D solids.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        operation: { type: Type.STRING, description: 'union or subtract' },
        targetIdOrName: { type: Type.STRING },
        toolIdOrName: { type: Type.STRING },
      },
      required: ['operation', 'targetIdOrName', 'toolIdOrName'],
    },
  },
  {
    name: 'update_object',
    description: 'Updates properties of an existing 2D or 3D object.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        objectIdOrName: { type: Type.STRING },
        name: { type: Type.STRING },
        position: {
          type: Type.OBJECT,
          properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, z: { type: Type.NUMBER } },
        },
        rotationDeg: {
          type: Type.OBJECT,
          properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, z: { type: Type.NUMBER } },
        },
        scale: {
          type: Type.OBJECT,
          properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, z: { type: Type.NUMBER } },
        },
        width: { type: Type.NUMBER },
        height: { type: Type.NUMBER },
        depth: { type: Type.NUMBER },
        radius: { type: Type.NUMBER },
        radiusTop: { type: Type.NUMBER },
        radiusBottom: { type: Type.NUMBER },
        tube: { type: Type.NUMBER },
        extrudeDepth: { type: Type.NUMBER },
        fillet: { type: Type.NUMBER },
        chamfer: { type: Type.NUMBER },
        hatched: { type: Type.BOOLEAN },
        textContent: { type: Type.STRING },
        materialPreset: { type: Type.STRING },
        color: { type: Type.STRING },
        visible: { type: Type.BOOLEAN },
        locked: { type: Type.BOOLEAN },
        layerId: { type: Type.STRING },
      },
      required: ['objectIdOrName'],
    },
  },
  {
    name: 'delete_objects',
    description: 'Deletes objects by ID/name, "selected", or "all".',
    parameters: {
      type: Type.OBJECT,
      properties: {
        targets: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['targets'],
    },
  },
  {
    name: 'duplicate_object',
    description: 'Duplicates a CAD object with optional offset.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        objectIdOrName: { type: Type.STRING },
        offset: {
          type: Type.OBJECT,
          properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, z: { type: Type.NUMBER } },
        },
        newName: { type: Type.STRING },
      },
      required: ['objectIdOrName'],
    },
  },
  {
    name: 'select_objects',
    description: 'Selects objects by ID or name.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        targets: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['targets'],
    },
  },
  {
    name: 'manage_layer',
    description: 'Creates, activates, or updates a CAD layer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, description: 'create, activate, or update' },
        layerIdOrName: { type: Type.STRING },
        name: { type: Type.STRING },
        visible: { type: Type.BOOLEAN },
        locked: { type: Type.BOOLEAN },
        color: { type: Type.STRING },
        lineWeight: { type: Type.NUMBER },
        materialPreset: { type: Type.STRING },
      },
      required: ['action'],
    },
  },
  {
    name: 'set_viewport_settings',
    description: 'Controls viewMode, renderMode, cameraNavMode (orbit/walk/turntable360/panorama360), lightingEnv (studio/outdoor/showroom), renderQuality (draft/standard/ultra), transformMode, cameraPreset, and snaps.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        viewMode: { type: Type.STRING },
        renderMode: { type: Type.STRING },
        cameraNavMode: { type: Type.STRING },
        lightingEnv: { type: Type.STRING },
        renderQuality: { type: Type.STRING },
        transformMode: { type: Type.STRING },
        cameraPreset: { type: Type.STRING },
        gridSnap: { type: Type.BOOLEAN },
        gridStep: { type: Type.NUMBER },
        objectSnap: { type: Type.BOOLEAN },
        ortho: { type: Type.BOOLEAN },
        polar: { type: Type.BOOLEAN },
        showGrid: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: 'run_cad_command',
    description: 'Runs any AutoCAD terminal command.',
    parameters: {
      type: Type.OBJECT,
      properties: { command: { type: Type.STRING } },
      required: ['command'],
    },
  },
  {
    name: 'load_architectural_template',
    description:
      'Loads a complete photorealistic architectural building template (walls, slab, roof, windows, furniture, site drainage/trees).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        templateId: {
          type: Type.STRING,
          description:
            'bungalow_3bed, maisonette_4bed, villa_flat_roof, apartment_4story, or warehouse_steel',
        },
        replaceScene: {
          type: Type.BOOLEAN,
          description: 'True to replace scene, false to append.',
        },
      },
      required: ['templateId'],
    },
  },
  {
    name: 'export_asset',
    description:
      'Exports scene as stl, obj, svg, step, png, json, dxf, ifc, glb, cnc, total_station, pdf, or quote (5D Client Quote PDF).',
    parameters: {
      type: Type.OBJECT,
      properties: { format: { type: Type.STRING } },
      required: ['format'],
    },
  },
  {
    name: 'reset_workspace',
    description: 'Resets workspace to "blank" or "starter".',
    parameters: {
      type: Type.OBJECT,
      properties: { mode: { type: Type.STRING } },
      required: ['mode'],
    },
  },
];

function buildAiRequestParams(
  contents: unknown[],
  sceneContext: unknown,
  viewportSnapshot: unknown,
  speedMode: unknown
) {
  const isDeep = speedMode === 'deep';
  const model = isDeep ? DEEP_MODEL_ID : FAST_MODEL_ID;
  const thinkingLevel = isDeep ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL;

  const systemInstruction = `You are HelixCAD AI, an ultra-fast CAD & architectural copilot with full live workspace control.
Rules for maximum speed and realism:
- Right-handed Y-up meters (ground y=0). Prefabs/extrusions sit at y=0; primitives center at y=height/2.
- The current live scene is ALREADY provided below—NEVER call get_scene_state unless asked for exact computed area/volume metrics.
- Whenever building multi-part structures, houses, yards, or assemblies, ALWAYS use batch_create_scene in ONE single call with realistic proportions, non-overlapping coordinates, and renderMode:"pbr" + cameraPreset:"fit".
- Materials: steel, aluminum, titanium, chrome, copper, glass, wood, concrete, car_paint, carbon_fiber, polymer, brick, stone, rooftile, slate, stucco, siding, paver, asphalt, grass, water.
- Respond concisely in 1–2 plain sentences after tools complete.

Scene:${JSON.stringify(sceneContext ?? {})}`;

  const preparedContents = contents.map((turn: unknown, idx: number) => {
    const t = turn as { role?: string; parts?: unknown[] };
    if (
      idx === contents.length - 1 &&
      t?.role === 'user' &&
      typeof viewportSnapshot === 'string' &&
      (viewportSnapshot.startsWith('data:image/jpeg;base64,') ||
        viewportSnapshot.startsWith('data:image/png;base64,'))
    ) {
      const isJpeg = viewportSnapshot.startsWith('data:image/jpeg;base64,');
      const base64Data = viewportSnapshot.replace(
        /^data:image\/(jpeg|png);base64,/,
        ''
      );
      return {
        ...t,
        parts: [
          ...(Array.isArray(t.parts) ? t.parts : []),
          {
            inlineData: {
              mimeType: isJpeg ? 'image/jpeg' : 'image/png',
              data: base64Data,
            },
          },
        ],
      };
    }
    return turn;
  });

  return {
    model,
    contents: preparedContents,
    config: {
      systemInstruction,
      tools: [{ functionDeclarations: cadFunctionDeclarations }],
      thinkingConfig: { thinkingLevel },
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.post('/api/ai/cad-assistant/stream', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const { contents, sceneContext, viewportSnapshot, speedMode } = req.body ?? {};
    if (!Array.isArray(contents) || contents.length === 0) {
      res.status(400).json({ error: 'Request must include a non-empty contents array.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const ai = getAiClient(apiKey);
      const params = buildAiRequestParams(
        contents,
        sceneContext,
        viewportSnapshot,
        speedMode
      );

      const stream = await ai.models.generateContentStream(
        params as Parameters<typeof ai.models.generateContentStream>[0]
      );

      let fullText = '';
      const collectedCalls: unknown[] = [];
      const collectedParts: unknown[] = [];

      for await (const chunk of stream) {
        const chunkText = chunk.text ?? '';
        if (chunkText) {
          fullText += chunkText;
          sendEvent({ type: 'delta', text: chunkText });
        }
        if (Array.isArray(chunk.functionCalls) && chunk.functionCalls.length > 0) {
          for (const fc of chunk.functionCalls) {
            collectedCalls.push(fc);
          }
        }
        const candParts = chunk.candidates?.[0]?.content?.parts;
        if (Array.isArray(candParts)) {
          for (const part of candParts) {
            collectedParts.push(part);
          }
        }
      }

      const modelContent =
        collectedParts.length > 0 ? { role: 'model', parts: collectedParts } : null;

      sendEvent({
        type: 'done',
        text: fullText,
        functionCalls: collectedCalls,
        modelContent,
      });
      res.end();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini stream failed.';
      console.error('[HelixCAD AI Stream Error]', err);
      sendEvent({ type: 'error', error: msg });
      res.end();
    }
  });

  app.post('/api/ai/cad-assistant', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const { contents, sceneContext, viewportSnapshot, speedMode } = req.body ?? {};
    if (!Array.isArray(contents) || contents.length === 0) {
      res.status(400).json({ error: 'Request must include a non-empty contents array.' });
      return;
    }

    try {
      const ai = getAiClient(apiKey);
      const params = buildAiRequestParams(
        contents,
        sceneContext,
        viewportSnapshot,
        speedMode
      );
      const response = await ai.models.generateContent(
        params as Parameters<typeof ai.models.generateContent>[0]
      );

      res.json({
        text: response.text ?? '',
        functionCalls: response.functionCalls ?? [],
        modelContent: response.candidates?.[0]?.content ?? null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini request failed.';
      console.error('[HelixCAD AI Error]', err);
      res.status(502).json({ error: msg });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HelixCAD server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HelixCAD server:', err);
  process.exit(1);
});
