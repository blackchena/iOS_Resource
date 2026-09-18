import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'fs/promises';
import os from 'os';
import path from 'path';
import sharp from 'sharp';
import { handle, validate } from '../tools/img-compress.js';

const temporaryDirectories = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map(directory =>
    rm(directory, { recursive: true, force: true })
  ));
});

async function createPng(filePath) {
  await sharp({
    create: { width: 20, height: 20, channels: 4, background: { r: 120, g: 60, b: 20, alpha: 1 } }
  }).png().toFile(filePath);
}

describe('img-compress', () => {
  it('使用可配置的 quality 和 alphaQuality 输出 webp', async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'atk-img-compress-'));
    temporaryDirectories.push(directory);
    const source = path.join(directory, 'sample.png');
    await createPng(source);

    const items = await handle(`${source} 70 40`);
    expect(items[0]).toMatchObject({ uid: 'compressed', valid: true });
    expect(items[0].arg).toBe(path.join(directory, 'sample-compressed.webp'));
    await expect(sharp(items[0].arg).metadata()).resolves.toMatchObject({ format: 'webp' });
  });

  it('不会覆盖当前目录中已有的压缩文件', async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'atk-img-compress-'));
    temporaryDirectories.push(directory);
    const source = path.join(directory, 'sample.png');
    await createPng(source);
    await createPng(path.join(directory, 'sample-compressed.webp'));

    const items = await handle(source);
    expect(path.basename(items[0].arg)).toBe('sample-compressed_1.webp');
  });

  it('alphaQuality 为 0 时移除透明通道', async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'atk-img-compress-'));
    temporaryDirectories.push(directory);
    const source = path.join(directory, 'transparent.png');
    await sharp({
      create: { width: 20, height: 20, channels: 4, background: { r: 120, g: 60, b: 20, alpha: 0.5 } }
    }).png().toFile(source);

    const [item] = await handle(`${source} 80 0`);
    await expect(sharp(item.arg).metadata()).resolves.toMatchObject({ hasAlpha: false });
  });

  it('拒绝超出范围的压缩参数', async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'atk-img-compress-'));
    temporaryDirectories.push(directory);
    const source = path.join(directory, 'sample.png');
    await createPng(source);

    expect(validate(`${source} 101 60`)).toMatchObject({ strategy: 'reject' });
  });
});
