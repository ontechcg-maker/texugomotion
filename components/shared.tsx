'use client';

import type { ReactNode, InputHTMLAttributes } from 'react';
import {
  Aperture, AudioLines, BookOpen, Camera, ClipboardCheck, Download, Film, FolderClosed, FolderOpen, Image,
  Layers, LayoutGrid, Lightbulb, PackageCheck, Palette, PanelsTopLeft, ScanLine, Settings2,
  Shapes, Sparkles, Terminal, TextCursorInput, Type, UserRoundCheck, Video, WandSparkles, Waves,
  X, CircleAlert, CheckCircle2,
} from 'lucide-react';
import type { Asset, Project, Render, Scene } from '@/lib/schemas';
import type { Generation } from '@/lib/generation';
import { modules } from '@/lib/studio';

const icons = { Aperture, AudioLines, BookOpen, Camera, ClipboardCheck, Download, Film, FolderClosed, FolderOpen, Image, Layers, LayoutGrid, Lightbulb, PackageCheck, Palette, PanelsTopLeft, ScanLine, Settings2, Shapes, Sparkles, Terminal, TextCursorInput, Type, UserRoundCheck, Video, WandSparkles, Waves };
export function ModuleIcon({ id, size = 18 }: { id: string; size?: number }) {
  const name = modules.find(module => module.id === id)?.icon as keyof typeof icons;
  const Icon = icons[name] ?? Aperture;
  return <Icon size={size} aria-hidden />;
}

export type Detail = { project: Project; scenes: Scene[]; assets: Asset[]; records: Record<string, Record<string, string>>; renders: Render[]; generations: Generation[] };
export type Notify = (text: string, error?: boolean) => void;
export type Run = <T>(operation: () => Promise<T>, success?: string) => Promise<T | undefined>;

export class RequestError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { ...options, cache: 'no-store' });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new RequestError(response.status, (body?.error || 'Serviço indisponível.') + (body?.fields?.filter(Boolean).length ? ` (${body.fields.join(', ')})` : ''));
  return body as T;
}

export function send<T>(path: string, method: string, body?: unknown) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return request<T>(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

export function Empty({ icon = 'projects', title, children, action }: { icon?: string; title: string; children: ReactNode; action?: ReactNode }) {
  return <div className="empty"><span className="empty-icon"><ModuleIcon id={icon} size={23} /></span><div><strong>{title}</strong><p>{children}</p></div>{action}</div>;
}

export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  return <div className="modal-backdrop" onClick={close}><section className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={event => event.stopPropagation()}>
    <div className="modal-head"><h2>{title}</h2><button type="button" className="icon-button" onClick={close} aria-label="Fechar"><X size={19} /></button></div>
    {children}
  </section></div>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function TextField({ label, ...input }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return <Field label={label}><input {...input} /></Field>;
}

export function Notice({ error, children }: { error?: boolean; children: ReactNode }) {
  const Icon = error ? CircleAlert : CheckCircle2;
  return <div className={error ? 'notice error' : 'notice'} role={error ? 'alert' : 'status'}><Icon size={17} />{children}</div>;
}

export const assetUrl = (project: string, asset: string) => `/api/projects/${project}/assets/${asset}`;

export function Media({ asset, project }: { asset: Asset; project: string }) {
  const src = assetUrl(project, asset.id);
  if (asset.mime.startsWith('image/')) return <img src={src} alt={asset.name} />;
  if (asset.mime.startsWith('audio/')) return <audio src={src} controls preload="metadata" />;
  return <video src={src} controls playsInline preload="metadata" />;
}
