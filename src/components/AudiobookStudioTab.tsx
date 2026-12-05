import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Upload,
  Play,
  Pause,
  Square,
  SkipForward,
  BookOpen,
  Volume2,
  CheckCircle2,
} from 'lucide-react';
import {
  VOICE_PRESETS,
  SAMPLE_BOOK_RAW,
  extractSourceTextForAudiobook,
  cleanAndSplitChapters,
  estimateChapterSeconds,
  formatDuration,
  estimateAudioBytes,
  selectBrowserVoice,
  exportAudiobookPackage,
  CleaningOptions,
} from '../lib/audiobookEngine';
import { formatBytes, formatTimestamp } from '../lib/conversionMatrix';
import { triggerDownload } from '../lib/fileConverters';
import { LiveActionButton, LiveDownloadButton } from './LiveActionButton';

interface AudiobookStudioTabProps {
  incomingFile?: File | null;
  onConsumeIncomingFile: () => void;
}

export const AudiobookStudioTab: React.FC<AudiobookStudioTabProps> = ({
  incomingFile,
  onConsumeIncomingFile,
}) => {
  const [bookTitle, setBookTitle] = useState('The Craft of Digital Archives');
  const [rawText, setRawText] = useState(SAMPLE_BOOK_RAW);
  const [sourceTimestamp, setSourceTimestamp] = useState<number>(Date.now());
  const [sourceInfo, setSourceInfo] = useState('Sample chapter text loaded');

  const [cleaning, setCleaning] = useState<CleaningOptions>({
    stripPageNumbers: true,
    stripHeadersFooters: true,
    normalizeLineBreaks: true,
  });

  const [presetId, setPresetId] = useState(VOICE_PRESETS[0].id);
  const [speed, setSpeed] = useState(1.0);
  const [paragraphPause, setParagraphPause] = useState(0.6);
  const [outputFormat, setOutputFormat] = useState<'m4b' | 'mp3-chapters' | 'mp3-single'>('m4b');

  const [selectedChapterIdx, setSelectedChapterIdx] = useState(0);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [ttsState, setTtsState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [activeSentence, setActiveSentence] = useState<string>('');
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportReady, setExportReady] = useState<{ blob: Blob; fileName: string } | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => setAvailableVoices(window.speechSynthesis.getVoices());
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => window.speechSynthesis.cancel();
  }, []);

  useEffect(() => {
    if (!incomingFile) return;
    void handleFileUpload(incomingFile);
    onConsumeIncomingFile();
  }, [incomingFile]);

  const handleFileUpload = async (file: File) => {
    setExtractError(null);
    setIsExtracting(true);
    stopSpeech();
    try {
      const text = await extractSourceTextForAudiobook(file);
      if (!text.trim()) {
        setExtractError('No readable text found in this file. Try a text-based PDF, EPUB, Word, or TXT file.');
      } else {
        setRawText(text);
        setBookTitle(file.name.replace(/\.[^.]+$/, ''));
        setSourceTimestamp(file.lastModified || Date.now());
        setSourceInfo(`${file.name} · ${formatBytes(file.size)} · ${formatTimestamp(file.lastModified)}`);
        setSelectedChapterIdx(0);
        setExportReady(null);
      }
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'Could not read this book file.');
    } finally {
      setIsExtracting(false);
    }
  };

  const { chapters, removedLinesCount } = useMemo(
    () => cleanAndSplitChapters(rawText, cleaning),
    [rawText, cleaning]
  );

  const activeChapter = chapters[Math.min(selectedChapterIdx, Math.max(0, chapters.length - 1))];
  const activePreset = VOICE_PRESETS.find((v) => v.id === presetId) || VOICE_PRESETS[0];

  const metrics = useMemo(() => {
    let totalWords = 0;
    let totalSeconds = 0;
    chapters.forEach((ch) => {
      totalWords += ch.wordCount;
      const paragraphs = ch.content.split(/\n+/).filter(Boolean).length;
      totalSeconds += estimateChapterSeconds(ch.wordCount, speed, paragraphPause, paragraphs);
    });
    const estBytes = estimateAudioBytes(totalSeconds, outputFormat);
    return { totalWords, totalSeconds, estBytes };
  }, [chapters, speed, paragraphPause, outputFormat]);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTtsState('idle');
    setActiveSentence('');
  };

  const playChapter = (chapterIndex: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const target = chapters[chapterIndex];
    if (!target) return;

    window.speechSynthesis.cancel();
    setSelectedChapterIdx(chapterIndex);

    const speakText = `${target.title}. ${target.content}`;
    const utterance = new SpeechSynthesisUtterance(speakText);
    const chosenVoice = selectBrowserVoice(availableVoices, activePreset);
    if (chosenVoice) utterance.voice = chosenVoice;
    utterance.rate = Math.min(2.0, Math.max(0.5, speed * activePreset.rateMultiplier));
    utterance.pitch = activePreset.pitch;

    utterance.onstart = () => {
      setTtsState('playing');
      setActiveSentence(target.title);
    };
    utterance.onboundary = (event) => {
      if (typeof event.charIndex === 'number') {
        const slice = speakText.slice(event.charIndex, event.charIndex + 84).trim();
        if (slice) setActiveSentence(slice);
      }
    };
    utterance.onend = () => {
      if (chapterIndex + 1 < chapters.length) {
        playChapter(chapterIndex + 1);
      } else {
        setTtsState('idle');
        setActiveSentence('');
      }
    };
    utterance.onerror = () => {
      setTtsState('idle');
      setActiveSentence('');
    };

    window.speechSynthesis.speak(utterance);
  };

  const togglePlayPause = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (ttsState === 'playing') {
      window.speechSynthesis.pause();
      setTtsState('paused');
    } else if (ttsState === 'paused') {
      window.speechSynthesis.resume();
      setTtsState('playing');
    } else {
      playChapter(selectedChapterIdx);
    }
  };

  const handleExportAudiobook = async () => {
    if (chapters.length === 0) return;
    setIsExporting(true);
    setExportReady(null);
    setExportProgress(16);

    for (const pct of [42, 74, 95, 100]) {
      await new Promise((r) => setTimeout(r, 200));
      setExportProgress(pct);
    }

    const pkg = await exportAudiobookPackage({
      bookTitle,
      chapters,
      preset: activePreset,
      speed,
      paragraphPause,
      outputFormat,
      originalTimestamp: sourceTimestamp,
    });

    setExportReady(pkg);
    setIsExporting(false);
  };

  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 8 Cols: Book Input & Chapters */}
      <section className="lg:col-span-8 glass-surface rounded-3xl p-6 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Audiobook Studio
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Upload a PDF, EPUB, Word, or text file to split chapters, listen aloud, and save as an audiobook.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Choose Book File
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.epub,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileUpload(f);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1 border-y border-slate-200/75 py-2.5 tabular-nums">
          <span className="font-medium text-slate-800">{sourceInfo}</span>
          <span aria-hidden="true">·</span>
          <span>{chapters.length} chapters</span>
          <span aria-hidden="true">·</span>
          <span className="text-blue-700">
            {removedLinesCount} page number / header line{removedLinesCount !== 1 ? 's' : ''} cleaned
          </span>
        </div>

        {extractError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
            {extractError}
          </div>
        )}

        {/* Simple Cleaning Toggles */}
        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700">
          <span className="font-medium text-slate-500">Auto-clean text:</span>
          {(
            [
              ['stripPageNumbers', 'Remove page numbers'],
              ['stripHeadersFooters', 'Remove repeated headers'],
              ['normalizeLineBreaks', 'Fix broken line wraps'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={cleaning[key]}
                onChange={(e) =>
                  setCleaning((prev) => ({ ...prev, [key]: e.target.checked }))
                }
                className="rounded border-slate-300 accent-blue-600"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        {/* Chapters & Reader */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-4 space-y-2">
            <div className="text-xs font-semibold text-slate-700 mb-2">Chapters</div>
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {chapters.map((ch, idx) => {
                const paragraphs = ch.content.split(/\n+/).filter(Boolean).length;
                const dur = estimateChapterSeconds(ch.wordCount, speed, paragraphPause, paragraphs);
                const active = idx === selectedChapterIdx;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setSelectedChapterIdx(idx);
                      if (ttsState === 'playing') playChapter(idx);
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      active
                        ? 'bg-blue-50/90 border-blue-500 text-slate-900 shadow-2xs'
                        : 'bg-white/60 border-slate-200/80 text-slate-700 hover:bg-white'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{ch.title}</div>
                    <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                      {ch.wordCount} words · {formatDuration(dur)}
                    </div>
                  </button>
                );
              })}
              {chapters.length === 0 && (
                <p className="text-xs text-slate-500">Upload a file or paste text to split chapters.</p>
              )}
            </div>
          </div>

          <div className="md:col-span-8 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                {activeChapter ? activeChapter.title : 'Book Text'}
              </span>
              {isExtracting && <span className="text-blue-600">Reading file...</span>}
            </div>

            {activeChapter && (
              <div className="rounded-2xl bg-white/75 border border-slate-200/80 p-4 max-h-[210px] overflow-y-auto text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                {activeChapter.content}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="raw-book-input" className="text-xs font-medium text-slate-600 block">
                Edit or paste book text
              </label>
              <textarea
                id="raw-book-input"
                rows={4}
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  setExportReady(null);
                }}
                className="w-full rounded-2xl bg-white/80 border border-slate-200 p-3 text-xs text-slate-700 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Right 4 Cols: Voice, Live Preview & Save */}
      <aside className="lg:col-span-4 glass-surface rounded-3xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Voice & Save
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Listen right away or save your audiobook package.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ab-title" className="text-xs font-medium text-slate-700 block">
            Book Title
          </label>
          <input
            id="ab-title"
            type="text"
            value={bookTitle}
            onChange={(e) => setBookTitle(e.target.value)}
            className="w-full bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="voice-preset" className="text-xs font-medium text-slate-700 block">
            Narrator Voice
          </label>
          <select
            id="voice-preset"
            value={presetId}
            onChange={(e) => {
              setPresetId(e.target.value);
              if (ttsState !== 'idle') stopSpeech();
            }}
            className="w-full bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
          >
            {VOICE_PRESETS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500">{activePreset.description}</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="ab-speed" className="text-xs text-slate-700 tabular-nums block">
              Speed: {speed.toFixed(2)}x
            </label>
            <input
              id="ab-speed"
              type="range"
              min={0.75}
              max={2.0}
              step={0.05}
              value={speed}
              onChange={(e) => setSpeed(parseFloat(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ab-pause" className="text-xs text-slate-700 tabular-nums block">
              Pause: {paragraphPause.toFixed(1)}s
            </label>
            <input
              id="ab-pause"
              type="range"
              min={0.3}
              max={1.5}
              step={0.1}
              value={paragraphPause}
              onChange={(e) => setParagraphPause(parseFloat(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-700 block">Save Format</span>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['m4b', 'M4B Book'],
                ['mp3-chapters', 'MP3 Split'],
                ['mp3-single', 'Single MP3'],
              ] as const
            ).map(([fmt, label]) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setOutputFormat(fmt)}
                className={`px-2 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                  outputFormat === fmt
                    ? 'bg-slate-900 text-white'
                    : 'bg-white/80 border border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Voice Preview Player */}
        <div className="rounded-2xl bg-white/75 border border-slate-200/80 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
              <Volume2 className="w-3.5 h-3.5 text-blue-600" />
              Listen Preview
            </span>
            {ttsState === 'playing' ? (
              <span className="inline-flex items-end gap-0.5 h-3.5" aria-label="Playing audio">
                {[0, 120, 240, 80].map((delay, idx) => (
                  <span
                    key={idx}
                    className="w-0.5 h-full bg-blue-600 rounded-full origin-bottom"
                    style={{
                      animation: `equalizerPulse 0.75s ease-in-out ${delay}ms infinite`,
                    }}
                  />
                ))}
              </span>
            ) : (
              <span className="text-[11px] text-slate-500">
                {ttsState === 'paused' ? 'Paused' : 'Ready'}
              </span>
            )}
          </div>

          {activeSentence && (
            <p className="text-xs text-blue-700 truncate">“{activeSentence}”</p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!speechSupported || chapters.length === 0}
              onClick={togglePlayPause}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 transition-colors active:scale-[0.98] whitespace-nowrap"
            >
              {ttsState === 'playing' ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  {ttsState === 'paused' ? 'Resume' : 'Play Preview'}
                </>
              )}
            </button>
            <button
              type="button"
              aria-label="Stop"
              disabled={ttsState === 'idle'}
              onClick={stopSpeech}
              className="p-2 rounded-xl text-slate-600 bg-white border border-slate-200 hover:text-slate-900 disabled:opacity-35 transition-colors"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Next chapter"
              disabled={selectedChapterIdx + 1 >= chapters.length}
              onClick={() => playChapter(selectedChapterIdx + 1)}
              className="p-2 rounded-xl text-slate-600 bg-white border border-slate-200 hover:text-slate-900 disabled:opacity-35 transition-colors"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Summary & Export */}
        <div className="border-t border-slate-200/75 pt-4 space-y-3">
          <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
            <div>
              <div className="text-[11px] text-slate-500">Words</div>
              <div className="font-semibold text-slate-900 mt-0.5">{metrics.totalWords.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Length</div>
              <div className="font-semibold text-slate-900 mt-0.5">{formatDuration(metrics.totalSeconds)}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Est. Size</div>
              <div className="font-semibold text-slate-900 mt-0.5">{formatBytes(metrics.estBytes)}</div>
            </div>
          </div>

          <LiveActionButton
            onClick={handleExportAudiobook}
            disabled={chapters.length === 0}
            isLoading={isExporting}
            progress={exportProgress}
            label="Create Audiobook"
            loadingLabel="Creating"
            className="w-full"
          />

          {exportReady && (
            <div className="rounded-2xl bg-emerald-50/85 border border-emerald-200 p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate">{exportReady.fileName}</span>
              </div>
              <p className="text-[11px] text-slate-600">
                Includes cleaned chapters, chapter markers, and audio preview.
              </p>
              <LiveDownloadButton
                onDownload={() => triggerDownload(exportReady.blob, exportReady.fileName)}
                label="Save Audiobook (.zip)"
                size="sm"
                className="w-full"
              />
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
