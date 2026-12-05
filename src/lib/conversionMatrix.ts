export type FormatCategory =
  | 'Documents & E-Books'
  | 'Spreadsheets & Data'
  | 'Images & Vector'
  | 'Audio'
  | 'Video'
  | 'Archives & Packages'
  | 'Executables & Binaries';

export interface FormatSpec {
  ext: string;
  label: string;
  category: FormatCategory;
  mime: string;
  engine: string;
  notes: string;
}

export interface GroupedTargets {
  direct: string[];
  crossCategory: string[];
  audiobook: string[];
}

export interface ConversionEvaluation {
  source: string;
  target: string;
  allowed: boolean;
  executionMode: 'browser' | 'worker-pipeline' | 'unsupported';
  relation:
    | 'Direct'
    | 'Cross-Category Extraction'
    | 'Audiobook TTS'
    | 'Package Inspection'
    | 'Unsupported';
  engine: string;
  title: string;
  reason: string;
  recommendation?: string;
}

export const FORMAT_SPECS: FormatSpec[] = [
  // Documents & E-Books
  { ext: 'pdf', label: 'PDF Document', category: 'Documents & E-Books', mime: 'application/pdf', engine: 'pdf-lib / PyMuPDF', notes: 'Portable Document Format with vector text & layout' },
  { ext: 'docx', label: 'Word Document', category: 'Documents & E-Books', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', engine: 'LibreOffice / JSZip OpenXML', notes: 'Office Open XML word processing document' },
  { ext: 'doc', label: 'Legacy Word', category: 'Documents & E-Books', mime: 'application/msword', engine: 'LibreOffice Headless', notes: 'Binary Microsoft Word 97-2003 document' },
  { ext: 'odt', label: 'OpenDocument Text', category: 'Documents & E-Books', mime: 'application/vnd.oasis.opendocument.text', engine: 'LibreOffice / Pandoc', notes: 'ISO standard open document text format' },
  { ext: 'rtf', label: 'Rich Text Format', category: 'Documents & E-Books', mime: 'application/rtf', engine: 'Pandoc / LibreOffice', notes: 'Cross-platform formatted text exchange format' },
  { ext: 'txt', label: 'Plain Text', category: 'Documents & E-Books', mime: 'text/plain', engine: 'Native UTF-8 / Browser', notes: 'Unformatted UTF-8 plain text' },
  { ext: 'md', label: 'Markdown', category: 'Documents & E-Books', mime: 'text/markdown', engine: 'Native Browser / Pandoc', notes: 'Lightweight structured markup document' },
  { ext: 'html', label: 'HTML Document', category: 'Documents & E-Books', mime: 'text/html', engine: 'WeasyPrint / Browser', notes: 'HyperText Markup Language document' },
  { ext: 'epub', label: 'EPUB E-Book', category: 'Documents & E-Books', mime: 'application/epub+zip', engine: 'ebooklib / Pandoc / JSZip', notes: 'Reflowable ZIP-based open e-book standard' },
  { ext: 'mobi', label: 'Kindle MOBI', category: 'Documents & E-Books', mime: 'application/x-mobipocket-ebook', engine: 'Calibre / ebook-convert', notes: 'Legacy Mobipocket e-book container' },
  { ext: 'azw3', label: 'Kindle KF8', category: 'Documents & E-Books', mime: 'application/vnd.amazon.ebook', engine: 'Calibre / ebook-convert', notes: 'Amazon Kindle Format 8 e-book' },
  { ext: 'pptx', label: 'PowerPoint Deck', category: 'Documents & E-Books', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', engine: 'LibreOffice / OpenXML', notes: 'Office Open XML presentation slides' },
  { ext: 'odp', label: 'OpenDocument Slides', category: 'Documents & E-Books', mime: 'application/vnd.oasis.opendocument.presentation', engine: 'LibreOffice Headless', notes: 'OpenDocument presentation deck' },
  { ext: 'tex', label: 'LaTeX Source', category: 'Documents & E-Books', mime: 'application/x-tex', engine: 'Pandoc / TeX Live', notes: 'Typesetting source markup for scientific docs' },

  // Spreadsheets & Structured Data
  { ext: 'xlsx', label: 'Excel Workbook', category: 'Spreadsheets & Data', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', engine: 'SheetJS / openpyxl', notes: 'Office Open XML spreadsheet workbook' },
  { ext: 'xls', label: 'Legacy Excel', category: 'Spreadsheets & Data', mime: 'application/vnd.ms-excel', engine: 'SheetJS / pandas', notes: 'Binary Excel 97-2003 spreadsheet' },
  { ext: 'ods', label: 'OpenDocument Sheet', category: 'Spreadsheets & Data', mime: 'application/vnd.oasis.opendocument.spreadsheet', engine: 'SheetJS / LibreOffice', notes: 'OpenDocument tabular spreadsheet' },
  { ext: 'csv', label: 'Comma-Separated', category: 'Spreadsheets & Data', mime: 'text/csv', engine: 'SheetJS / pandas', notes: 'Delimited plain-text tabular records' },
  { ext: 'tsv', label: 'Tab-Separated', category: 'Spreadsheets & Data', mime: 'text/tab-separated-values', engine: 'SheetJS / pandas', notes: 'Tab-delimited tabular dataset' },
  { ext: 'json', label: 'JSON Data', category: 'Spreadsheets & Data', mime: 'application/json', engine: 'Native Browser / pandas', notes: 'Structured JavaScript Object Notation' },
  { ext: 'xml', label: 'XML Document', category: 'Spreadsheets & Data', mime: 'application/xml', engine: 'Browser DOMParser / xmltodict', notes: 'Hierarchical extensible markup data' },
  { ext: 'yaml', label: 'YAML Config', category: 'Spreadsheets & Data', mime: 'application/x-yaml', engine: 'js-yaml / PyYAML', notes: 'Human-readable configuration & data serialization' },
  { ext: 'yml', label: 'YAML Alias', category: 'Spreadsheets & Data', mime: 'application/x-yaml', engine: 'js-yaml / PyYAML', notes: 'Alternate extension for YAML serialization' },
  { ext: 'sql', label: 'SQL Inserts', category: 'Spreadsheets & Data', mime: 'application/sql', engine: 'Browser SQL Builder / pandas', notes: 'Relational SQL table schema & INSERT statements' },
  { ext: 'parquet', label: 'Apache Parquet', category: 'Spreadsheets & Data', mime: 'application/vnd.apache.parquet', engine: 'pandas / pyarrow', notes: 'Columnar binary analytics storage format' },

  // Images & Vector Graphics
  { ext: 'jpg', label: 'JPEG Image', category: 'Images & Vector', mime: 'image/jpeg', engine: 'Canvas / Pillow', notes: 'Lossy photographic raster format' },
  { ext: 'jpeg', label: 'JPEG Image', category: 'Images & Vector', mime: 'image/jpeg', engine: 'Canvas / Pillow', notes: 'Alternate JPEG raster extension' },
  { ext: 'png', label: 'PNG Image', category: 'Images & Vector', mime: 'image/png', engine: 'Canvas / Pillow', notes: 'Lossless raster format with alpha transparency' },
  { ext: 'webp', label: 'WebP Image', category: 'Images & Vector', mime: 'image/webp', engine: 'Canvas / Pillow', notes: 'Modern web raster with lossy/lossless & alpha' },
  { ext: 'avif', label: 'AVIF Image', category: 'Images & Vector', mime: 'image/avif', engine: 'Pillow / libavif', notes: 'AV1-based high-efficiency raster compression' },
  { ext: 'heic', label: 'Apple HEIC', category: 'Images & Vector', mime: 'image/heic', engine: 'pillow-heif', notes: 'High Efficiency Image Container (HEVC)' },
  { ext: 'gif', label: 'GIF Image', category: 'Images & Vector', mime: 'image/gif', engine: 'Canvas / Pillow / FFmpeg', notes: 'Indexed 256-color static or animated raster' },
  { ext: 'bmp', label: 'Bitmap Image', category: 'Images & Vector', mime: 'image/bmp', engine: 'Canvas / Pillow', notes: 'Uncompressed device-independent raster bitmap' },
  { ext: 'tiff', label: 'TIFF Image', category: 'Images & Vector', mime: 'image/tiff', engine: 'Pillow / Tesseract', notes: 'High-depth archival and print raster format' },
  { ext: 'ico', label: 'Icon Container', category: 'Images & Vector', mime: 'image/x-icon', engine: 'Browser ICO Builder / Pillow', notes: 'Multi-resolution favicon & Windows icon container' },
  { ext: 'svg', label: 'Scalable Vector', category: 'Images & Vector', mime: 'image/svg+xml', engine: 'Browser SVG / CairoSVG', notes: 'XML-based resolution-independent vector graphics' },
  { ext: 'eps', label: 'Encapsulated PostScript', category: 'Images & Vector', mime: 'application/postscript', engine: 'Ghostscript / Pillow', notes: 'Vector print layout graphics format' },

  // Audio
  { ext: 'mp3', label: 'MP3 Audio', category: 'Audio', mime: 'audio/mpeg', engine: 'FFmpeg / Web Audio', notes: 'Universal lossy MPEG Layer-3 audio' },
  { ext: 'wav', label: 'WAV PCM Audio', category: 'Audio', mime: 'audio/wav', engine: 'Web Audio PCM / FFmpeg', notes: 'Uncompressed linear PCM waveform audio' },
  { ext: 'm4a', label: 'AAC M4A Audio', category: 'Audio', mime: 'audio/mp4', engine: 'FFmpeg / AAC', notes: 'MPEG-4 container for AAC audio streams' },
  { ext: 'm4b', label: 'Audiobook M4B', category: 'Audio', mime: 'audio/mp4', engine: 'FFmpeg / mutagen', notes: 'MPEG-4 audiobook with chapter markers & bookmarks' },
  { ext: 'flac', label: 'FLAC Lossless', category: 'Audio', mime: 'audio/flac', engine: 'FFmpeg / libFLAC', notes: 'Free Lossless Audio Codec archival format' },
  { ext: 'ogg', label: 'Ogg Vorbis', category: 'Audio', mime: 'audio/ogg', engine: 'FFmpeg / libvorbis', notes: 'Open container with Vorbis audio compression' },
  { ext: 'opus', label: 'Opus Audio', category: 'Audio', mime: 'audio/opus', engine: 'FFmpeg / libopus', notes: 'Low-latency speech and music codec' },
  { ext: 'aac', label: 'Raw AAC', category: 'Audio', mime: 'audio/aac', engine: 'FFmpeg', notes: 'Advanced Audio Coding elementary stream' },
  { ext: 'wma', label: 'Windows Media Audio', category: 'Audio', mime: 'audio/x-ms-wma', engine: 'FFmpeg', notes: 'Proprietary Microsoft ASF audio codec' },
  { ext: 'aiff', label: 'AIFF Audio', category: 'Audio', mime: 'audio/aiff', engine: 'FFmpeg', notes: 'Uncompressed Apple Audio Interchange File Format' },

  // Video
  { ext: 'mp4', label: 'MP4 Video', category: 'Video', mime: 'video/mp4', engine: 'FFmpeg (H.264/H.265)', notes: 'Universal MPEG-4 multimedia container' },
  { ext: 'mov', label: 'QuickTime MOV', category: 'Video', mime: 'video/quicktime', engine: 'FFmpeg', notes: 'Apple QuickTime editing & capture container' },
  { ext: 'mkv', label: 'Matroska MKV', category: 'Video', mime: 'video/x-matroska', engine: 'FFmpeg', notes: 'Open container supporting multi-track audio & subs' },
  { ext: 'webm', label: 'WebM Video', category: 'Video', mime: 'video/webm', engine: 'FFmpeg (VP9/AV1)', notes: 'Royalty-free HTML5 web video container' },
  { ext: 'avi', label: 'AVI Video', category: 'Video', mime: 'video/x-msvideo', engine: 'FFmpeg', notes: 'Legacy Audio Video Interleave container' },
  { ext: 'wmv', label: 'Windows Media Video', category: 'Video', mime: 'video/x-ms-wmv', engine: 'FFmpeg', notes: 'Microsoft ASF video container' },
  { ext: 'flv', label: 'Flash Video', category: 'Video', mime: 'video/x-flv', engine: 'FFmpeg', notes: 'Legacy streaming video container' },
  { ext: 'm4v', label: 'iTunes M4V', category: 'Video', mime: 'video/x-m4v', engine: 'FFmpeg', notes: 'MPEG-4 variant used in Apple ecosystem' },
  { ext: '3gp', label: '3GPP Mobile Video', category: 'Video', mime: 'video/3gpp', engine: 'FFmpeg', notes: 'Lightweight cellular multimedia container' },

  // Archives & Packages
  { ext: 'zip', label: 'ZIP Archive', category: 'Archives & Packages', mime: 'application/zip', engine: 'JSZip / zipfile', notes: 'Universal compressed archive container' },
  { ext: 'tar', label: 'TAR Tape Archive', category: 'Archives & Packages', mime: 'application/x-tar', engine: 'tarfile', notes: 'Uncompressed POSIX file collection archive' },
  { ext: 'gz', label: 'GZip Stream', category: 'Archives & Packages', mime: 'application/gzip', engine: 'gzip / zlib', notes: 'Single-stream DEFLATE compression' },
  { ext: 'tgz', label: 'Gzipped Tarball', category: 'Archives & Packages', mime: 'application/gzip', engine: 'tarfile (gz)', notes: 'Compressed POSIX archive (.tar.gz)' },
  { ext: '7z', label: '7-Zip Archive', category: 'Archives & Packages', mime: 'application/x-7z-compressed', engine: 'py7zr / 7-Zip', notes: 'High-ratio LZMA2 archive container' },
  { ext: 'rar', label: 'RAR Archive', category: 'Archives & Packages', mime: 'application/vnd.rar', engine: 'unrar / rarfile', notes: 'Proprietary archive (extraction & repack to ZIP/7Z)' },

  // Executables / System Binaries
  { ext: 'apk', label: 'Android Package', category: 'Executables & Binaries', mime: 'application/vnd.android.package-archive', engine: 'JSZip (Inspect as ZIP only)', notes: 'Signed Android Dalvik/ART package; inspectable as ZIP' },
  { ext: 'exe', label: 'Windows PE Executable', category: 'Executables & Binaries', mime: 'application/vnd.microsoft.portable-executable', engine: 'Inspection Only (Non-Convertible)', notes: 'Compiled x86/x64/ARM Windows Portable Executable' },
  { ext: 'dmg', label: 'macOS Disk Image', category: 'Executables & Binaries', mime: 'application/x-apple-diskimage', engine: 'Inspection Only (Non-Convertible)', notes: 'Apple APFS/HFS+ mounted disk volume image' },
  { ext: 'deb', label: 'Debian Package', category: 'Executables & Binaries', mime: 'application/vnd.debian.binary-package', engine: 'ar / dpkg Inspection', notes: 'Debian/Ubuntu Linux binary package archive' },
  { ext: 'msi', label: 'Windows Installer', category: 'Executables & Binaries', mime: 'application/x-msi', engine: 'Inspection Only (Non-Convertible)', notes: 'Microsoft Windows Installer compound database' },
];

export const FORMAT_BY_EXT: Record<string, FormatSpec> = Object.fromEntries(
  FORMAT_SPECS.map((f) => [f.ext, f])
);

const DOCUMENT_DIRECT_TARGETS: Record<string, string[]> = {
  pdf: ['docx', 'txt', 'md', 'html', 'epub', 'xlsx', 'pptx'],
  docx: ['pdf', 'txt', 'md', 'html', 'epub', 'odt', 'rtf'],
  doc: ['pdf', 'docx', 'txt', 'odt', 'rtf'],
  odt: ['pdf', 'docx', 'txt', 'md', 'html'],
  rtf: ['pdf', 'docx', 'txt', 'html'],
  txt: ['pdf', 'md', 'html', 'docx', 'epub'],
  md: ['pdf', 'html', 'txt', 'docx', 'epub'],
  html: ['pdf', 'md', 'txt', 'docx'],
  epub: ['pdf', 'txt', 'md', 'docx', 'mobi', 'azw3'],
  mobi: ['epub', 'pdf', 'txt'],
  azw3: ['epub', 'pdf', 'txt'],
  pptx: ['pdf', 'odp', 'txt'],
  odp: ['pdf', 'pptx'],
  tex: ['pdf', 'docx', 'html', 'md'],
};

const DATA_FORMATS = ['xlsx', 'xls', 'ods', 'csv', 'tsv', 'json', 'xml', 'yaml', 'yml', 'sql', 'parquet'];
const RASTER_TARGETS = ['png', 'jpg', 'webp', 'avif', 'gif', 'bmp', 'tiff', 'ico'];
const AUDIO_FORMATS = ['mp3', 'wav', 'm4a', 'm4b', 'flac', 'ogg', 'opus', 'aac', 'wma', 'aiff'];
const VIDEO_FORMATS = ['mp4', 'mov', 'mkv', 'webm', 'avi', 'wmv', 'flv', 'm4v', '3gp'];
const ARCHIVE_OUTPUTS = ['zip', 'tar', 'tgz', '7z'];
const BINARY_FORMATS = ['exe', 'apk', 'dmg', 'deb', 'msi'];
const AUDIOBOOK_SOURCES = ['pdf', 'epub', 'docx', 'txt', 'md', 'html'];

export function normalizeExt(filenameOrExt: string): string {
  const cleaned = filenameOrExt.trim().toLowerCase().replace(/^\./, '');
  if (cleaned.includes('.')) {
    const parts = cleaned.split('.');
    return parts[parts.length - 1] || '';
  }
  return cleaned;
}

export function getValidTargets(sourceExtRaw: string): GroupedTargets {
  const ext = normalizeExt(sourceExtRaw);
  const spec = FORMAT_BY_EXT[ext];

  if (!spec) {
    return { direct: [], crossCategory: [], audiobook: [] };
  }

  if (spec.category === 'Documents & E-Books') {
    const direct = (DOCUMENT_DIRECT_TARGETS[ext] || ['pdf', 'txt']).filter((t) => t !== ext);
    const crossCategory = ext === 'pdf' ? ['png', 'jpg', 'webp'] : [];
    const audiobook = AUDIOBOOK_SOURCES.includes(ext) ? ['mp3', 'm4b', 'wav'] : [];
    return { direct, crossCategory, audiobook };
  }

  if (spec.category === 'Spreadsheets & Data') {
    const direct = DATA_FORMATS.filter((t) => t !== ext && !(ext === 'yaml' && t === 'yml') && !(ext === 'yml' && t === 'yaml'));
    const crossCategory = ['xlsx', 'xls', 'ods', 'csv', 'tsv'].includes(ext) ? ['pdf', 'html', 'md'] : ['txt'];
    return { direct, crossCategory, audiobook: [] };
  }

  if (spec.category === 'Images & Vector') {
    const direct = RASTER_TARGETS.filter((t) => t !== ext && !(ext === 'jpeg' && t === 'jpg'));
    const crossCategory = ['pdf', 'txt']; // Image to PDF or OCR to TXT
    return { direct, crossCategory, audiobook: [] };
  }

  if (spec.category === 'Audio') {
    const direct = AUDIO_FORMATS.filter((t) => t !== ext);
    return { direct, crossCategory: [], audiobook: [] };
  }

  if (spec.category === 'Video') {
    const direct = VIDEO_FORMATS.filter((t) => t !== ext);
    const crossCategory = ['mp3', 'wav', 'm4a', 'gif'];
    return { direct, crossCategory, audiobook: [] };
  }

  if (spec.category === 'Archives & Packages') {
    const direct = ARCHIVE_OUTPUTS.filter((t) => t !== ext);
    return { direct, crossCategory: [], audiobook: [] };
  }

  if (spec.category === 'Executables & Binaries') {
    if (ext === 'apk') {
      return { direct: [], crossCategory: ['zip'], audiobook: [] };
    }
    if (ext === 'deb') {
      return { direct: [], crossCategory: ['tar', 'zip'], audiobook: [] };
    }
    return { direct: [], crossCategory: [], audiobook: [] };
  }

  return { direct: [], crossCategory: [], audiobook: [] };
}

export function isBrowserNativeConversion(sourceExt: string, targetExt: string): boolean {
  const s = normalizeExt(sourceExt);
  const t = normalizeExt(targetExt);

  // Images in browser Canvas + pdf-lib
  const browserImgIn = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg', 'ico'];
  const browserImgOut = ['png', 'jpg', 'webp', 'bmp', 'ico', 'pdf'];
  if (browserImgIn.includes(s) && browserImgOut.includes(t)) return true;

  // Spreadsheets & Structured Data in browser (SheetJS, js-yaml, XML/SQL)
  const browserData = ['xlsx', 'xls', 'ods', 'csv', 'tsv', 'json', 'yaml', 'yml', 'xml', 'sql'];
  if (browserData.includes(s) && browserData.includes(t)) return true;
  if (['csv', 'tsv', 'xlsx', 'xls'].includes(s) && ['html', 'md', 'pdf'].includes(t)) return true;

  // Documents in browser (pdf-lib, pdfjs-dist, jszip)
  if (s === 'pdf' && ['png', 'jpg', 'webp', 'txt', 'md', 'docx', 'xlsx', 'html'].includes(t)) return true;
  if (['txt', 'md', 'html'].includes(s) && ['pdf', 'txt', 'md', 'html', 'docx'].includes(t)) return true;
  if (['docx', 'epub'].includes(s) && ['txt', 'md', 'pdf'].includes(t)) return true;

  // APK / ZIP inspection in browser
  if (s === 'apk' && t === 'zip') return true;
  if (s === 'zip' && t === 'zip') return true;

  // Audio -> WAV in browser via Web Audio API
  if (['mp3', 'wav', 'ogg', 'm4a', 'webm'].includes(s) && t === 'wav') return true;

  return false;
}

export function evaluateConversion(sourceRaw: string, targetRaw: string): ConversionEvaluation {
  const source = normalizeExt(sourceRaw);
  const target = normalizeExt(targetRaw);
  const srcSpec = FORMAT_BY_EXT[source];
  const tgtSpec = FORMAT_BY_EXT[target];

  if (!source || !target) {
    return {
      source,
      target,
      allowed: false,
      executionMode: 'unsupported',
      relation: 'Unsupported',
      engine: 'Rules Engine',
      title: 'Missing format selection',
      reason: 'Select both a source extension and target extension to validate compatibility.',
    };
  }

  if (source === target) {
    return {
      source,
      target,
      allowed: false,
      executionMode: 'unsupported',
      relation: 'Unsupported',
      engine: 'Rules Engine',
      title: 'Identical source and target format',
      reason: `.${source} and .${target} are already the same format. Choose a different output format or use the PDF Toolkit for optimization.`,
    };
  }

  // Specific Guardrail 1: .exe <-> .apk and Cross-OS Executable Binaries
  if (
    (source === 'exe' && target === 'apk') ||
    (source === 'apk' && target === 'exe')
  ) {
    return {
      source,
      target,
      allowed: false,
      executionMode: 'unsupported',
      relation: 'Unsupported',
      engine: 'Binary Guardrail',
      title: 'Unsupported Cross-OS Binary Conversion (.exe ↔ .apk)',
      reason:
        'Windows PE executables (.exe) and Android Dalvik/ART packages (.apk) target completely different operating system kernels, CPU ABIs, system libraries, and UI frameworks. A 1-to-1 binary conversion is technically impossible.',
      recommendation:
        'To run Windows .exe apps on Android, use a compatibility layer such as Winlator or Wine. To run Android .apk apps on Windows, use an Android emulator or Windows Subsystem for Android. Otherwise, recompile the app from cross-platform source code (Flutter, React Native, Unity). You can still inspect .apk internals here by converting .apk → .zip.',
    };
  }

  if (BINARY_FORMATS.includes(source) && BINARY_FORMATS.includes(target)) {
    return {
      source,
      target,
      allowed: false,
      executionMode: 'unsupported',
      relation: 'Unsupported',
      engine: 'Binary Guardrail',
      title: `Incompatible OS Binary Targets (.${source} → .${target})`,
      reason: `.${source} and .${target} are platform-specific compiled binaries or OS installers bound to incompatible kernels, executable headers, and runtime frameworks.`,
      recommendation:
        'Rebuild from source code targeting the destination OS, or run inside a virtual machine or compatibility container. For .apk or .deb files, extract as .zip / .tar to inspect packaged assets.',
    };
  }

  if (source === 'exe' || source === 'dmg' || source === 'msi') {
    return {
      source,
      target,
      allowed: false,
      executionMode: 'unsupported',
      relation: 'Unsupported',
      engine: 'Binary Guardrail',
      title: `Compiled System Binary (.${source}) Cannot Be Converted to .${target}`,
      reason: `A .${source} file contains compiled machine code or OS installer metadata rather than portable document, media, or tabular data.`,
      recommendation:
        'Run the executable natively on its target OS or inspect binary headers using dedicated reverse-engineering or package tools.',
    };
  }

  if (source === 'apk' && target !== 'zip') {
    return {
      source,
      target,
      allowed: false,
      executionMode: 'unsupported',
      relation: 'Unsupported',
      engine: 'Package Guardrail',
      title: `Android Package (.apk) Only Supports Archive Inspection`,
      reason: `An .apk is a signed ZIP-based Android application container holding Dalvik bytecode (classes.dex), AndroidManifest.xml, and compiled resources. It cannot be converted directly into .${target}.`,
      recommendation:
        'Select .zip as the target format to unpack and inspect the APK manifest, signatures, and resource assets safely.',
    };
  }

  if (BINARY_FORMATS.includes(target)) {
    return {
      source,
      target,
      allowed: false,
      executionMode: 'unsupported',
      relation: 'Unsupported',
      engine: 'Binary Guardrail',
      title: `Cannot Compile .${source} Into Platform Binary .${target}`,
      reason: `Generating a valid .${target} requires a dedicated compiler, SDK toolchain, and OS code signing—not a file format conversion.`,
      recommendation:
        target === 'apk'
          ? 'Package web/source projects with Android Studio, Gradle, or Capacitor/Flutter.'
          : 'Use the native platform build toolchain (e.g., Inno Setup, PyInstaller, Xcode, or dpkg-deb).',
    };
  }

  // Specific Guardrail 2: Audio -> Image
  if (srcSpec?.category === 'Audio' && tgtSpec?.category === 'Images & Vector') {
    return {
      source,
      target,
      allowed: false,
      executionMode: 'unsupported',
      relation: 'Unsupported',
      engine: 'Media Guardrail',
      title: `No Visual Pixel Data in Audio (.${source} → .${target})`,
      reason: `Raw audio waveforms (.${source}) encode time-domain acoustic pressure samples and contain no 2D visual pixel frames to convert into .${target}.`,
      recommendation:
        'If you need a visual representation of audio, render a spectrogram or waveform plot via FFmpeg (`showwavespic` filter) rather than format conversion.',
    };
  }

  // Specific Guardrail 3: PDF / Documents -> Video
  if (srcSpec?.category === 'Documents & E-Books' && tgtSpec?.category === 'Video') {
    return {
      source,
      target,
      allowed: false,
      executionMode: 'unsupported',
      relation: 'Unsupported',
      engine: 'Media Guardrail',
      title: `Static Document Cannot Transcode Directly to Video (.${source} → .${target})`,
      reason: `Static document layouts (.${source}) have no frame rate, temporal timeline, or audio track required for direct video container transcoding (.${target}).`,
      recommendation:
        'Convert pages to PNG images via the PDF Toolkit, narrate the text in Audiobook Studio, and compose slides + narration in a video editor or FFmpeg slideshow pipeline.',
    };
  }

  // Specific Guardrail 4: Image -> Audio / Video
  if (srcSpec?.category === 'Images & Vector' && (tgtSpec?.category === 'Audio' || tgtSpec?.category === 'Video')) {
    return {
      source,
      target,
      allowed: false,
      executionMode: 'unsupported',
      relation: 'Unsupported',
      engine: 'Media Guardrail',
      title: `Still Image Lacks Temporal Media Stream (.${source} → .${target})`,
      reason: `A single raster/vector image (.${source}) contains no audio waveform or multi-frame motion stream.`,
      recommendation:
        tgtSpec.category === 'Audio'
          ? 'To hear text inside a scanned image, first extract text via OCR (.txt/.pdf) and send it to Audiobook Studio.'
          : 'Use a video editor or FFmpeg loop filter to hold a still image over a fixed duration.',
    };
  }

  // Check valid targets
  const valid = getValidTargets(source);
  const inBrowser = isBrowserNativeConversion(source, target);

  if (valid.direct.includes(target)) {
    return {
      source,
      target,
      allowed: true,
      executionMode: inBrowser ? 'browser' : 'worker-pipeline',
      relation: 'Direct',
      engine: inBrowser ? `Browser Native (${tgtSpec?.engine.split('/')[0].trim() || 'WASM'})` : (tgtSpec?.engine || 'Worker Pipeline'),
      title: `Direct ${srcSpec?.category || 'Format'} Conversion`,
      reason: inBrowser
        ? `Supported directly in-browser with zero external upload; original timestamp and document metadata are preserved.`
        : `Supported via asynchronous Celery/FastAPI worker pipeline (${tgtSpec?.engine || 'FFmpeg / LibreOffice'}).`,
    };
  }

  if (valid.crossCategory.includes(target)) {
    const isApkInspect = source === 'apk' && target === 'zip';
    const isOcr = srcSpec?.category === 'Images & Vector' && target === 'txt';
    return {
      source,
      target,
      allowed: true,
      executionMode: inBrowser ? 'browser' : 'worker-pipeline',
      relation: isApkInspect ? 'Package Inspection' : 'Cross-Category Extraction',
      engine: isApkInspect
        ? 'JSZip Archive Inspector'
        : isOcr
          ? 'Tesseract OCR Pipeline'
          : inBrowser
            ? 'Browser Extraction Engine'
            : srcSpec?.category === 'Video'
              ? 'FFmpeg Demux / Transcode'
              : 'PyMuPDF / Worker Pipeline',
      title: isApkInspect
        ? 'APK Package Inspection (.apk → .zip)'
        : isOcr
          ? 'Optical Character Recognition (Image → Text)'
          : `Cross-Category Extraction (.${source} → .${target})`,
      reason: isApkInspect
        ? 'Unpacks the Android ZIP container safely so you can inspect AndroidManifest.xml, classes.dex, and compiled assets.'
        : isOcr
          ? 'Runs OCR text recognition over image pixels to extract searchable UTF-8 text.'
          : `Extracts compatible streams or rendered pages from .${source} into .${target}.`,
    };
  }

  if (valid.audiobook.includes(target)) {
    return {
      source,
      target,
      allowed: true,
      executionMode: 'worker-pipeline',
      relation: 'Audiobook TTS',
      engine: 'Kokoro-82M / Edge-TTS + mutagen',
      title: `Document-to-Audiobook Synthesis (.${source} → .${target})`,
      reason:
        'Extracts clean chapter text, strips running headers and page numbers, and synthesizes multi-chapter narration. Open Audiobook Studio for instant live browser TTS preview.',
    };
  }

  return {
    source,
    target,
    allowed: false,
    executionMode: 'unsupported',
    relation: 'Unsupported',
    engine: 'Rules Engine',
    title: `Incompatible Conversion Path (.${source} → .${target})`,
    reason: `There is no direct structural mapping between ${srcSpec?.category || `.${source}`} and ${tgtSpec?.category || `.${target}`}.`,
    recommendation:
      valid.direct.length > 0
        ? `Valid targets for .${source} include: ${[...valid.direct, ...valid.crossCategory, ...valid.audiobook].slice(0, 6).map((e) => `.${e}`).join(', ')}.`
        : 'Inspect the Format Matrix tab for supported container workflows.',
  };
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, i);
  return `${val < 10 && i > 0 ? val.toFixed(2) : val.toFixed(1)} ${units[i]}`;
}

export function formatTimestamp(ms: number): string {
  const d = new Date(ms || Date.now());
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}
