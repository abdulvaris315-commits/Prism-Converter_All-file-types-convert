import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  Upload,
  ArrowRight,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  FileWarning,
  Headphones,
  FolderOpen,
} from 'lucide-react';
import JSZip from 'jszip';
import {
  FORMAT_SPECS,
  FORMAT_BY_EXT,
  getValidTargets,
  evaluateConversion,
  normalizeExt,
  formatBytes,
  formatTimestamp,
  ConversionEvaluation,
} from '../lib/conversionMatrix';
import {
  convertFile,
  triggerDownload,
  ConversionResult,
} from '../lib/fileConverters';
import { LiveActionButton, LiveDownloadButton } from './LiveActionButton';

interface QueueItem {
  id: string;
  file: File;
  sourceExt: string;
  targetExt: string;
  status: 'idle' | 'converting' | 'done' | 'blocked' | 'error';
  progress: number;
  result?: ConversionResult;
  errorMsg?: string;
}

interface UniversalConverterTabProps {
  onSendToAudiobook: (file: File) => void;
  openPickerSignal: number;
}

export const UniversalConverterTab: React.FC<UniversalConverterTabProps> = ({
  onSendToAudiobook,
  openPickerSignal,
}) => {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [checkerSource, setCheckerSource] = useState('exe');
  const [checkerTarget, setCheckerTarget] = useState('apk');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (openPickerSignal > 0) {
      fileInputRef.current?.click();
    }
  }, [openPickerSignal]);

  const checkerResult: ConversionEvaluation = useMemo(
    () => evaluateConversion(checkerSource, checkerTarget),
    [checkerSource, checkerTarget]
  );

  const enqueueFiles = (incoming: File[]) => {
    const nextItems: QueueItem[] = incoming.map((file) => {
      const sourceExt = normalizeExt(file.name);
      const valid = getValidTargets(sourceExt);
      const allValid = [...valid.direct, ...valid.crossCategory, ...valid.audiobook];
      const defaultTarget = allValid[0] || (sourceExt === 'exe' ? 'apk' : '');
      const evalCheck = defaultTarget ? evaluateConversion(sourceExt, defaultTarget) : null;

      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        sourceExt,
        targetExt: defaultTarget,
        status: evalCheck && !evalCheck.allowed ? 'blocked' : 'idle',
        progress: 0,
      };
    });
    setQueue((prev) => [...prev, ...nextItems]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) enqueueFiles(files);
  };

  const updateTarget = (id: string, newTarget: string) => {
    setQueue((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const evalRes = evaluateConversion(item.sourceExt, newTarget);
        return {
          ...item,
          targetExt: newTarget,
          status: evalRes.allowed ? 'idle' : 'blocked',
          result: undefined,
          errorMsg: undefined,
          progress: 0,
        };
      })
    );
  };

  const removeItem = (id: string) => {
    setQueue((prev) => prev.filter((i) => i.id !== id));
  };

  const runSingle = async (item: QueueItem) => {
    const evalRes = evaluateConversion(item.sourceExt, item.targetExt);
    if (!evalRes.allowed) {
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'blocked', progress: 0 } : q))
      );
      return;
    }

    setQueue((prev) =>
      prev.map((q) =>
        q.id === item.id ? { ...q, status: 'converting', progress: 22, errorMsg: undefined } : q
      )
    );

    try {
      await new Promise((r) => setTimeout(r, 180));
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, progress: 64 } : q))
      );
      const result = await convertFile(item.file, item.targetExt);
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, progress: 92 } : q))
      );
      await new Promise((r) => setTimeout(r, 140));
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id ? { ...q, status: 'done', progress: 100, result } : q
        )
      );
    } catch (err) {
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? {
                ...q,
                status: 'error',
                progress: 0,
                errorMsg: err instanceof Error ? err.message : 'Conversion failed',
              }
            : q
        )
      );
    }
  };

  const runBatchConvert = async () => {
    const eligible = queue.filter((q) => q.status === 'idle' || q.status === 'error');
    if (eligible.length === 0) return;

    setIsBatchRunning(true);
    setBatchProgress(10);

    for (let i = 0; i < eligible.length; i++) {
      await runSingle(eligible[i]);
      setBatchProgress(Math.round(((i + 1) / eligible.length) * 100));
    }

    setIsBatchRunning(false);
    setBatchProgress(0);
  };

  const downloadAllZip = async () => {
    const doneItems = queue.filter((q) => q.status === 'done' && q.result);
    if (doneItems.length === 0) return;
    const zip = new JSZip();
    doneItems.forEach((item) => {
      if (item.result) {
        zip.file(item.result.fileName, item.result.blob, {
          date: new Date(item.result.preservedTimestamp || Date.now()),
        });
      }
    });
    const blob = await zip.generateAsync({ type: 'blob' });
    triggerDownload(blob, `converted-files-${doneItems.length}.zip`);
  };

  const completedCount = queue.filter((q) => q.status === 'done').length;
  const convertibleCount = queue.filter((q) => q.status === 'idle' || q.status === 'error').length;

  return (
    <div className="space-y-6">
      {/* Main Sectionised File Converter Card */}
      <section className="glass-surface rounded-3xl p-6 sm:p-8 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Convert Files
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Add your files, pick the format you need, and save them right from your browser.
            </p>
          </div>
          {queue.length > 0 && (
            <button
              type="button"
              onClick={() => setQueue([])}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Clear list
            </button>
          )}
        </div>

        {/* Section 1: File Selection */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">
              1. Select Files
            </h2>
            <span className="text-xs text-slate-500">
              Documents · Spreadsheets · Images · Audio · Video · Archives
            </span>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className={`rounded-2xl border-2 border-dashed transition-all duration-200 p-8 sm:p-10 text-center ${
              isDragging
                ? 'border-blue-500 bg-blue-50/75 scale-[1.005]'
                : 'border-slate-300/80 bg-white/55 hover:border-blue-400/70 hover:bg-white/80'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                if (files.length > 0) enqueueFiles(files);
                e.target.value = '';
              }}
            />
            <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center mx-auto mb-3.5 text-blue-600">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-base font-medium text-slate-900">
              Drop files here or click to browse
            </p>
            <p className="text-xs text-slate-500 mt-1.5">
              Works with PDF, Word, Excel, CSV, JSON, PNG, JPG, WebP, SVG, MP3, MP4, ZIP, and APK files
            </p>
            <div className="mt-5">
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium bg-slate-900 text-white shadow-xs">
                <FolderOpen className="w-3.5 h-3.5" />
                Browse Device
              </span>
            </div>
          </div>
        </div>

        {/* Section 2: Queue & Conversion Controls */}
        <div className="border-t border-slate-200/75 pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">
                2. Choose Output Format & Convert
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {queue.length === 0
                  ? 'Your selected files will appear here.'
                  : `${queue.length} file${queue.length !== 1 ? 's' : ''} ready · ${completedCount} finished`}
              </p>
            </div>

            {queue.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5">
                {completedCount >= 2 && (
                  <LiveDownloadButton
                    onDownload={downloadAllZip}
                    label="Save All (.zip)"
                    size="sm"
                  />
                )}
                <LiveActionButton
                  onClick={runBatchConvert}
                  disabled={convertibleCount === 0}
                  isLoading={isBatchRunning}
                  progress={batchProgress}
                  label={convertibleCount > 0 ? `Convert All (${convertibleCount})` : 'Convert All'}
                  loadingLabel="Converting"
                  size="sm"
                  icon={<RefreshCw className="w-3.5 h-3.5" />}
                />
              </div>
            )}
          </div>

          {queue.length > 0 && (
            <div className="divide-y divide-slate-200/70">
              {queue.map((item) => {
                const spec = FORMAT_BY_EXT[item.sourceExt];
                const grouped = getValidTargets(item.sourceExt);
                const evaluation = evaluateConversion(item.sourceExt, item.targetExt);
                const canAudiobook = ['pdf', 'epub', 'docx', 'txt', 'md'].includes(item.sourceExt);

                return (
                  <div key={item.id} className="py-4 first:pt-1 last:pb-0 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {item.file.name}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          .{item.sourceExt.toUpperCase()} · {spec?.category || 'File'} · {formatBytes(item.file.size)} · {formatTimestamp(item.file.lastModified)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="text-xs text-slate-500 hidden sm:inline">Save as</span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                        <select
                          aria-label={`Choose output format for ${item.file.name}`}
                          value={item.targetExt}
                          onChange={(e) => updateTarget(item.id, e.target.value)}
                          className="bg-white/90 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-500 shadow-2xs"
                        >
                          {grouped.direct.length > 0 && (
                            <optgroup label="Recommended Formats">
                              {grouped.direct.map((ext) => (
                                <option key={`d-${ext}`} value={ext}>
                                  .{ext.toUpperCase()}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {grouped.crossCategory.length > 0 && (
                            <optgroup label="Extract / Inspect">
                              {grouped.crossCategory.map((ext) => (
                                <option key={`c-${ext}`} value={ext}>
                                  .{ext.toUpperCase()} {item.sourceExt === 'apk' && ext === 'zip' ? '(Open as ZIP)' : ''}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {grouped.audiobook.length > 0 && (
                            <optgroup label="Listen as Audio">
                              {grouped.audiobook.map((ext) => (
                                <option key={`a-${ext}`} value={ext}>
                                  .{ext.toUpperCase()} (Audio)
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="Other Formats">
                            {['apk', 'exe', 'jpg', 'mp4']
                              .filter((e) => e !== item.sourceExt)
                              .map((ext) => (
                                <option key={`x-${ext}`} value={ext}>
                                  .{ext.toUpperCase()}
                                </option>
                              ))}
                          </optgroup>
                        </select>

                        {canAudiobook && (
                          <button
                            type="button"
                            title="Listen in Audiobook Studio"
                            onClick={() => onSendToAudiobook(item.file)}
                            className="p-2 rounded-xl text-slate-500 hover:text-blue-600 hover:bg-blue-50/70 transition-colors"
                          >
                            <Headphones className="w-4 h-4" />
                          </button>
                        )}

                        {item.status === 'done' && item.result ? (
                          <LiveDownloadButton
                            onDownload={() =>
                              triggerDownload(item.result!.blob, item.result!.fileName)
                            }
                            label="Save File"
                            size="sm"
                          />
                        ) : (
                          <LiveActionButton
                            onClick={() => runSingle(item)}
                            disabled={!evaluation.allowed}
                            isLoading={item.status === 'converting'}
                            progress={item.progress}
                            label="Convert"
                            loadingLabel="Converting"
                            size="sm"
                          />
                        )}

                        <button
                          type="button"
                          aria-label="Remove file"
                          onClick={() => removeItem(item.id)}
                          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Incompatible warning */}
                    {!evaluation.allowed && (
                      <div className="rounded-xl bg-rose-50/85 border border-rose-200/80 p-3.5 text-xs space-y-1">
                        <div className="flex items-center gap-2 font-semibold text-rose-800">
                          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                          <span>{evaluation.title}</span>
                        </div>
                        <p className="text-slate-700 leading-relaxed">{evaluation.reason}</p>
                        {evaluation.recommendation && (
                          <p className="text-slate-600 leading-relaxed">
                            <span className="font-medium text-slate-800">What to try instead:</span>{' '}
                            {evaluation.recommendation}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Live slim progress bar */}
                    {item.status === 'converting' && (
                      <div className="w-full h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                        <div
                          className="h-full bg-blue-600 transition-all duration-300 ease-out"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                    )}

                    {/* Completed summary */}
                    {item.status === 'done' && item.result && (
                      <div className="rounded-xl bg-emerald-50/80 border border-emerald-200/80 p-3 text-xs space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-emerald-900">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            Ready: {item.result.fileName}
                          </span>
                          <span className="tabular-nums text-slate-600">
                            {formatBytes(item.result.originalSize)} → {formatBytes(item.result.outputSize)}
                          </span>
                        </div>
                        <p className="text-slate-600">{item.result.summary}</p>
                        {item.result.inspectionDetails && item.result.inspectionDetails.length > 0 && (
                          <p className="text-slate-500">
                            Inside package: {item.result.inspectionDetails.slice(0, 6).join(', ')}
                          </p>
                        )}
                      </div>
                    )}

                    {item.status === 'error' && item.errorMsg && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-center gap-2">
                        <FileWarning className="w-4 h-4 shrink-0 text-amber-600" />
                        <span>{item.errorMsg}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Compact, Smaller Compatibility Checker Strip */}
      <section className="glass-surface-subtle rounded-2xl px-5 py-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-semibold text-slate-800 whitespace-nowrap">
              Check Compatibility
            </span>
            <div className="flex items-center gap-2">
              <select
                aria-label="Source format"
                value={checkerSource}
                onChange={(e) => setCheckerSource(e.target.value)}
                className="bg-white/90 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-500"
              >
                {FORMAT_SPECS.map((f) => (
                  <option key={`src-${f.ext}`} value={f.ext}>
                    .{f.ext.toUpperCase()}
                  </option>
                ))}
              </select>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                aria-label="Target format"
                value={checkerTarget}
                onChange={(e) => setCheckerTarget(e.target.value)}
                className="bg-white/90 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-500"
              >
                {FORMAT_SPECS.map((f) => (
                  <option key={`tgt-${f.ext}`} value={f.ext}>
                    .{f.ext.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="hidden lg:block h-6 w-px bg-slate-200/80 shrink-0" aria-hidden="true" />

          <div className="flex items-start gap-2 text-xs leading-relaxed min-w-0 flex-1">
            {checkerResult.allowed ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <p className="text-slate-700">
              <span
                className={`font-semibold ${
                  checkerResult.allowed ? 'text-emerald-800' : 'text-rose-800'
                }`}
              >
                {checkerResult.allowed ? 'Supported' : 'Not supported'}:
              </span>{' '}
              {checkerResult.reason}
              {checkerResult.recommendation ? ` ${checkerResult.recommendation}` : ''}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
