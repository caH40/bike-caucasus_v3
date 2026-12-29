import type { MetadataParsed } from '@/types/index.interface';

function getDirectChild(element: Element | undefined, name: string): Element | undefined {
  return Array.from(element?.children ?? []).find((child) => child.localName === name);
}

function getDirectText(element: Element | undefined, name: string): string | null {
  return getDirectChild(element, name)?.textContent?.trim() || null;
}

/**
 * Извлекает доступные метаданные GPX на клиенте без загрузки файла на сервер.
 */
export function parseGpxMetadata(gpxText: string): MetadataParsed {
  const document = new DOMParser().parseFromString(gpxText, 'application/xml');

  if (document.getElementsByTagName('parsererror').length > 0) {
    throw new Error('Не удалось прочитать метаданные GPX-файла.');
  }

  const metadata = getDirectChild(document.documentElement, 'metadata');
  const track = getDirectChild(document.documentElement, 'trk');
  const name = getDirectText(metadata, 'name') ?? getDirectText(track, 'name');
  const timeText = getDirectText(metadata, 'time');
  const parsedTime = timeText ? new Date(timeText) : null;
  const time = parsedTime && !Number.isNaN(parsedTime.getTime()) ? parsedTime : null;
  const linkNode = getDirectChild(metadata, 'link') ?? getDirectChild(track, 'link');
  const href =
    linkNode?.getAttribute('href')?.trim() || getDirectText(linkNode, 'href');
  const linkText = getDirectText(linkNode, 'text');

  return {
    name,
    time,
    link: href
      ? {
          href,
          text: linkText ?? href,
        }
      : null,
  };
}
