import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { assetPath, ffmpeg, mediaInput, mediaRoot, renderPath } from './media';
import { dimensions } from './studio';
import type { Asset, Project, Scene } from './schemas';

export type RenderSnapshot = { settings: Project['settings']; scenes: Scene[]; assets: Asset[]; records: Record<string, Record<string, string>> };

export function visualFilter(settings: Project['settings'], seconds: number, grade?: string, transition?: string) {
  const { width, height } = dimensions(settings.resolution, settings.ratio, settings.width, settings.height);
  const grades: Record<string, string> = { Quente: 'colorbalance=rs=.12:bs=-.1', Frio: 'colorbalance=rs=-.1:bs=.12', 'Teal & Orange': 'colorbalance=rs=.12:bm=.15', Monocromático: 'hue=s=0', Desaturado: 'eq=saturation=.6' };
  return [
    `scale=${width}:${height}:force_original_aspect_ratio=decrease:force_divisible_by=2`,
    `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`, 'setsar=1', `fps=${settings.fps}`,
    'tpad=stop_mode=clone:stop_duration=' + seconds, grades[grade ?? ''],
    transition === 'Fade' && `fade=t=in:d=${Math.min(.35, seconds / 2)}`, 'format=yuv420p',
  ].filter(Boolean).join(',');
}

export async function renderMovie(id: string, snapshot: RenderSnapshot) {
  const { settings, scenes, assets, records } = snapshot;
  const output = resolve(mediaRoot(), 'renders');
  await mkdir(output, { recursive: true });
  const workspace = await mkdtemp(resolve(output, '.texugo-'));
  const working = (file: string) => resolve(workspace, file);
  const byId = new Map(assets.map(asset => [asset.id, asset]));
  const videoCodec = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-threads', '3'];
  try {
    const clips: string[] = [];
    let remaining = settings.duration;
    for (const scene of scenes) {
      if (remaining < .001) break;
      const asset = scene.assetId && byId.get(scene.assetId);
      if (!asset) throw new Error('Um take não possui mídia visual.');
      const file = `clip-${clips.length}.mp4`;
      const duration = Math.min(remaining, scene.duration);
      const image = asset.mime.startsWith('image/');
      const input = mediaInput(asset.mime, assetPath(asset.id));
      const start = image ? [] : ['-ss', String(scene.inPoint)];
      await ffmpeg([...start, ...input, '-map', '0:v:0', '-an', '-vf', visualFilter(settings, duration, records.color?.grade, records.transition?.transition), '-t', String(duration), ...videoCodec, working(file)]);
      clips.push(file);
      remaining -= duration;
    }
    if (!clips.length) throw new Error('Adicione um take antes de exportar.');
    await writeFile(working('list.txt'), clips.map(clip => `file '${clip}'`).join('\n'));
    const base = ['-f', 'concat', '-safe', '1', '-i', working('list.txt')];
    const audio = ['musicAsset', 'voiceAsset', 'sfxAsset'].map((key, index) => ({
      asset: byId.get(records.sound?.[key]), gain: [.35, 1, .65][index],
    })).filter(track => track.asset?.mime.startsWith('audio/'));
    const inputs = audio.flatMap(({ asset }) => mediaInput(asset!.mime, assetPath(asset!.id)));
    const mix = audio.map(({ gain }, index) => `[${index + 1}:a]volume=${gain}[a${index}]`).join(';');
    const mixSources = audio.map((_, index) => `[a${index}]`).join('');
    const sound = audio.length
      ? ['-filter_complex', `${mix};${mixSources}amix=inputs=${audio.length}:duration=longest:normalize=0,alimiter,apad[mix]`, '-map', '[mix]', '-c:a', 'aac', '-b:a', '192k']
      : ['-an'];
    const visuals = remaining >= .001
      ? ['-vf', `tpad=stop_mode=clone:stop_duration=${remaining + 1}`, ...videoCodec]
      : ['-c:v', 'copy'];
    await ffmpeg([...base, ...inputs, '-map', '0:v:0', ...sound, ...visuals, '-t', String(settings.duration), '-movflags', '+faststart', working('final.mp4')], 300_000);
    await rename(working('final.mp4'), renderPath(id));
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}
