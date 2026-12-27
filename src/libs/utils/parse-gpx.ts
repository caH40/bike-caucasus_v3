import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { parseString } from 'xml2js';

import type { GPX } from '@/types/index.interface';

/**
 * Парсит GPX трэк  формате xml.
 * @param input - Ссылка на gpx трэк, путь к файлу в public или строка с GPX.
 * @returns
 */
export async function parseGPX(input: string): Promise<GPX> {
  let data: string = '';

  // Проверка, является ли входной параметр URL.
  if (input.startsWith('http://') || input.startsWith('https://')) {
    try {
      const res = await fetch(input);

      if (!res.ok) {
        throw new Error(
          `Ошибка при получении GPX файла. status: ${res.status}. url: ${res.url}, statusText: ${res.statusText}`
        );
      }

      data = await res.text();
    } catch (error) {
      throw error;
    }
  } else if (input.startsWith('/')) {
    const publicDirectory = path.resolve(process.cwd(), 'public');
    const filePath = path.resolve(publicDirectory, `.${input}`);

    if (!filePath.startsWith(`${publicDirectory}${path.sep}`)) {
      throw new Error(`Недопустимый путь к GPX-файлу: ${input}`);
    }

    data = await readFile(filePath, 'utf8');
  } else {
    // Если это не URL, предполагаем, что это строка с данными GPX.
    data = input;
  }

  // Парсинг XML с помощью xml2js
  return new Promise((resolve, reject) => {
    parseString(data, {}, (err, result) => {
      if (err) {
        reject(err);
      } else {
        resolve(result as GPX);
      }
    });
  });
}
