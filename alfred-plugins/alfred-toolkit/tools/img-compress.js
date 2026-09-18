// 图片压缩工具模块
import sharp from 'sharp';
import { readdir } from 'fs/promises';
import path from 'path';
import { existsSync, statSync } from 'fs';

const SUPPORTED_FORMATS = ['png', 'jpeg', 'jpg', 'webp'];
const DEFAULT_QUALITY = 80;
const DEFAULT_ALPHA_QUALITY = 60;

function buildGuideItem(title, subtitle) {
  return { uid: 'compress-guide', title, subtitle, valid: false };
}

/**
 * 解析输入：文件/文件夹路径 + 可选 quality + 可选 alphaQuality
 * 格式: "/path/to/file.png 80 60"
 */
function parseInput(input) {
  const parts = (input || '').trim().split(/\s+/).filter(Boolean);
  const filePath = parts.shift() || '';
  return {
    filePath,
    quality: parts[0] ?? DEFAULT_QUALITY,
    alphaQuality: parts[1] ?? DEFAULT_ALPHA_QUALITY
  };
}

function parseQuality(value, name) {
  const quality = Number(value);
  if (!Number.isInteger(quality) || quality < 0 || quality > 100) {
    throw new Error(`${name} 必须是 0-100 的整数`);
  }
  return quality;
}

function parseOptions(input) {
  const { filePath, quality: rawQuality, alphaQuality: rawAlphaQuality } = parseInput(input);
  return {
    filePath,
    quality: parseQuality(rawQuality, 'quality'),
    alphaQuality: parseQuality(rawAlphaQuality, 'alphaQuality')
  };
}

function getUniqueOutputPath(filePath) {
  const outputDir = path.dirname(filePath);
  const baseName = path.basename(filePath, path.extname(filePath));
  const firstPath = path.join(outputDir, `${baseName}-compressed.webp`);
  if (!existsSync(firstPath)) return firstPath;

  let counter = 1;
  while (true) {
    const outputPath = path.join(outputDir, `${baseName}-compressed_${counter}.webp`);
    if (!existsSync(outputPath)) return outputPath;
    counter += 1;
  }
}

function isSupportedImage(filePath) {
  const ext = path.extname(filePath).toLowerCase().replace('.', '');
  return SUPPORTED_FORMATS.includes(ext);
}

async function compressSingleFile(filePath, options) {
  const outputPath = getUniqueOutputPath(filePath);
  let pipeline = sharp(filePath);
  if (options.alphaQuality === 0) {
    pipeline = pipeline.flatten({ background: { r: 255, g: 255, b: 255 } });
  }
  await pipeline.webp({
    quality: options.quality,
    alphaQuality: options.alphaQuality
  }).toFile(outputPath);
  return outputPath;
}

async function getImageFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return entries
    .filter(entry => entry.isFile())
    .map(entry => path.join(directory, entry.name))
    .filter(isSupportedImage);
}

export function validate(input) {
  if (!input || input.trim() === '') {
    return {
      strategy: 'reject',
      items: [buildGuideItem('⚠️ 缺少参数', '示例: img-compress /path/to/img.png 80 60')]
    };
  }

  const { filePath } = parseInput(input);
  if (!filePath || !existsSync(filePath)) {
    return {
      strategy: 'reject',
      items: [buildGuideItem('⚠️ 路径不存在', filePath || '请提供图片文件或文件夹路径')]
    };
  }

  try {
    const options = parseOptions(input);
    const type = statSync(filePath).isDirectory() ? '目录批量' : '单文件';
    return {
      strategy: 'confirm',
      summary: `${type}压缩，quality: ${options.quality}，alphaQuality: ${options.alphaQuality}`,
      tips: ['输出到输入文件所在目录，文件名追加 -compressed，alphaQuality=0 时移除透明通道']
    };
  } catch (error) {
    return { strategy: 'reject', items: [buildGuideItem('⚠️ 压缩参数错误', error.message)] };
  }
}

export async function handle(input) {
  try {
    const options = parseOptions(input);
    if (!options.filePath) {
      return [buildGuideItem('⚠️ 请输入图片文件/文件夹路径', '格式: 路径 [quality] [alphaQuality]')];
    }
    if (!existsSync(options.filePath)) {
      return [buildGuideItem('⚠️ 路径不存在', options.filePath)];
    }

    const stat = statSync(options.filePath);
    const files = stat.isDirectory()
      ? await getImageFiles(options.filePath)
      : [options.filePath];

    if (!stat.isDirectory() && !isSupportedImage(options.filePath)) {
      return [buildGuideItem('⚠️ 不支持的图片格式', `支持: ${SUPPORTED_FORMATS.join(', ')}`)];
    }
    if (files.length === 0) {
      return [buildGuideItem('⚠️ 文件夹中没有可压缩的图片', `支持: ${SUPPORTED_FORMATS.join(', ')}`)];
    }

    let compressedCount = 0;
    let failedCount = 0;
    const outputPaths = [];
    for (const filePath of files) {
      try {
        outputPaths.push(await compressSingleFile(filePath, options));
        compressedCount += 1;
      } catch (_error) {
        failedCount += 1;
      }
    }

    return [{
      uid: stat.isDirectory() ? 'batch-compressed' : 'compressed',
      title: `✅ 压缩完成：${compressedCount} 个`,
      subtitle: `失败 ${failedCount} 个，输出到输入文件所在目录，文件名后缀: -compressed`,
      arg: stat.isDirectory() ? options.filePath : outputPaths[0],
      valid: true
    }];
  } catch (error) {
    return [buildGuideItem('⚠️ 压缩失败', error.message)];
  }
}

export const run = handle;
