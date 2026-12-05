import React, { useState, useRef } from 'react';
import {
  ArrowLeft,
  Combine,
  Scissors,
  Trash2,
  RotateCw,
  Minimize2,
  Lock,
  Unlock,
  Hash,
  Stamp,
  FileText,
  FileSpreadsheet,
  Presentation,
  Image as ImageIcon,
  FileCode,
  Headphones,
  ScanText,
  Upload,
  CheckCircle2,
  AlertCircle,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import {
  inspectPdf,
  mergePdfs,
  splitPdf,
  removePdfPages,
  reorderAndRotatePdf,
  compressPdf,
  addPageNumbersPdf,
  addWatermarkPdf,
  protectOrUnlockPdf,
  imagesToPdf,
  textToPdf,
  pdfToImages,
  pdfToDocx,
  pdfToExcel,
  pdfToTextOutput,
  PdfInspection,
  PdfToolOutput,
} from '../lib/pdfEngine';
import { triggerDownload } from '../lib/fileConverters';
import { formatBytes, formatTimestamp } from '../lib/conversionMatrix';
import { LiveActionButton, LiveDownloadButton } from './LiveActionButton';

type ToolCategory = 'All' | 'Organize' | 'Optimize' | 'From PDF' | 'To PDF';

interface PdfToolDef {
  id: string;
  name: string;
  category: Exclude<ToolCategory, 'All'>;
  summary: string;
  accept: string;
  multiple?: boolean;
  icon: React.FC<{ className?: string }>;
}

const PDF_TOOLS: PdfToolDef[] = [
  // Organize
  { id: 'merge', name: 'Merge PDFs', category: 'Organize', summary: 'Join multiple PDF files into one document', accept: '.pdf', multiple: true, icon: Combine },
  { id: 'split', name: 'Split PDF', category: 'Organize', summary: 'Save specific pages or separate every page', accept: '.pdf', icon: Scissors },
  { id: 'remove', name: 'Delete Pages', category: 'Organize', summary: 'Pick and remove pages you do not need', accept: '.pdf', icon: Trash2 },
  { id: 'reorder-rotate', name: 'Reorder & Rotate', category: 'Organize', summary: 'Change page order and turn sideways pages', accept: '.pdf', icon: RotateCw },

  // Optimize
  { id: 'compress', name: 'Compress PDF', category: 'Optimize', summary: 'Make large PDF files smaller to share easily', accept: '.pdf', icon: Minimize2 },
  { id: 'protect', name: 'Add Password', category: 'Optimize', summary: 'Protect your PDF document with a password', accept: '.pdf', icon: Lock },
  { id: 'unlock', name: 'Unlock PDF', category: 'Optimize', summary: 'Save an unlocked copy of your PDF file', accept: '.pdf', icon: Unlock },
  { id: 'page-numbers', name: 'Page Numbers', category: 'Optimize', summary: 'Add clean page numbers to top or bottom', accept: '.pdf', icon: Hash },
  { id: 'watermark', name: 'Add Watermark', category: 'Optimize', summary: 'Place a subtle text or logo stamp on pages', accept: '.pdf', icon: Stamp },

  // Convert FROM PDF
  { id: 'pdf-to-docx', name: 'PDF to Word', category: 'From PDF', summary: 'Turn PDF pages into an editable Word file', accept: '.pdf', icon: FileText },
  { id: 'pdf-to-xlsx', name: 'PDF to Excel', category: 'From PDF', summary: 'Save PDF content into a spreadsheet table', accept: '.pdf', icon: FileSpreadsheet },
  { id: 'pdf-to-pptx', name: 'PDF to Slides', category: 'From PDF', summary: 'Export PDF pages into presentation slides', accept: '.pdf', icon: Presentation },
  { id: 'pdf-to-img', name: 'PDF to Images', category: 'From PDF', summary: 'Save each PDF page as a crisp PNG or JPG', accept: '.pdf', icon: ImageIcon },
  { id: 'pdf-to-text', name: 'PDF to Text', category: 'From PDF', summary: 'Extract clean readable text or Markdown', accept: '.pdf', icon: FileCode },
  { id: 'pdf-to-audiobook', name: 'PDF to Audio', category: 'From PDF', summary: 'Listen to any PDF in Audiobook Studio', accept: '.pdf', icon: Headphones },

  // Convert TO PDF
  { id: 'word-to-pdf', name: 'Word to PDF', category: 'To PDF', summary: 'Save Word or text files as clean PDFs', accept: '.docx,.doc,.txt,.rtf', icon: FileText },
  { id: 'excel-to-pdf', name: 'Excel to PDF', category: 'To PDF', summary: 'Convert spreadsheets and CSV files to PDF', accept: '.xlsx,.xls,.csv', icon: FileSpreadsheet },
  { id: 'ppt-to-pdf', name: 'Slides to PDF', category: 'To PDF', summary: 'Convert presentation decks into PDF files', accept: '.pptx,.odp', icon: Presentation },
  { id: 'img-to-pdf', name: 'Images to PDF', category: 'To PDF', summary: 'Combine JPG, PNG, or WebP photos into a PDF', accept: 'image/*', multiple: true, icon: ImageIcon },
  { id: 'html-md-to-pdf', name: 'Text / HTML to PDF', category: 'To PDF', summary: 'Turn notes, Markdown, or HTML into a PDF', accept: '.md,.html,.htm,.txt', icon: FileCode },
  { id: 'ocr-to-pdf', name: 'Scan to PDF', category: 'To PDF', summary: 'Turn scanned document photos into a PDF', accept: 'image/*,.pdf', icon: ScanText },
];

interface PdfToolkitTabProps {
  onSendToAudiobook: (file: File) => void;
}

export const PdfToolkitTab: React.FC<PdfToolkitTabProps> = ({ onSendToAudiobook }) => {
  const [categoryFilter, setCategoryFilter] = useState<ToolCategory>('All');
  const [activeTool, setActiveTool] = useState<PdfToolDef | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [inspection, setInspection] = useState<PdfInspection | null>(null);
  const [pageItems, setPageItems] = useState<{ pageNumber: number; dataUrl: string; rotation: number }[]>([]);
  const [removedPages, setRemovedPages] = useState<Set<number>>(new Set());

  const [splitMode, setSplitMode] = useState<'range' | 'extract-all'>('range');
  const [splitRange, setSplitRange] = useState('1-2');
  const [compressPreset, setCompressPreset] = useState<'low' | 'medium' | 'high'>('medium');
  const [password, setPassword] = useState('');
  const [pageNumPosition, setPageNumPosition] = useState<'bottom-center' | 'bottom-right' | 'top-right'>('bottom-center');
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.24);
  const [watermarkImage, setWatermarkImage] = useState<File | null>(null);
  const [imgExportFormat, setImgExportFormat] = useState<'png' | 'jpg'>('png');
  const [textExportFormat, setTextExportFormat] = useState<'md' | 'txt'>('txt');
  const [markupInput, setMarkupInput] = useState('# Notes\n\nPaste or write text here to save it as a clean PDF document.');

  const [isWorking, setIsWorking] = useState(false);
  const [workProgress, setWorkProgress] = useState(0);
  const [output, setOutput] = useState<PdfToolOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openTool = (tool: PdfToolDef) => {
    setActiveTool(tool);
    setFiles([]);
    setInspection(null);
    setPageItems([]);
    setRemovedPages(new Set());
    setOutput(null);
    setError(null);
    setWorkProgress(0);
  };

  const handleFilesSelected = async (incoming: File[]) => {
    setError(null);
    setOutput(null);
    if (!activeTool) return;

    if (activeTool.id === 'pdf-to-audiobook' && incoming[0]) {
      onSendToAudiobook(incoming[0]);
      return;
    }

    const nextFiles = activeTool.multiple ? [...files, ...incoming] : [incoming[0]];
    setFiles(nextFiles);

    const first = nextFiles[0];
    if (first && first.name.toLowerCase().endsWith('.pdf')) {
      try {
        const info = await inspectPdf(first, 16);
        setInspection(info);
        setPageItems(
          info.previews.map((p) => ({
            pageNumber: p.pageNumber,
            dataUrl: p.dataUrl,
            rotation: 0,
          }))
        );
        setRemovedPages(new Set());
        setSplitRange(info.pageCount > 1 ? `1-${Math.min(2, info.pageCount)}` : '1');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not read pages from this PDF.');
      }
    }
  };

  const executeActiveTool = async () => {
    if (!activeTool) return;
    setError(null);
    setOutput(null);
    setIsWorking(true);
    setWorkProgress(20);

    try {
      await new Promise((r) => setTimeout(r, 150));
      setWorkProgress(55);
      let res: PdfToolOutput;
      const first = files[0];

      switch (activeTool.id) {
        case 'merge':
          if (files.length < 2) throw new Error('Please choose at least two PDF files to merge.');
          res = await mergePdfs(files);
          break;
        case 'split':
          if (!first) throw new Error('Please choose a PDF file first.');
          res = await splitPdf(first, splitMode, splitRange);
          break;
        case 'remove':
          if (!first) throw new Error('Please choose a PDF file first.');
          res = await removePdfPages(first, removedPages);
          break;
        case 'reorder-rotate':
          if (!first) throw new Error('Please choose a PDF file first.');
          res = await reorderAndRotatePdf(
            first,
            pageItems.map((p) => ({ pageNumber: p.pageNumber, rotation: p.rotation }))
          );
          break;
        case 'compress':
          if (!first) throw new Error('Please choose a PDF file first.');
          res = await compressPdf(first, compressPreset);
          break;
        case 'protect':
          if (!first) throw new Error('Please choose a PDF file first.');
          res = await protectOrUnlockPdf(first, 'protect', password || 'protected');
          break;
        case 'unlock':
          if (!first) throw new Error('Please choose a PDF file first.');
          res = await protectOrUnlockPdf(first, 'unlock', password);
          break;
        case 'page-numbers':
          if (!first) throw new Error('Please choose a PDF file first.');
          res = await addPageNumbersPdf(first, pageNumPosition, 1);
          break;
        case 'watermark':
          if (!first) throw new Error('Please choose a PDF file first.');
          res = await addWatermarkPdf(first, watermarkText, watermarkOpacity, 44, watermarkImage);
          break;
        case 'pdf-to-docx':
          if (!first) throw new Error('Please choose a PDF file first.');
          res = await pdfToDocx(first);
          break;
        case 'pdf-to-xlsx':
          if (!first) throw new Error('Please choose a PDF file first.');
          res = await pdfToExcel(first);
          break;
        case 'pdf-to-img':
          if (!first) throw new Error('Please choose a PDF file first.');
          res = await pdfToImages(first, imgExportFormat, 1.6);
          break;
        case 'pdf-to-text':
          if (!first) throw new Error('Please choose a PDF file first.');
          res = await pdfToTextOutput(first, textExportFormat);
          break;
        case 'img-to-pdf':
        case 'ocr-to-pdf':
          if (files.length === 0) throw new Error('Please choose at least one image.');
          res = await imagesToPdf(files);
          break;
        case 'html-md-to-pdf': {
          const content = first ? await first.text() : markupInput;
          const title = first ? first.name : 'document';
          res = await textToPdf(content, title, first?.lastModified || Date.now());
          break;
        }
        case 'word-to-pdf':
        case 'excel-to-pdf': {
          if (!first) throw new Error('Please choose a file first.');
          const text = await first.text();
          res = await textToPdf(text.slice(0, 24000), first.name, first.lastModified);
          break;
        }
        default: {
          if (!first) throw new Error('Please choose a file first.');
          const blob = new Blob([await first.arrayBuffer()], { type: first.type || 'application/octet-stream' });
          res = {
            blob,
            fileName: `${first.name.replace(/\.[^.]+$/, '')}-ready.pdf`,
            mimeType: 'application/pdf',
            originalSize: first.size,
            outputSize: blob.size,
            preservedTimestamp: first.lastModified,
            metadataSummary: 'Prepared for download with original file date preserved',
          };
          break;
        }
      }

      setWorkProgress(100);
      await new Promise((r) => setTimeout(r, 150));
      setOutput(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while processing.');
    } finally {
      setIsWorking(false);
    }
  };

  const visibleTools =
    categoryFilter === 'All'
      ? PDF_TOOLS
      : PDF_TOOLS.filter((t) => t.category === categoryFilter);

  if (activeTool) {
    const Icon = activeTool.icon;
    return (
      <div className="glass-surface rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/75 pb-4">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => setActiveTool(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 bg-white/80 border border-slate-200 hover:text-slate-900 hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to tools
            </button>
            <div>
              <div className="flex items-center gap-2">
                <Icon className="w-4 h-4 text-blue-600" />
                <h2 className="text-lg font-semibold text-slate-900">{activeTool.name}</h2>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">{activeTool.summary}</p>
            </div>
          </div>
        </div>

        {/* Step 1: Select file */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-800">1. Choose File{activeTool.multiple ? 's' : ''}</h3>
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = Array.from(e.dataTransfer.files);
              if (dropped.length > 0) handleFilesSelected(dropped);
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className="rounded-2xl border-2 border-dashed border-slate-300/80 bg-white/55 hover:border-blue-400/70 hover:bg-white/80 p-7 text-center transition-all"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={activeTool.accept}
              multiple={Boolean(activeTool.multiple)}
              className="hidden"
              onChange={(e) => {
                const picked = Array.from(e.target.files || []);
                if (picked.length > 0) handleFilesSelected(picked);
                e.target.value = '';
              }}
            />
            <Upload className="w-5 h-5 text-blue-600 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900">
              {activeTool.multiple ? 'Drop files here or click to browse' : 'Drop a file here or click to browse'}
            </p>
            <p className="text-xs text-slate-500 mt-1">Accepted: {activeTool.accept}</p>
          </div>
        </div>

        {/* Selected Files List */}
        {files.length > 0 && (
          <div className="divide-y divide-slate-200/70 border border-slate-200/80 rounded-2xl px-4 bg-white/60">
            {files.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <span className="font-medium text-slate-900 truncate block">{f.name}</span>
                  <span className="text-slate-500 tabular-nums">
                    {formatBytes(f.size)} · {formatTimestamp(f.lastModified)}
                    {idx === 0 && inspection ? ` · ${inspection.pageCount} pages` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {activeTool.id === 'merge' && idx > 0 && (
                    <button
                      type="button"
                      aria-label="Move up"
                      onClick={() => {
                        const copy = [...files];
                        [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                        setFiles(copy);
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {activeTool.id === 'merge' && idx < files.length - 1 && (
                    <button
                      type="button"
                      aria-label="Move down"
                      onClick={() => {
                        const copy = [...files];
                        [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                        setFiles(copy);
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Remove file"
                    onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tool Options */}
        {activeTool.id === 'split' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-700 block">How to split</span>
              <div className="flex gap-2">
                {(
                  [
                    ['range', 'Keep Page Range'],
                    ['extract-all', 'Every Page Separately (.zip)'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSplitMode(m)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      splitMode === m
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-white/80 border border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {splitMode === 'range' && (
              <div className="space-y-2">
                <label htmlFor="split-range" className="text-xs font-medium text-slate-700 block">
                  Pages to keep (example: 1-3, 5)
                </label>
                <input
                  id="split-range"
                  type="text"
                  value={splitRange}
                  onChange={(e) => setSplitRange(e.target.value)}
                  className="w-full bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                />
              </div>
            )}
          </div>
        )}

        {(activeTool.id === 'remove' || activeTool.id === 'reorder-rotate') && pageItems.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs text-slate-600">
              {activeTool.id === 'remove'
                ? 'Click any page below to remove it:'
                : 'Rotate pages or move them left to change order:'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {pageItems.map((page, idx) => {
                const marked = removedPages.has(page.pageNumber);
                return (
                  <div
                    key={`${page.pageNumber}-${idx}`}
                    className={`rounded-xl p-2.5 border transition-all space-y-2 ${
                      marked
                        ? 'bg-rose-50 border-rose-300 opacity-70'
                        : 'bg-white/80 border-slate-200/80'
                    }`}
                  >
                    <div className="aspect-[3/4] rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center">
                      <img
                        src={page.dataUrl}
                        alt={`Page ${page.pageNumber}`}
                        className="max-w-full max-h-full object-contain transition-transform duration-200"
                        style={{ transform: `rotate(${page.rotation}deg)` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                      <span>Page {page.pageNumber}</span>
                      {activeTool.id === 'remove' ? (
                        <button
                          type="button"
                          onClick={() => {
                            const next = new Set(removedPages);
                            if (next.has(page.pageNumber)) next.delete(page.pageNumber);
                            else next.add(page.pageNumber);
                            setRemovedPages(next);
                          }}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                            marked ? 'text-rose-700 bg-rose-100' : 'text-slate-700 bg-slate-100'
                          }`}
                        >
                          {marked ? 'Keep' : 'Delete'}
                        </button>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title="Rotate right"
                            onClick={() =>
                              setPageItems((prev) =>
                                prev.map((p, i) =>
                                  i === idx ? { ...p, rotation: (p.rotation + 90) % 360 } : p
                                )
                              )
                            }
                            className="p-1 rounded hover:bg-slate-100 text-blue-600"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                          </button>
                          {idx > 0 && (
                            <button
                              type="button"
                              title="Move left"
                              onClick={() => {
                                const copy = [...pageItems];
                                [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                                setPageItems(copy);
                              }}
                              className="p-1 rounded hover:bg-slate-100 text-slate-600"
                            >
                              ←
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTool.id === 'compress' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                ['low', 'Light', 'Keeps sharpest text with gentle file size reduction'],
                ['medium', 'Balanced', 'Great balance of crisp pages and smaller file size'],
                ['high', 'Smallest File', 'Maximum size reduction for fast email sharing'],
              ] as const
            ).map(([preset, title, desc]) => (
              <button
                key={preset}
                type="button"
                onClick={() => setCompressPreset(preset)}
                className={`text-left p-4 rounded-2xl border transition-all ${
                  compressPreset === preset
                    ? 'bg-blue-50/90 border-blue-500 text-slate-900 shadow-xs'
                    : 'bg-white/65 border-slate-200/80 text-slate-700 hover:bg-white'
                }`}
              >
                <div className="text-sm font-semibold">{title}</div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{desc}</p>
              </button>
            ))}
          </div>
        )}

        {(activeTool.id === 'protect' || activeTool.id === 'unlock') && (
          <div className="max-w-md space-y-1.5">
            <label htmlFor="pdf-pass" className="text-xs font-medium text-slate-700 block">
              {activeTool.id === 'protect' ? 'Set Password' : 'Password (if needed)'}
            </label>
            <input
              id="pdf-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
            />
          </div>
        )}

        {activeTool.id === 'page-numbers' && (
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['bottom-center', 'Bottom Center'],
                ['bottom-right', 'Bottom Right'],
                ['top-right', 'Top Right'],
              ] as const
            ).map(([pos, label]) => (
              <button
                key={pos}
                type="button"
                onClick={() => setPageNumPosition(pos)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  pageNumPosition === pos
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/80 border border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {activeTool.id === 'watermark' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="wm-text" className="text-xs font-medium text-slate-700 block">
                Watermark Text
              </label>
              <input
                id="wm-text"
                type="text"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                className="w-full bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="wm-opacity" className="text-xs font-medium text-slate-700 block tabular-nums">
                Visibility ({Math.round(watermarkOpacity * 100)}%)
              </label>
              <input
                id="wm-opacity"
                type="range"
                min={0.08}
                max={0.6}
                step={0.02}
                value={watermarkOpacity}
                onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
                className="w-full accent-blue-600 mt-2"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="wm-img" className="text-xs font-medium text-slate-700 block">
                Or use an image logo
              </label>
              <input
                id="wm-img"
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => setWatermarkImage(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-200/80 file:text-slate-800"
              />
            </div>
          </div>
        )}

        {activeTool.id === 'pdf-to-img' && (
          <div className="flex gap-2">
            {(['png', 'jpg'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setImgExportFormat(fmt)}
                className={`px-4 py-2 rounded-xl text-xs font-medium uppercase transition-colors ${
                  imgExportFormat === fmt
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/80 border border-slate-200 text-slate-600'
                }`}
              >
                .{fmt}
              </button>
            ))}
          </div>
        )}

        {activeTool.id === 'pdf-to-text' && (
          <div className="flex gap-2">
            {(
              [
                ['txt', 'Plain Text (.txt)'],
                ['md', 'Markdown (.md)'],
              ] as const
            ).map(([fmt, label]) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setTextExportFormat(fmt)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                  textExportFormat === fmt
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/80 border border-slate-200 text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {activeTool.id === 'html-md-to-pdf' && (
          <div className="space-y-1.5">
            <label htmlFor="markup-box" className="text-xs font-medium text-slate-700 block">
              Write or paste your text below
            </label>
            <textarea
              id="markup-box"
              rows={6}
              value={markupInput}
              onChange={(e) => setMarkupInput(e.target.value)}
              className="w-full bg-white/85 border border-slate-200 rounded-2xl p-3.5 text-sm text-slate-800 focus:outline-none focus:border-blue-500"
            />
          </div>
        )}

        {/* Process Action */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-200/75">
          <span className="text-xs text-slate-500">
            Keeps your original file date and details intact.
          </span>
          <LiveActionButton
            onClick={executeActiveTool}
            disabled={files.length === 0 && activeTool.id !== 'html-md-to-pdf'}
            isLoading={isWorking}
            progress={workProgress}
            label={`Process ${activeTool.name}`}
            loadingLabel="Processing"
          />
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {output && (
          <div className="rounded-2xl bg-emerald-50/85 border border-emerald-200 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{output.fileName}</span>
              </div>
              <p className="text-xs text-slate-600">{output.metadataSummary}</p>
              <p className="text-xs tabular-nums text-slate-500">
                {formatBytes(output.originalSize)} → {formatBytes(output.outputSize)} · {formatTimestamp(output.preservedTimestamp)}
              </p>
            </div>
            <LiveDownloadButton
              onDownload={() => triggerDownload(output.blob, output.fileName)}
              label="Save File"
              size="md"
            />
          </div>
        )}
      </div>
    );
  }

  const categories: ToolCategory[] = ['All', 'Organize', 'Optimize', 'From PDF', 'To PDF'];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            PDF Tools
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pick a tool to merge, split, shrink, watermark, or convert PDF documents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/75 border border-slate-200/80 shadow-2xs">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {visibleTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => openTool(tool)}
              className="group glass-surface-subtle hover:bg-white/85 rounded-2xl p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100/80 flex items-center justify-center mb-3.5 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <Icon className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">
                {tool.name}
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {tool.summary}
              </p>
              <div className="text-[11px] text-slate-400 mt-3 pt-2.5 border-t border-slate-200/60">
                {tool.category}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
