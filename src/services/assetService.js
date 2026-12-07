import { db } from '../db';

const MIME_BY_EXT = {
  html: 'text/html;charset=utf-8',
  htm: 'text/html;charset=utf-8',
  css: 'text/css;charset=utf-8',
  js: 'application/javascript;charset=utf-8',
  mjs: 'application/javascript;charset=utf-8',
  jsx: 'text/jsx;charset=utf-8',
  ts: 'text/typescript;charset=utf-8',
  tsx: 'text/tsx;charset=utf-8',
  json: 'application/json;charset=utf-8',
  md: 'text/markdown;charset=utf-8',
  markdown: 'text/markdown;charset=utf-8',
  txt: 'text/plain;charset=utf-8',
  csv: 'text/csv;charset=utf-8',
  svg: 'image/svg+xml',
  xml: 'application/xml;charset=utf-8',
  py: 'text/x-python;charset=utf-8',
  sh: 'application/x-sh;charset=utf-8',
  bash: 'application/x-sh;charset=utf-8',
  sql: 'application/sql;charset=utf-8',
  yaml: 'application/yaml;charset=utf-8',
  yml: 'application/yaml;charset=utf-8',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  zip: 'application/zip',
};

const LANG_TO_EXT = {
  javascript: 'js',
  js: 'js',
  jsx: 'jsx',
  typescript: 'ts',
  ts: 'ts',
  tsx: 'tsx',
  python: 'py',
  py: 'py',
  html: 'html',
  css: 'css',
  json: 'json',
  markdown: 'md',
  md: 'md',
  bash: 'sh',
  sh: 'sh',
  shell: 'sh',
  sql: 'sql',
  yaml: 'yml',
  yml: 'yml',
  svg: 'svg',
  xml: 'xml',
  csv: 'csv',
  text: 'txt',
  txt: 'txt',
};

const SMART_ASSET_TRIGGER_REGEX =
  /\b(asset|arquivo|file|html|css|svg|json|csv|script|relat[oó]rio|documento|markdown|codigo|c[oó]digo|template|planilha|gerar|exportar)\b/i;

export function formatBytes(bytes = 0) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export function slugifyFilename(str = 'asset') {
  const cleaned = String(str || 'asset')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'asset';
}

export function guessMimeType(filename = '', lang = '') {
  const extMatch = String(filename || '').match(/\.([a-z0-9]+)$/i);
  const ext = (extMatch?.[1] || LANG_TO_EXT[String(lang || '').toLowerCase()] || '').toLowerCase();
  return MIME_BY_EXT[ext] || 'text/plain;charset=utf-8';
}

const TEXT_EXTENSIONS = new Set([
  'md',
  'markdown',
  'txt',
  'json',
  'html',
  'htm',
  'css',
  'js',
  'mjs',
  'jsx',
  'ts',
  'tsx',
  'csv',
  'svg',
  'xml',
  'py',
  'sh',
  'bash',
  'sql',
  'yml',
  'yaml',
]);

export function isTextPreviewable(mimeType = '', filename = '') {
  const lower = String(mimeType || '').toLowerCase();
  if (lower.startsWith('image/') && !lower.includes('svg')) {
    return false;
  }
  if (
    lower.startsWith('text/') ||
    lower.includes('json') ||
    lower.includes('javascript') ||
    lower.includes('typescript') ||
    lower.includes('xml') ||
    lower.includes('svg') ||
    lower.includes('sql') ||
    lower.includes('yaml') ||
    lower.includes('x-python') ||
    lower.includes('x-sh')
  ) {
    return true;
  }
  if (!lower || lower === 'application/octet-stream') {
    const extMatch = String(filename || '').match(/\.([a-z0-9]+)$/i);
    const ext = extMatch?.[1]?.toLowerCase() || '';
    return TEXT_EXTENSIONS.has(ext);
  }
  return false;
}

function sanitizeAssetFilename(rawName = '') {
  const base = String(rawName || '')
    .trim()
    .replace(/^['"`]|['"`]$/g, '')
    .split(/[\\/]/)
    .pop();
  return base ? base.replace(/[^a-zA-Z0-9._-]/g, '_') : '';
}

function base64ToBlob(b64Data, mimeType) {
  const binaryString = atob(b64Data);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function extractAssetsFromText(text = '', { taskTitle = 'asset', taskDescription = '' } = {}) {
  if (!text || typeof text !== 'string') return [];

  const results = [];
  const seenNames = new Set();
  const baseSlug = slugifyFilename(taskTitle);

  const pushUnique = (name, contentOrBlob, mimeType) => {
    const cleanName = sanitizeAssetFilename(name);
    if (!cleanName || seenNames.has(cleanName.toLowerCase())) return;
    seenNames.add(cleanName.toLowerCase());
    results.push({
      name: cleanName,
      contentOrBlob,
      mimeType: mimeType || guessMimeType(cleanName),
    });
  };

  // Scan fenced code blocks and check preceding marker lines
  const fenceRegex = /```([^\r\n`]*)\r?\n([\s\S]*?)```/g;
  const standardFences = [];
  let match;

  while ((match = fenceRegex.exec(text)) !== null) {
    const header = (match[1] || '').trim();
    const body = match[2] || '';
    if (!body.trim()) continue;

    let explicitName = '';
    let lang = '';

    // Patterns: file:name.ext | lang:name.ext | lang filename="name.ext"
    const colonMatch = header.match(/^(?:file|arquivo|[a-zA-Z0-9_-]+):([^\s"'`]+)$/i);
    const attrMatch = header.match(/filename\s*=\s*["']?([^"'\s`]+)["']?/i);

    if (colonMatch) {
      explicitName = colonMatch[1];
      const prefix = header.split(':')[0].toLowerCase();
      if (prefix !== 'file' && prefix !== 'arquivo') {
        lang = prefix;
      }
    } else if (attrMatch) {
      explicitName = attrMatch[1];
      lang = header.split(/\s+/)[0] || '';
    } else {
      // Check immediately preceding marker line: <!-- ASSET: name.ext --> or [ASSET: name.ext]
      const before = text.slice(Math.max(0, match.index - 220), match.index);
      const markerMatch = before.match(/(?:<!--\s*ASSET:\s*([^>\r\n]+?)\s*-->|\[ASSET:\s*([^\]\r\n]+?)\])\s*$/i);
      if (markerMatch) {
        explicitName = (markerMatch[1] || markerMatch[2] || '').trim();
      }
      lang = header.split(/\s+/)[0] || '';
    }

    if (explicitName) {
      pushUnique(explicitName, body, guessMimeType(explicitName, lang));
    } else {
      standardFences.push({ lang, body });
    }
  }

  // Embedded base64 image data URIs
  const dataUriRegex = /data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,([A-Za-z0-9+/=]+)/gi;
  let imgIdx = 1;
  while ((match = dataUriRegex.exec(text)) !== null) {
    const subType = match[1].toLowerCase();
    const ext = subType === 'svg+xml' ? 'svg' : subType === 'jpeg' ? 'jpg' : subType;
    const mime = `image/${subType}`;
    try {
      const blob = base64ToBlob(match[2], mime);
      pushUnique(`${baseSlug}-img-${imgIdx}.${ext}`, blob, mime);
      imgIdx++;
    } catch {
      // Ignore malformed base64
    }
  }

  // Inline <svg>...</svg> not already saved as an .svg file
  const hasSvgAlready = results.some((r) => r.name.toLowerCase().endsWith('.svg'));
  if (!hasSvgAlready) {
    const svgRegex = /<svg\b[\s\S]*?<\/svg>/gi;
    let svgIdx = 1;
    while ((match = svgRegex.exec(text)) !== null) {
      const svgContent = match[0];
      if (svgContent.length >= 20) {
        pushUnique(`${baseSlug}-${svgIdx}.svg`, svgContent, 'image/svg+xml');
        svgIdx++;
      }
    }
  }

  // Smart fallback: extract standard fenced blocks if no explicit asset was found and task seems asset-oriented
  if (results.length === 0 && SMART_ASSET_TRIGGER_REGEX.test(`${taskTitle} ${taskDescription}`)) {
    let idx = 1;
    for (const fence of standardFences) {
      if (fence.body.trim().length < 20) continue;
      const lowerLang = (fence.lang || '').toLowerCase();
      const ext = LANG_TO_EXT[lowerLang] || 'txt';
      const candidateName = standardFences.length === 1 ? `${baseSlug}.${ext}` : `${baseSlug}-${idx}.${ext}`;
      pushUnique(candidateName, fence.body, guessMimeType(candidateName, lowerLang));
      idx++;
    }
  }

  return results;
}

export async function saveAssetToDB({
  taskId,
  name,
  contentOrBlob,
  mimeType,
  createdBy = '',
}) {
  const cleanName = sanitizeAssetFilename(name) || `asset-${Date.now()}.txt`;
  const resolvedMime = mimeType || guessMimeType(cleanName);
  const blob =
    contentOrBlob instanceof Blob
      ? contentOrBlob
      : new Blob([String(contentOrBlob ?? '')], { type: resolvedMime });

  let textPreview = '';
  if (isTextPreviewable(resolvedMime)) {
    if (typeof contentOrBlob === 'string') {
      textPreview = contentOrBlob.slice(0, 600);
    } else {
      try {
        textPreview = (await blob.slice(0, 600).text()).slice(0, 600);
      } catch {
        textPreview = '';
      }
    }
  }

  const record = {
    taskId,
    name: cleanName,
    mimeType: resolvedMime,
    size: blob.size,
    blob,
    textPreview,
    createdBy,
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };

  const id = await db.assets.add(record);
  return { id, ...record };
}

export async function saveUploadedFileAsAsset(taskId, file, createdBy = '') {
  return saveAssetToDB({
    taskId,
    name: file.name,
    contentOrBlob: file,
    mimeType: file.type || guessMimeType(file.name),
    createdBy,
  });
}

export function downloadAsset(asset) {
  if (!asset?.blob) return;
  const url = URL.createObjectURL(asset.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = asset.name || 'asset';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function supportsSaveFilePicker() {
  return typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function';
}

export function supportsDirectoryPicker() {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

export async function saveAssetWithPicker(asset) {
  if (!asset?.blob) return false;
  if (!supportsSaveFilePicker()) {
    downloadAsset(asset);
    return true;
  }

  try {
    const handle = await window.showSaveFilePicker({
      suggestedName: asset.name || 'asset',
    });
    const writable = await handle.createWritable();
    await writable.write(asset.blob);
    await writable.close();
    return true;
  } catch (err) {
    if (err?.name === 'AbortError') return false;
    downloadAsset(asset);
    return true;
  }
}

export async function downloadAllAssets(assets = []) {
  if (!Array.isArray(assets) || assets.length === 0) return false;

  if (supportsDirectoryPicker() && assets.length > 1) {
    try {
      const dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
      for (const asset of assets) {
        if (!asset?.blob) continue;
        const fileHandle = await dirHandle.getFileHandle(asset.name || `asset-${asset.id}`, {
          create: true,
        });
        const writable = await fileHandle.createWritable();
        await writable.write(asset.blob);
        await writable.close();
      }
      return true;
    } catch (err) {
      if (err?.name === 'AbortError') return false;
    }
  }

  assets.forEach((asset, idx) => {
    setTimeout(() => downloadAsset(asset), idx * 180);
  });
  return true;
}

export async function deleteAssetById(assetId) {
  await db.assets.delete(assetId);
}

export async function deleteAssetsByTaskId(taskId) {
  await db.assets.where('taskId').equals(taskId).delete();
}

export async function deleteAssetsByTaskIds(taskIds = []) {
  if (!Array.isArray(taskIds) || taskIds.length === 0) return;
  await db.assets.where('taskId').anyOf(taskIds).delete();
}

export async function buildAssetsPromptContext(
  assets = [],
  { maxCharsPerAsset = 8000, maxTotalChars = 14000 } = {}
) {
  if (!Array.isArray(assets) || assets.length === 0) {
    return { summaryText: 'Nenhum asset anexado.', contentBlocksText: '' };
  }

  const grouped = new Map();
  assets.forEach((asset, idx) => {
    if (!asset) return;
    const key = String(asset.name || `asset-${idx}`).toLowerCase();
    const prev = grouped.get(key);
    if (!prev) {
      grouped.set(key, { asset, versionCount: 1, order: idx });
      return;
    }
    const prevId = Number(prev.asset?.id);
    const currId = Number(asset.id);
    const isNewer =
      Number.isFinite(currId) && Number.isFinite(prevId) ? currId >= prevId : true;
    grouped.set(key, {
      asset: isNewer ? asset : prev.asset,
      versionCount: prev.versionCount + 1,
      order: isNewer ? idx : prev.order,
    });
  });

  const latestEntries = Array.from(grouped.values()).sort((a, b) => a.order - b.order);

  const summaryLines = latestEntries.map(({ asset, versionCount }) => {
    const resolvedMime = String(asset.mimeType || guessMimeType(asset.name) || '').toLowerCase();
    const isImage = resolvedMime.startsWith('image/') && !resolvedMime.includes('svg');
    return `- ${asset.name} (${asset.mimeType || 'arquivo'}, ${formatBytes(asset.size)}${
      isImage ? ' — imagem anexada disponível no card' : ''
    }${versionCount > 1 ? ` — versão mais recente de ${versionCount}` : ''}${
      asset.createdBy ? `, por ${asset.createdBy}` : ''
    })`;
  });

  const contentBlocks = [];
  let remainingBudget = maxTotalChars;

  for (const { asset } of latestEntries) {
    if (remainingBudget <= 0) break;
    if (!isTextPreviewable(asset.mimeType, asset.name)) continue;

    let fullText = '';
    try {
      if (asset.blob && typeof asset.blob.text === 'function') {
        fullText = await asset.blob.text();
      }
    } catch {
      fullText = '';
    }
    if (!fullText && asset.textPreview) {
      fullText = asset.textPreview;
    }
    if (!fullText || !fullText.trim()) continue;

    const limit = Math.min(maxCharsPerAsset, remainingBudget);
    const isTruncated = fullText.length > limit;
    const snippet = isTruncated
      ? `${fullText.slice(0, limit)}\n... [conteúdo truncado por limite de contexto]`
      : fullText;

    remainingBudget -= isTruncated ? limit : fullText.length;

    contentBlocks.push(
      `### 📄 Conteúdo do arquivo anexado: \`${asset.name}\` (${formatBytes(
        asset.size
      )})\n~~~text\n${snippet}\n~~~`
    );
  }

  return {
    summaryText: summaryLines.join('\n'),
    contentBlocksText: contentBlocks.join('\n\n'),
  };
}
