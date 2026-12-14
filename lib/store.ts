import { db } from './db';
import { HttpError } from './http';
import type { Project, Scene, Asset } from './schemas';

export const projectColumns = `p.id,p.name,p.description,p.mode,p.stage,p.settings,p.updated_at AS "updatedAt",
  (SELECT count(*)::int FROM scenes WHERE project_id=p.id) AS scenes`;
export const sceneColumns = 'id, position, title, notes, camera, duration, asset_id AS "assetId", in_point AS "inPoint"';
export const assetColumns = 'id, name, mime, size::int, created_at AS "createdAt"';

export async function ownedProject(id: string, owner: string) {
  const { rows: [project] } = await db().query<Project>(`SELECT ${projectColumns} FROM projects p WHERE p.id=$1 AND p.owner=$2`, [id, owner]);
  if (!project) throw new HttpError(404, 'Projeto não encontrado.');
  return project;
}

export async function projectData(id: string) {
  const [scenes, records, assets, renders, generations] = await Promise.all([
    db().query<Scene>(`SELECT ${sceneColumns} FROM scenes WHERE project_id=$1 ORDER BY position`, [id]),
    db().query<{ module: string; values: Record<string,string> }>('SELECT module,values FROM studio_records WHERE project_id=$1', [id]),
    db().query<Asset>(`SELECT ${assetColumns} FROM assets WHERE project_id=$1 ORDER BY created_at DESC`, [id]),
    db().query('SELECT id,status,error,created_at AS "createdAt" FROM renders WHERE project_id=$1 ORDER BY created_at DESC LIMIT 40', [id]),
    db().query('SELECT id,provider,status,asset_id AS "assetId",error,created_at AS "createdAt" FROM generations WHERE project_id=$1 ORDER BY created_at DESC LIMIT 40', [id]),
  ]);
  return { scenes: scenes.rows, records: Object.fromEntries(records.rows.map(row => [row.module, row.values])), assets: assets.rows, renders: renders.rows, generations: generations.rows };
}
