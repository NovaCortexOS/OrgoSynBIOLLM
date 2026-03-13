import { z } from 'zod';
import {
  nodeHealthObservationSchema,
  wormChainObservationSchema,
  meshTopologyObservationSchema,
  sentinelAlertSchema,
  genesisManifestSchema,
  storeStatsSchema,
} from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
  methodNotAllowed: z.object({
    error: z.literal("METHOD_NOT_ALLOWED"),
    message: z.string(),
    method: z.string(),
    path: z.string(),
    ts: z.number(),
  }),
};

export const api = {
  health: {
    get: {
      method: 'GET' as const,
      path: '/api/health',
      responses: {
        200: z.object({
          ok: z.boolean(),
          nodeId: z.string(),
          version: z.string(),
          ringLevel: z.number(),
          authority: z.string(),
          lineage: z.string(),
          uptimeMs: z.number(),
          nodesObserved: z.number(),
          totalObservations: z.number(),
          unacknowledgedAlerts: z.number(),
          llmEnabled: z.boolean(),
          manifestValid: z.boolean(),
          manifestViolations: z.array(z.string()),
          ts: z.number(),
        }),
      },
    },
  },
  manifest: {
    get: {
      method: 'GET' as const,
      path: '/api/manifest',
      responses: {
        200: z.object({
          ok: z.boolean(),
          manifest: genesisManifestSchema,
          validation: z.object({
            valid: z.boolean(),
            violations: z.array(z.string()),
          }),
          ts: z.number(),
        }),
      },
    },
  },
  mesh: {
    get: {
      method: 'GET' as const,
      path: '/api/mesh',
      responses: {
        200: z.object({
          ok: z.boolean(),
          snapshot: meshTopologyObservationSchema.nullable(),
          ts: z.number(),
        }),
      },
    },
    history: {
      method: 'GET' as const,
      path: '/api/mesh/history',
      input: z.object({
        limit: z.coerce.number().optional().default(10),
      }),
      responses: {
        200: z.object({
          ok: z.boolean(),
          count: z.number(),
          history: z.array(meshTopologyObservationSchema),
          ts: z.number(),
        }),
      },
    },
  },
  nodes: {
    list: {
      method: 'GET' as const,
      path: '/api/nodes',
      responses: {
        200: z.object({
          ok: z.boolean(),
          count: z.number(),
          nodes: z.array(nodeHealthObservationSchema),
          ts: z.number(),
        }),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/nodes/:nodeId',
      responses: {
        200: z.object({
          ok: z.boolean(),
          nodeId: z.string(),
          observation: nodeHealthObservationSchema,
          ts: z.number(),
        }),
        404: z.object({
          ok: z.literal(false),
          error: z.string(),
          nodeId: z.string(),
          ts: z.number(),
        }),
      },
    },
  },
  worm: {
    list: {
      method: 'GET' as const,
      path: '/api/worm',
      responses: {
        200: z.object({
          ok: z.boolean(),
          count: z.number(),
          chains: z.array(wormChainObservationSchema),
          ts: z.number(),
        }),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/worm/:nodeId',
      responses: {
        200: z.object({
          ok: z.boolean(),
          nodeId: z.string(),
          chain: wormChainObservationSchema,
          ts: z.number(),
        }),
        404: z.object({
          ok: z.literal(false),
          error: z.string(),
          nodeId: z.string(),
          ts: z.number(),
        }),
      },
    },
  },
  alerts: {
    list: {
      method: 'GET' as const,
      path: '/api/alerts',
      input: z.object({
        limit: z.coerce.number().optional().default(50),
        unacknowledged: z.enum(['true', 'false']).optional(),
      }),
      responses: {
        200: z.object({
          ok: z.boolean(),
          count: z.number(),
          alerts: z.array(sentinelAlertSchema),
          ts: z.number(),
        }),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/alerts/:alertId',
      responses: {
        200: z.object({
          ok: z.boolean(),
          alert: sentinelAlertSchema,
          ts: z.number(),
        }),
        404: z.object({
          ok: z.literal(false),
          error: z.string(),
          alertId: z.string(),
          ts: z.number(),
        }),
      },
    },
  },
  stats: {
    get: {
      method: 'GET' as const,
      path: '/api/stats',
      responses: {
        200: storeStatsSchema.and(z.object({ ok: z.boolean() })),
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
