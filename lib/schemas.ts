import { z } from 'zod';
import { modes, moduleIds, platforms, providerNames, ratios, resolutions, stages } from './studio';

export const uuid = z.uuid();
const short = z.string().trim().max(200);
const long = z.string().trim().max(6000);
const seconds = z.number().min(0.1).max(300);
const edge = z.number().int().min(64).max(4096).multipleOf(2);
export const settings = z.object({
  ratio: z.enum(ratios), resolution: z.enum(resolutions), width: edge, height: edge,
  fps: z.number().int().min(12).max(60), duration: seconds,
});
export const defaultSettings = settings.parse({ ratio: '16:9', resolution: 'Full HD', width: 1920, height: 1080, fps: 30, duration: 15 });
export const projectInput = z.object({
  name: short.min(1), description: long.default(''), mode: z.enum(modes).default(modes[0]),
  stage: z.enum(stages).default(stages[0]), settings: settings.default(defaultSettings),
});
export const sceneInput = z.object({
  title: short.min(1), notes: long.default(''), camera: short.default(''), duration: seconds,
  assetId: uuid.nullable().default(null), inPoint: z.number().min(0).max(3600).default(0),
});
export const platformInput = z.enum(platforms);
export const providerInput = z.enum(providerNames);
export const moduleInput = z.object({
  module: z.string().refine(value => moduleIds.includes(value) || (value.startsWith('prompts:') && uuid.safeParse(value.slice(8)).success)), values: z.record(z.string().max(40), long).refine(values => Object.keys(values).length <= 24),
});
export type Project = z.output<typeof projectInput> & { id: string; updatedAt: string; scenes: number };
export type Scene = z.output<typeof sceneInput> & { id: string; position: number };
export type Asset = { id: string; name: string; mime: string; size: number; createdAt: string };
export type Render = { id: string; status: 'queued' | 'processing' | 'done' | 'failed'; error: string | null; createdAt: string };
