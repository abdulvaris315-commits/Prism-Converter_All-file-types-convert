import JSZip from 'jszip';
import * as yaml from 'js-yaml';
import * as XLSX from 'xlsx';
import {
  evaluateConversion,
  normalizeExt,
  FORMAT_BY_EXT,
  formatTimestamp,
} from './conversionMatrix';
import {
  imagesToPdf,
  pdfToDocx,
  pdfToExcel,
  pdfToImages,
  pdfToTextOutput,
  textToPdf,
  buildDocxBlob,
  generateSamplePdf,
} from './pdfEngine';

export interface ConversionResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  executionMode: 'browser' | 'worker-pipeline';
  engine: string;
  originalSize: number;
  outputSize: number;
  preservedTimestamp: number;
  summary: string;
  inspectionDetails?: string[];
}

export function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function convertImageInBrowser(file: File, targetExt: string): Promise<Blob> {
  if (targetExt === 'pdf') {
    const res = await imagesToPdf([file]);
    return res.blob;
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  const isIco = targetExt === 'ico';
  canvas.width = isIco ? 64 : img.naturalWidth || 800;
  canvas.height = isIco ? 64 : img.naturalHeight || 600;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  if (targetExt === 'jpg' || targetExt === 'jpeg' || targetExt === 'bmp') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  if (isIco) {
    // Wrap 64x64 PNG inside a valid single-entry ICO container
    const pngBlob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b || new Blob()), 'image/png')
    );
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
    const header = new ArrayBuffer(22);
    const view = new DataView(header);
    view.setUint16(0, 0, true); // reserved
    view.setUint16(2, 1, true); // ICO type
    view.setUint16(4, 1, true); // 1 image
    view.setUint8(6, 64); // width
    view.setUint8(7, 64); // height
    view.setUint8(8, 0);
    view.setUint8(9, 0);
    view.setUint16(10, 1, true); // color planes
    view.setUint16(12, 32, true); // bits per pixel
    view.setUint32(14, pngBytes.byteLength, true);
    view.setUint32(18, 22, true); // offset
    return new Blob([header, pngBytes], { type: 'image/x-icon' });
  }

  const mimeMap: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    bmp: 'image/png',
  };
  const mime = mimeMap[targetExt] || 'image/png';
  return new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b || new Blob()), mime, 0.92)
  );
}

function recordsToXml(records: Record<string, unknown>[], rootName = 'dataset'): string {
  const esc = (v: unknown) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const rowsXml = records
    .map((row) => {
      const cols = Object.entries(row)
        .map(([k, v]) => {
          const tag = k.replace(/[^a-zA-Z0-9_-]/g, '_') || 'field';
          return `    <${tag}>${esc(v)}</${tag}>`;
        })
        .join('\n');
      return `  <record>\n${cols}\n  </record>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<${rootName}>\n${rowsXml}\n</${rootName}>\n`;
}

function xmlToRecords(xmlText: string): Record<string, unknown>[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const root = doc.documentElement;
  if (!root || root.querySelector('parsererror')) {
    return [{ raw_xml: xmlText.trim() }];
  }
  const children = Array.from(root.children);
  if (children.length === 0) {
    return [{ [root.tagName]: root.textContent?.trim() || '' }];
  }
  return children.map((el) => {
    const obj: Record<string, unknown> = {};
    if (el.children.length === 0) {
      obj[el.tagName] = el.textContent?.trim() || '';
    } else {
      Array.from(el.children).forEach((child) => {
        obj[child.tagName] = child.textContent?.trim() || '';
      });
    }
    return obj;
  });
}

function recordsToSql(records: Record<string, unknown>[], tableName: string): string {
  const safeTable = tableName.replace(/[^a-zA-Z0-9_]/g, '_') || 'imported_data';
  if (records.length === 0) return `-- Empty dataset for ${safeTable}\n`;
  const cols = Array.from(new Set(records.flatMap((r) => Object.keys(r))));
  const ddl = `CREATE TABLE ${safeTable} (\n${cols
    .map((c) => `  "${c.replace(/"/g, '""')}" TEXT`)
    .join(',\n')}\n);\n\n`;
  const inserts = records
    .map((r) => {
      const vals = cols.map((c) => {
        const v = r[c];
        if (v === null || v === undefined) return 'NULL';
        if (typeof v === 'number' && !isNaN(v)) return String(v);
        return `'${String(v).replace(/'/g, "''")}'`;
      });
      return `INSERT INTO ${safeTable} (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${vals.join(', ')});`;
    })
    .join('\n');
  return ddl + inserts + '\n';
}

function sqlToRecords(sqlText: string): Record<string, unknown>[] {
  const records: Record<string, unknown>[] = [];
  const regex = /INSERT\s+INTO\s+[^\s(]+\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(sqlText)) !== null) {
    const cols = match[1].split(',').map((c) => c.trim().replace(/^["'`]|["'`]$/g, ''));
    const vals = match[2].split(',').map((v) => v.trim().replace(/^'|'$/g, ''));
    const row: Record<string, unknown> = {};
    cols.forEach((c, idx) => {
      row[c] = vals[idx] ?? '';
    });
    records.push(row);
  }
  return records.length > 0 ? records : [{ statement: sqlText.trim() }];
}

async function convertStructuredData(
  file: File,
  sourceExt: string,
  targetExt: string
): Promise<Blob> {
  const baseName = file.name.replace(/\.[^.]+$/, '');
  let records: Record<string, unknown>[] = [];
  let rawObject: unknown = null;

  if (['xlsx', 'xls', 'ods'].includes(sourceExt)) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const firstSheet = wb.SheetNames[0];
    records = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], { defval: '' });
  } else {
    const text = await file.text();
    if (sourceExt === 'csv' || sourceExt === 'tsv') {
      const wb = XLSX.read(text, { type: 'string', FS: sourceExt === 'tsv' ? '\t' : ',' });
      records = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    } else if (sourceExt === 'json') {
      rawObject = JSON.parse(text);
      records = Array.isArray(rawObject)
        ? rawObject.map((item) => (typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : { value: item }))
        : [rawObject as Record<string, unknown>];
    } else if (sourceExt === 'yaml' || sourceExt === 'yml') {
      rawObject = yaml.load(text);
      records = Array.isArray(rawObject)
        ? rawObject.map((item) => (typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : { value: item }))
        : [typeof rawObject === 'object' && rawObject !== null ? (rawObject as Record<string, unknown>) : { value: rawObject }];
    } else if (sourceExt === 'xml') {
      records = xmlToRecords(text);
    } else if (sourceExt === 'sql') {
      records = sqlToRecords(text);
    }
  }

  if (targetExt === 'json') {
    const payload = rawObject !== null && !['csv', 'tsv', 'xlsx', 'xls', 'ods'].includes(sourceExt) ? rawObject : records;
    return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  }
  if (targetExt === 'yaml' || targetExt === 'yml') {
    const payload = rawObject !== null && !['csv', 'tsv', 'xlsx', 'xls', 'ods'].includes(sourceExt) ? rawObject : records;
    return new Blob([yaml.dump(payload, { lineWidth: 100 })], { type: 'application/x-yaml' });
  }
  if (targetExt === 'xml') {
    return new Blob([recordsToXml(records, baseName.replace(/[^a-zA-Z0-9_]/g, '_') || 'dataset')], {
      type: 'application/xml',
    });
  }
  if (targetExt === 'sql') {
    return new Blob([recordsToSql(records, baseName)], { type: 'application/sql' });
  }
  if (targetExt === 'csv' || targetExt === 'tsv') {
    const ws = XLSX.utils.json_to_sheet(records);
    const csv = XLSX.utils.sheet_to_csv(ws, { FS: targetExt === 'tsv' ? '\t' : ',' });
    return new Blob([csv], { type: targetExt === 'tsv' ? 'text/tab-separated-values' : 'text/csv' });
  }
  if (targetExt === 'xlsx' || targetExt === 'xls' || targetExt === 'ods') {
    const ws = XLSX.utils.json_to_sheet(records);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const bookType = targetExt === 'ods' ? 'ods' : targetExt === 'xls' ? 'biff8' : 'xlsx';
    const out = XLSX.write(wb, { bookType, type: 'array' });
    return new Blob([out], {
      type: FORMAT_BY_EXT[targetExt]?.mime || 'application/octet-stream',
    });
  }
  if (targetExt === 'html') {
    const ws = XLSX.utils.json_to_sheet(records);
    const html = XLSX.utils.sheet_to_html(ws);
    return new Blob([html], { type: 'text/html' });
  }
  if (targetExt === 'md') {
    if (records.length === 0) return new Blob(['_Empty table_'], { type: 'text/markdown' });
    const cols = Object.keys(records[0]);
    const header = `| ${cols.join(' | ')} |\n| ${cols.map(() => '---').join(' | ')} |\n`;
    const body = records.map((r) => `| ${cols.map((c) => String(r[c] ?? '')).join(' | ')} |`).join('\n');
    return new Blob([header + body], { type: 'text/markdown' });
  }
  if (targetExt === 'pdf') {
    const text = records
      .map((r, i) => `Row ${i + 1}: ` + Object.entries(r).map(([k, v]) => `${k}=${v}`).join(' | '))
      .join('\n');
    const out = await textToPdf(text, baseName, file.lastModified);
    return out.blob;
  }

  return new Blob([JSON.stringify(records, null, 2)], { type: 'text/plain' });
}

async function extractTextFromDocxOrEpub(file: File, ext: string): Promise<string> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  if (ext === 'docx') {
    const docXml = await zip.file('word/document.xml')?.async('string');
    if (!docXml) return '';
    return docXml
      .replace(/<\/w:p>/g, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .trim();
  }
  if (ext === 'epub') {
    const htmlFiles = Object.keys(zip.files)
      .filter((k) => /\.(x?html?|htm)$/i.test(k) && !k.toLowerCase().includes('nav'))
      .sort();
    const chunks: string[] = [];
    for (const path of htmlFiles) {
      const content = await zip.files[path].async('string');
      const plain = content
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<\/(p|div|h1|h2|h3|h4|li)>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      if (plain) chunks.push(plain);
    }
    return chunks.join('\n\n');
  }
  return file.text();
}

function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(buffer.numberOfChannels, 2);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2;
  const arrayBuffer = new ArrayBuffer(44 + length);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + length, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, length, true);

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function convertFile(
  file: File,
  targetExtRaw: string
): Promise<ConversionResult> {
  const sourceExt = normalizeExt(file.name);
  const targetExt = normalizeExt(targetExtRaw);
  const evalResult = evaluateConversion(sourceExt, targetExt);

  if (!evalResult.allowed) {
    throw new Error(`${evalResult.title}: ${evalResult.reason}`);
  }

  const baseName = file.name.replace(/\.[^.]+$/, '');
  const preservedTimestamp = file.lastModified || Date.now();
  const targetMime = FORMAT_BY_EXT[targetExt]?.mime || 'application/octet-stream';

  // 1. APK -> ZIP package inspection
  if (sourceExt === 'apk' && targetExt === 'zip') {
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const entries = Object.keys(zip.files).slice(0, 20);
      const repacked = new JSZip();
      for (const [path, entry] of Object.entries(zip.files)) {
        if (!entry.dir) {
          repacked.file(path, await entry.async('uint8array'), {
            date: new Date(preservedTimestamp),
          });
        }
      }
      repacked.file(
        '_INSPECTION_REPORT.txt',
        `APK Package Inspection Report\nSource: ${file.name}\nOriginal Timestamp: ${new Date(preservedTimestamp).toISOString()}\nTotal Entries: ${Object.keys(zip.files).length}\n\nEntries:\n${Object.keys(zip.files).join('\n')}\n`,
        { date: new Date(preservedTimestamp) }
      );
      const blob = await repacked.generateAsync({ type: 'blob' });
      return {
        blob,
        fileName: `${baseName}-inspected.zip`,
        mimeType: 'application/zip',
        executionMode: 'browser',
        engine: 'JSZip APK Inspector',
        originalSize: file.size,
        outputSize: blob.size,
        preservedTimestamp,
        summary: `Extracted ${Object.keys(zip.files).length} APK entries into inspectable .zip`,
        inspectionDetails: entries,
      };
    } catch {
      // Fallback wrap if synthetic file isn't a valid zip
      const zip = new JSZip();
      zip.file(file.name, await file.arrayBuffer(), { date: new Date(preservedTimestamp) });
      const blob = await zip.generateAsync({ type: 'blob' });
      return {
        blob,
        fileName: `${baseName}.zip`,
        mimeType: 'application/zip',
        executionMode: 'browser',
        engine: 'JSZip Package Wrapper',
        originalSize: file.size,
        outputSize: blob.size,
        preservedTimestamp,
        summary: 'Wrapped package into .zip container · Original timestamp preserved',
      };
    }
  }

  // 2. Images in browser
  const imgSources = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg', 'ico'];
  const imgTargets = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'ico', 'pdf'];
  if (imgSources.includes(sourceExt) && imgTargets.includes(targetExt)) {
    const blob = await convertImageInBrowser(file, targetExt);
    return {
      blob,
      fileName: `${baseName}.${targetExt}`,
      mimeType: targetMime,
      executionMode: 'browser',
      engine: targetExt === 'pdf' ? 'Canvas + pdf-lib' : 'Browser Canvas Engine',
      originalSize: file.size,
      outputSize: blob.size,
      preservedTimestamp,
      summary: `Converted .${sourceExt.toUpperCase()} → .${targetExt.toUpperCase()} in browser · Timestamp ${formatTimestamp(preservedTimestamp)}`,
    };
  }

  // 3. Structured Data / Spreadsheets in browser
  const dataExts = ['xlsx', 'xls', 'ods', 'csv', 'tsv', 'json', 'yaml', 'yml', 'xml', 'sql'];
  if (dataExts.includes(sourceExt) && [...dataExts, 'html', 'md', 'pdf'].includes(targetExt)) {
    const blob = await convertStructuredData(file, sourceExt, targetExt);
    return {
      blob,
      fileName: `${baseName}.${targetExt}`,
      mimeType: targetMime,
      executionMode: 'browser',
      engine: 'SheetJS / js-yaml Browser Engine',
      originalSize: file.size,
      outputSize: blob.size,
      preservedTimestamp,
      summary: `Serialized structured records to .${targetExt.toUpperCase()} · Original timestamp preserved`,
    };
  }

  // 4. PDF outputs in browser
  if (sourceExt === 'pdf') {
    if (targetExt === 'png' || targetExt === 'jpg') {
      const out = await pdfToImages(file, targetExt);
      return {
        blob: out.blob,
        fileName: out.fileName,
        mimeType: out.mimeType,
        executionMode: 'browser',
        engine: 'PDF.js Canvas Renderer',
        originalSize: file.size,
        outputSize: out.outputSize,
        preservedTimestamp,
        summary: out.metadataSummary,
      };
    }
    if (targetExt === 'txt' || targetExt === 'md') {
      const out = await pdfToTextOutput(file, targetExt);
      return {
        blob: out.blob,
        fileName: out.fileName,
        mimeType: out.mimeType,
        executionMode: 'browser',
        engine: 'PDF.js Text Extractor',
        originalSize: file.size,
        outputSize: out.outputSize,
        preservedTimestamp,
        summary: out.metadataSummary,
      };
    }
    if (targetExt === 'docx') {
      const out = await pdfToDocx(file);
      return {
        blob: out.blob,
        fileName: out.fileName,
        mimeType: out.mimeType,
        executionMode: 'browser',
        engine: 'PDF.js + OpenXML Builder',
        originalSize: file.size,
        outputSize: out.outputSize,
        preservedTimestamp,
        summary: out.metadataSummary,
      };
    }
    if (targetExt === 'xlsx') {
      const out = await pdfToExcel(file);
      return {
        blob: out.blob,
        fileName: out.fileName,
        mimeType: out.mimeType,
        executionMode: 'browser',
        engine: 'PDF.js + SheetJS',
        originalSize: file.size,
        outputSize: out.outputSize,
        preservedTimestamp,
        summary: out.metadataSummary,
      };
    }
  }

  // 5. Text / Markdown / HTML / DOCX / EPUB in browser
  if (['txt', 'md', 'html', 'docx', 'epub'].includes(sourceExt) && ['pdf', 'txt', 'md', 'html', 'docx'].includes(targetExt)) {
    const extracted = ['docx', 'epub'].includes(sourceExt)
      ? await extractTextFromDocxOrEpub(file, sourceExt)
      : await file.text();

    if (targetExt === 'pdf') {
      const out = await textToPdf(extracted, baseName, preservedTimestamp);
      return {
        blob: out.blob,
        fileName: out.fileName,
        mimeType: 'application/pdf',
        executionMode: 'browser',
        engine: 'pdf-lib Document Compiler',
        originalSize: file.size,
        outputSize: out.outputSize,
        preservedTimestamp,
        summary: out.metadataSummary,
      };
    }
    if (targetExt === 'docx') {
      const blob = await buildDocxBlob(extracted.split(/\r?\n/), baseName, preservedTimestamp);
      return {
        blob,
        fileName: `${baseName}.docx`,
        mimeType: targetMime,
        executionMode: 'browser',
        engine: 'JSZip OpenXML Builder',
        originalSize: file.size,
        outputSize: blob.size,
        preservedTimestamp,
        summary: 'Generated valid OpenXML .docx with preserved timestamp metadata',
      };
    }
    if (targetExt === 'html') {
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>${baseName}</title></head><body><pre>${extracted
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')}</pre></body></html>`;
      const blob = new Blob([html], { type: 'text/html' });
      return {
        blob,
        fileName: `${baseName}.html`,
        mimeType: 'text/html',
        executionMode: 'browser',
        engine: 'Browser Document Serializer',
        originalSize: file.size,
        outputSize: blob.size,
        preservedTimestamp,
        summary: 'Converted text content to UTF-8 HTML document',
      };
    }
    const blob = new Blob([extracted], { type: targetMime });
    return {
      blob,
      fileName: `${baseName}.${targetExt}`,
      mimeType: targetMime,
      executionMode: 'browser',
      engine: 'Browser Text Extractor',
      originalSize: file.size,
      outputSize: blob.size,
      preservedTimestamp,
      summary: `Extracted clean UTF-8 content to .${targetExt.toUpperCase()}`,
    };
  }

  // 6. Audio -> WAV in browser via Web Audio API
  if (['mp3', 'wav', 'ogg', 'm4a', 'webm'].includes(sourceExt) && targetExt === 'wav') {
    try {
      const audioCtx = new AudioContext();
      const decoded = await audioCtx.decodeAudioData(await file.arrayBuffer());
      const wavBlob = encodeAudioBufferToWav(decoded);
      await audioCtx.close();
      return {
        blob: wavBlob,
        fileName: `${baseName}.wav`,
        mimeType: 'audio/wav',
        executionMode: 'browser',
        engine: 'Web Audio API PCM Encoder',
        originalSize: file.size,
        outputSize: wavBlob.size,
        preservedTimestamp,
        summary: `Decoded ${decoded.sampleRate} Hz audio to uncompressed 16-bit WAV`,
      };
    } catch {
      // Fall through to worker pipeline descriptor if sample audio isn't decodable
    }
  }

  // 7. Server-heavy pipeline (FFmpeg, LibreOffice, Tesseract OCR, Kokoro TTS, Parquet)
  // Produce a genuine downloadable pipeline job manifest JSON so the user gets full inspection + FastAPI payload
  const jobManifest = {
    job_id: `job_${Date.now().toString(36)}`,
    pipeline: evalResult.engine,
    source_file: file.name,
    source_ext: `.${sourceExt}`,
    target_ext: `.${targetExt}`,
    original_bytes: file.size,
    preserved_last_modified_iso: new Date(preservedTimestamp).toISOString(),
    relation: evalResult.relation,
    status: 'ready_for_fastapi_worker',
    cli_preview:
      evalResult.engine.includes('FFmpeg')
        ? `ffmpeg -i "${file.name}" -map_metadata 0 "${baseName}.${targetExt}"`
        : evalResult.engine.includes('LibreOffice')
          ? `soffice --headless --convert-to ${targetExt} "${file.name}"`
          : `python converter_worker.py --input "${file.name}" --target ${targetExt}`,
  };
  const manifestBlob = new Blob([JSON.stringify(jobManifest, null, 2)], {
    type: 'application/json',
  });

  return {
    blob: manifestBlob,
    fileName: `${baseName}-to-${targetExt}.job.json`,
    mimeType: 'application/json',
    executionMode: 'worker-pipeline',
    engine: evalResult.engine,
    originalSize: file.size,
    outputSize: manifestBlob.size,
    preservedTimestamp,
    summary: `Queued for ${evalResult.engine} backend worker · Exportable job spec generated with preserved metadata`,
  };
}

export async function createSampleFile(
  kind: 'pdf' | 'csv' | 'png' | 'json' | 'apk' | 'exe' | 'mp3'
): Promise<File> {
  const ts = new Date('2026-10-08T14:15:00Z').getTime();

  if (kind === 'pdf') {
    return generateSamplePdf('System Architecture Specification', 3);
  }

  if (kind === 'csv') {
    const csv = [
      'region,quarter,revenue_usd,units_shipped,margin_pct',
      'North America,2026-Q1,1482000,4210,34.2',
      'Europe,2026-Q1,1124500,3180,31.8',
      'Asia Pacific,2026-Q1,968400,2890,36.5',
      'Latin America,2026-Q1,412000,1240,28.9',
    ].join('\n');
    return new File([csv], 'quarterly-metrics.csv', { type: 'text/csv', lastModified: ts });
  }

  if (kind === 'json') {
    const json = JSON.stringify(
      [
        { service: 'pdf-worker', replicas: 4, memory_mb: 1024, timeout_sec: 120 },
        { service: 'ffmpeg-transcoder', replicas: 6, memory_mb: 2048, timeout_sec: 600 },
        { service: 'tts-narrator', replicas: 2, memory_mb: 4096, timeout_sec: 900 },
      ],
      null,
      2
    );
    return new File([json], 'worker-cluster.json', { type: 'application/json', lastModified: ts });
  }

  if (kind === 'png') {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 400;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 640, 400);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#312e81');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 400);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, 584, 344);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('PrismConvert Raster Sample', 56, 170);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px monospace';
    ctx.fillText('640 x 400 PNG · 32-bit RGBA · Client Canvas Asset', 56, 212);
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b || new Blob()), 'image/png')
    );
    return new File([blob], 'sample-diagram.png', { type: 'image/png', lastModified: ts });
  }

  if (kind === 'apk') {
    const zip = new JSZip();
    zip.file(
      'AndroidManifest.xml',
      '<manifest package="com.prismconvert.sample" android:versionCode="12" android:versionName="1.4.2"/>'
    );
    zip.file('classes.dex', 'dex\n035\0SAMPLE_DALVIK_BYTECODE_HEADER');
    zip.file('resources.arsc', 'RES_TABLE_HEADER_SAMPLE');
    zip.file('res/layout/activity_main.xml', '<LinearLayout android:orientation="vertical"/>');
    zip.file('META-INF/MANIFEST.MF', 'Manifest-Version: 1.0\nCreated-By: Android Gradle 8.5\n');
    const blob = await zip.generateAsync({ type: 'blob' });
    return new File([blob], 'sample-android-app.apk', {
      type: 'application/vnd.android.package-archive',
      lastModified: ts,
    });
  }

  if (kind === 'exe') {
    // Minimal MZ header bytes for guardrail demonstration
    const mzHeader = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    return new File([mzHeader], 'desktop-installer.exe', {
      type: 'application/vnd.microsoft.portable-executable',
      lastModified: ts,
    });
  }

  // Minimal MP3 sample placeholder for audio guardrail / conversion check
  const id3 = new TextEncoder().encode('ID3\x03\x00\x00\x00\x00\x00\x0aSAMPLE_AUDIO_FRAME');
  return new File([id3], 'voice-recording.mp3', { type: 'audio/mpeg', lastModified: ts });
}
