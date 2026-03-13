import { z } from 'zod';
import { insertSessionSchema, trainingSessions, generations, dialogueCorpus, dialogueTurns, TASKS } from './schema';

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
};

export const api = {
  training: {
    start: {
      method: 'POST' as const,
      path: '/api/training',
      input: z.object({
        taskName: z.enum(TASKS),
        populationSize: z.number().default(50),
        generations: z.number().default(100),
        corpusId: z.number().optional(),
      }),
      responses: {
        201: z.custom<typeof trainingSessions.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    list: {
      method: 'GET' as const,
      path: '/api/training',
      responses: {
        200: z.array(z.custom<typeof trainingSessions.$inferSelect>()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/training/:id',
      responses: {
        200: z.custom<typeof trainingSessions.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    stop: {
      method: 'POST' as const,
      path: '/api/training/:id/stop',
      responses: {
        200: z.custom<typeof trainingSessions.$inferSelect>(),
        404: errorSchemas.notFound,
      }
    },
    generations: {
      method: 'GET' as const,
      path: '/api/training/:id/generations',
      responses: {
        200: z.array(z.custom<typeof generations.$inferSelect>()),
      },
    }
  },
  inference: {
    run: {
      method: 'POST' as const,
      path: '/api/inference',
      input: z.object({
        neuronData: z.any(),
        input: z.array(z.number()),
      }),
      responses: {
        200: z.object({ output: z.array(z.number()) }),
      },
    },
    chat: {
      method: 'POST' as const,
      path: '/api/inference/chat',
      input: z.object({
        neuronData: z.any(),
        prompt: z.string(),
        maxLength: z.number().default(128),
      }),
      responses: {
        200: z.object({ response: z.string() }),
      },
    },
    reasoning: {
      method: 'POST' as const,
      path: '/api/inference/reasoning',
      input: z.object({
        neuronData: z.any(),
        prompt: z.string(),
        maxLength: z.number().default(128),
      }),
      responses: {
        200: z.object({
          inputText: z.string(),
          phases: z.array(z.object({
            phaseName: z.string(),
            arcStage: z.string(),
            chromosomesInvolved: z.array(z.number()),
            inputSignalMean: z.number(),
            outputSignalMean: z.number(),
            signalDelta: z.number(),
            activations: z.array(z.object({
              chromosomeType: z.number().optional(),
              chromosomeName: z.string(),
              homolog: z.string(),
              geneCount: z.number(),
              activeGenes: z.number(),
              totalExpression: z.number(),
              geneActivations: z.array(z.object({
                geneId: z.string(),
                geneName: z.string(),
                operation: z.string(),
                inputSignal: z.number().optional(),
                outputSignal: z.number().optional(),
                promoterThreshold: z.number().optional(),
                chromatinAccessibility: z.number().optional(),
                wasExpressed: z.boolean(),
              })),
            })),
            processingNarrative: z.string(),
          })),
          arcProgression: z.array(z.string()),
          totalActiveGenes: z.number(),
          totalChromosomesUsed: z.number(),
          dominantHomolog: z.string(),
          firingThresholdReached: z.boolean(),
          membranePotential: z.number(),
          synthesisNarrative: z.string(),
          generatedResponse: z.string(),
        }),
      },
    }
  },
  dialogue: {
    createCorpus: {
      method: 'POST' as const,
      path: '/api/dialogue/corpus',
      input: z.object({
        name: z.string(),
        description: z.string().optional(),
      }),
      responses: {
        201: z.custom<typeof dialogueCorpus.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    listCorpora: {
      method: 'GET' as const,
      path: '/api/dialogue/corpus',
      responses: {
        200: z.array(z.custom<typeof dialogueCorpus.$inferSelect>()),
      },
    },
    getCorpus: {
      method: 'GET' as const,
      path: '/api/dialogue/corpus/:id',
      responses: {
        200: z.custom<typeof dialogueCorpus.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    deleteCorpus: {
      method: 'DELETE' as const,
      path: '/api/dialogue/corpus/:id',
      responses: {
        200: z.object({ success: z.boolean() }),
        404: errorSchemas.notFound,
      },
    },
    addTurn: {
      method: 'POST' as const,
      path: '/api/dialogue/corpus/:id/turns',
      input: z.object({
        role: z.enum(['human', 'ai']),
        content: z.string(),
        turnFunction: z.enum(['PROMPT', 'REFLECTION', 'CHALLENGE', 'CLARIFICATION', 'SYNTHESIS', 'AUDIT']).optional(),
        metadata: z.any().optional(),
      }),
      responses: {
        201: z.custom<typeof dialogueTurns.$inferSelect>(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
      },
    },
    getTurns: {
      method: 'GET' as const,
      path: '/api/dialogue/corpus/:id/turns',
      responses: {
        200: z.array(z.custom<typeof dialogueTurns.$inferSelect>()),
        404: errorSchemas.notFound,
      },
    },
    importTranscript: {
      method: 'POST' as const,
      path: '/api/dialogue/import',
      input: z.object({
        name: z.string(),
        description: z.string().optional(),
        transcript: z.string(),
        format: z.enum(['plain', 'json', 'chatgpt', 'arc', 'semantic']).default('plain'),
      }),
      responses: {
        201: z.object({
          corpus: z.custom<typeof dialogueCorpus.$inferSelect>(),
          turnsImported: z.number(),
        }),
        400: errorSchemas.validation,
      },
    },
  }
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
