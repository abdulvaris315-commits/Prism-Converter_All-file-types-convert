import JSZip from 'jszip';
import { extractPdfTextPages } from './pdfEngine';
import { normalizeExt } from './conversionMatrix';

export interface AudiobookChapter {
  id: string;
  index: number;
  title: string;
  content: string;
  wordCount: number;
}

export interface CleaningOptions {
  stripPageNumbers: boolean;
  stripHeadersFooters: boolean;
  normalizeLineBreaks: boolean;
}

export interface VoicePreset {
  id: string;
  label: string;
  description: string;
  langHint: string;
  pitch: number;
  rateMultiplier: number;
}

export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: 'neutral-us',
    label: 'Neutral Narrator (US)',
    description: 'Balanced studio cadence for non-fiction and essays',
    langHint: 'en-US',
    pitch: 1.0,
    rateMultiplier: 1.0,
  },
  {
    id: 'warm-uk',
    label: 'Warm Storyteller (UK)',
    description: 'Measured British pacing suited to literary chapters',
    langHint: 'en-GB',
    pitch: 0.94,
    rateMultiplier: 0.96,
  },
  {
    id: 'crisp-tech',
    label: 'Crisp Technical (US)',
    description: 'Clear articulation for manuals, specs, and reports',
    langHint: 'en-US',
    pitch: 1.04,
    rateMultiplier: 1.05,
  },
  {
    id: 'editorial-au',
    label: 'Calm Editorial (AU)',
    description: 'Relaxed long-form narration for extended listening',
    langHint: 'en-AU',
    pitch: 0.98,
    rateMultiplier: 0.98,
  },
];

export const SAMPLE_BOOK_RAW = `THE CRAFT OF DIGITAL ARCHIVES — RUNNING HEADER
Page 1

Chapter 1: The Architecture of Readable Text

Every printed book carries structural artifacts designed for the eye rather than the ear. Page numbers sit quietly in the lower margin, running headers repeat the title across hundreds of spreads, and hyphenated words break cleanly across narrow columns.

When a document enters an audiobook pipeline, those visual markers become spoken noise unless stripped prior to synthesis. A clean extraction layer identifies repeating margin lines, rejoins hyphenated line wraps, and isolates chapter headings so listeners hear uninterrupted prose.

THE CRAFT OF DIGITAL ARCHIVES — RUNNING HEADER
- 2 -

Chapter 2: Rhythm, Pauses, and Chapter Markers

Human narration relies on micro-pauses between paragraphs and deliberate breath gaps before new sections. Rather than exporting a single monolithic audio stream, structured M4B containers embed chapter offsets, cover artwork, and title metadata directly inside the MPEG-4 atom tree.

Listeners can jump directly to Chapter 2, resume at the exact second they paused, and archive the file with its original publication date intact.

THE CRAFT OF DIGITAL ARCHIVES — RUNNING HEADER
Page 3

Chapter 3: Local Preview and Production Export

Immediate browser speech synthesis lets editors verify pronunciation, pacing, and chapter boundaries in seconds. Once the cleaned transcript is approved, the production worker renders studio-grade MP3 or chaptered M4B tracks using neural TTS models and normalizes loudness to minus sixteen LUFS.
`;

export async function extractSourceTextForAudiobook(file: File): Promise<string> {
  const ext = normalizeExt(file.name);

  if (ext === 'pdf') {
    const pages = await extractPdfTextPages(file);
    return pages.map((p, idx) => `Page ${idx + 1}\n${p}`).join('\n\n');
  }

  if (ext === 'docx') {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const xml = await zip.file('word/document.xml')?.async('string');
    if (!xml) return '';
    return xml
      .replace(/<\/w:p>/g, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .trim();
  }

  if (ext === 'epub') {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const htmlPaths = Object.keys(zip.files)
      .filter((p) => /\.(x?html?|htm)$/i.test(p) && !p.toLowerCase().includes('nav'))
      .sort();
    const parts: string[] = [];
    for (const path of htmlPaths) {
      const raw = await zip.files[path].async('string');
      const stripped = raw
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<\/(p|div|h1|h2|h3|h4|li)>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .trim();
      if (stripped) parts.push(stripped);
    }
    return parts.join('\n\n');
  }

  return file.text();
}

export function cleanAndSplitChapters(
  rawText: string,
  options: CleaningOptions
): { cleanedText: string; chapters: AudiobookChapter[]; removedLinesCount: number } {
  const rawLines = rawText.split(/\r?\n/);

  // Detect repeated running headers/footers (lines appearing >= 2 times and short)
  const lineFreq = new Map<string, number>();
  for (const l of rawLines) {
    const trimmed = l.trim();
    if (trimmed.length >= 4 && trimmed.length <= 85) {
      lineFreq.set(trimmed, (lineFreq.get(trimmed) || 0) + 1);
    }
  }

  let removedLinesCount = 0;
  const filteredLines: string[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();

    if (options.stripPageNumbers) {
      if (
        /^page\s+\d+(\s+of\s+\d+)?$/i.test(trimmed) ||
        /^-\s*\d+\s*-$/.test(trimmed) ||
        /^\[\s*\d+\s*\]$/.test(trimmed) ||
        /^\d{1,4}$/.test(trimmed)
      ) {
        removedLinesCount++;
        continue;
      }
    }

    if (options.stripHeadersFooters) {
      const freq = lineFreq.get(trimmed) || 0;
      const isChapterHeader = /^(chapter|part|section)\s+[0-9ivx]+/i.test(trimmed);
      if (freq >= 2 && !isChapterHeader && trimmed.length > 0) {
        removedLinesCount++;
        continue;
      }
    }

    filteredLines.push(rawLine);
  }

  let cleaned = filteredLines.join('\n');

  if (options.normalizeLineBreaks) {
    // Rejoin hyphenated wraps and collapse excessive blank lines
    cleaned = cleaned
      .replace(/(\w)-\n(\w)/g, '$1$2')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  // Split into chapters via Chapter/Part headings or markdown headings
  const chapterPattern = /^(?:(?:chapter|part|section)\s+(?:\d+|[ivxlcdm]+)\b[^\n]*|#{1,2}\s+[^\n]+)$/gim;
  const matches = Array.from(cleaned.matchAll(chapterPattern));

  const chapters: AudiobookChapter[] = [];

  if (matches.length === 0) {
    const body = cleaned.trim();
    const words = body ? body.split(/\s+/).length : 0;
    if (body) {
      chapters.push({
        id: 'ch-1',
        index: 1,
        title: 'Chapter 1: Full Document',
        content: body,
        wordCount: words,
      });
    }
  } else {
    // Optional preface before first chapter
    const firstIndex = matches[0].index ?? 0;
    const preface = cleaned.slice(0, firstIndex).trim();
    if (preface.length > 40) {
      chapters.push({
        id: 'ch-preface',
        index: 0,
        title: 'Front Matter / Introduction',
        content: preface,
        wordCount: preface.split(/\s+/).length,
      });
    }

    matches.forEach((m, i) => {
      const start = m.index ?? 0;
      const heading = m[0].replace(/^#+\s*/, '').trim();
      const end = i + 1 < matches.length ? (matches[i + 1].index ?? cleaned.length) : cleaned.length;
      const body = cleaned.slice(start + m[0].length, end).trim();
      const wordCount = body ? body.split(/\s+/).length : 0;
      chapters.push({
        id: `ch-${i + 1}`,
        index: chapters.length + 1,
        title: heading,
        content: body || heading,
        wordCount,
      });
    });
  }

  return { cleanedText: cleaned, chapters, removedLinesCount };
}

export function estimateChapterSeconds(wordCount: number, speed: number, paragraphPauseSec: number, paragraphs: number): number {
  const baseWordsPerMinute = 155;
  const speechSec = (wordCount / (baseWordsPerMinute * speed)) * 60;
  const pauseSec = Math.max(0, paragraphs - 1) * paragraphPauseSec;
  return Math.max(2, Math.round(speechSec + pauseSec));
}

export function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function estimateAudioBytes(totalSeconds: number, format: 'mp3-chapters' | 'mp3-single' | 'm4b'): number {
  // 96 kbps for M4B AAC, 128 kbps for MP3
  const kbps = format === 'm4b' ? 96 : 128;
  return Math.round((kbps * 1000 * totalSeconds) / 8);
}

export function selectBrowserVoice(voices: SpeechSynthesisVoice[], preset: VoicePreset): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const exactLang = voices.filter((v) => v.lang.toLowerCase().startsWith(preset.langHint.toLowerCase()));
  if (exactLang.length > 0) {
    const preferred = exactLang.find((v) => /natural|samantha|daniel|karen|google|enhanced|aria/i.test(v.name));
    return preferred || exactLang[0];
  }
  const english = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  return english || voices[0];
}

function createChapterChimeWav(durationSec = 1.6): Blob {
  const sampleRate = 22050;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(buffer);
  const writeStr = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalSamples * 2, true);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const env = Math.exp(-t * 3.2) * Math.min(1, t * 40);
    const val = (Math.sin(2 * Math.PI * 523.25 * t) * 0.5 + Math.sin(2 * Math.PI * 659.25 * t) * 0.35) * env * 0.3;
    view.setInt16(44 + i * 2, Math.round(val * 32767), true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export async function exportAudiobookPackage(params: {
  bookTitle: string;
  chapters: AudiobookChapter[];
  preset: VoicePreset;
  speed: number;
  paragraphPause: number;
  outputFormat: 'mp3-chapters' | 'mp3-single' | 'm4b';
  originalTimestamp: number;
}): Promise<{ blob: Blob; fileName: string }> {
  const { bookTitle, chapters, preset, speed, paragraphPause, outputFormat, originalTimestamp } = params;
  const zip = new JSZip();
  const date = new Date(originalTimestamp || Date.now());
  const safeTitle = bookTitle.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase() || 'audiobook';

  let cursorMs = 0;
  const ffmetaLines: string[] = [
    ';FFMETADATA1',
    `title=${bookTitle}`,
    `artist=${preset.label}`,
    `comment=Exported via PrismConvert Audiobook Studio (${outputFormat})`,
    `date=${date.getFullYear()}`,
    '',
  ];

  const manifestChapters = chapters.map((ch, idx) => {
    const paragraphs = ch.content.split(/\n+/).filter(Boolean).length;
    const durSec = estimateChapterSeconds(ch.wordCount, speed, paragraphPause, paragraphs);
    const startMs = cursorMs;
    const endMs = cursorMs + durSec * 1000;
    cursorMs = endMs;

    ffmetaLines.push('[CHAPTER]');
    ffmetaLines.push('TIMEBASE=1/1000');
    ffmetaLines.push(`START=${startMs}`);
    ffmetaLines.push(`END=${endMs}`);
    ffmetaLines.push(`title=${ch.title}`);
    ffmetaLines.push('');

    zip.file(
      `chapters/${String(idx + 1).padStart(2, '0')}-${ch.title.slice(0, 32).replace(/[^a-zA-Z0-9_-]/g, '_')}.txt`,
      `${ch.title}\n\n${ch.content}\n`,
      { date }
    );

    return {
      index: idx + 1,
      title: ch.title,
      wordCount: ch.wordCount,
      startMs,
      endMs,
      durationSec: durSec,
    };
  });

  zip.file('chapters.ffmetadata', ffmetaLines.join('\n'), { date });
  zip.file('chapter-chime-preview.wav', createChapterChimeWav(), { date });
  zip.file(
    'audiobook_manifest.json',
    JSON.stringify(
      {
        title: bookTitle,
        voicePreset: preset.label,
        playbackSpeed: `${speed}x`,
        paragraphPauseSec: paragraphPause,
        targetContainer: outputFormat,
        preservedTimestamp: date.toISOString(),
        totalDurationSec: Math.round(cursorMs / 1000),
        chapters: manifestChapters,
      },
      null,
      2
    ),
    { date }
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  return {
    blob,
    fileName: `${safeTitle}-${outputFormat}-studio-bundle.zip`,
  };
}
