import JSZip from 'jszip';

import { fileName, type LayoutConfig } from '../model';
import { renderPageSvg } from '../render/svg';
import { buildPbip, type FileMap } from './pbip';
import { buildTheme } from './theme';

/** Rasterise an SVG string to PNG bytes in the browser, at `scale` × the page size. */
export async function svgToPng(svg: string, width: number, height: number, scale = 1): Promise<Uint8Array> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not render the page image.'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed.'))), 'image/png'));
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const backgroundPngs = (c: LayoutConfig, scale = 1) => Promise.all(c.pages.map((_, i) => svgToPng(renderPageSvg(c, i, 'background'), c.width, c.height, scale)));

export async function zip(files: FileMap): Promise<Blob> {
  const z = new JSZip();
  for (const [path, data] of Object.entries(files)) z.file(path, data);
  return z.generateAsync({ type: 'blob' });
}

export function download(name: string, data: Blob | Uint8Array | string, type = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function pbipZip(c: LayoutConfig, theme: Record<string, any> = buildTheme(c)): Promise<Blob> {
  return zip(buildPbip(c, { theme, backgrounds: await backgroundPngs(c) }));
}

export const exportName = (c: LayoutConfig) => fileName(c.reportName);
