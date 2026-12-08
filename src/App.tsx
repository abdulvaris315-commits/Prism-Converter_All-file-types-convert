/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { PrecisionWorkspaceTab } from './components/PrecisionWorkspaceTab';
import { UniversalConverterTab } from './components/UniversalConverterTab';
import { PdfToolkitTab } from './components/PdfToolkitTab';
import { AudiobookStudioTab } from './components/AudiobookStudioTab';
import { PWAInstallButton, OfflineIndicator, usePWAInstall } from './components/PWAControls';

type WorkspaceTab = 'workspace' | 'files' | 'pdf' | 'audiobook';

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'files', label: 'Convert Files' },
  { id: 'pdf', label: 'PDF Tools' },
  { id: 'audiobook', label: 'Audiobook' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('workspace');
  const [audiobookIncomingFile, setAudiobookIncomingFile] = useState<File | null>(null);
  const [openPickerSignal, setOpenPickerSignal] = useState(0);
  const { isInstallable, isInstalled, isIOS } = usePWAInstall();

  const handleSendToAudiobook = (file: File) => {
    setAudiobookIncomingFile(file);
    setActiveTab('audiobook');
  };

  const handleQuickAddFiles = () => {
    setActiveTab('files');
    setOpenPickerSignal((n) => n + 1);
  };

  const showInstallInHeader = !isInstalled && (isInstallable || isIOS);

  return (
    <div className="min-h-screen relative overflow-x-clip bg-[#eef3fb] text-slate-900 flex flex-col">
      {/* Live Light Ambient Blurred Gradient Layers */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div
          className="animate-drift-a absolute -top-32 -left-24 w-[560px] h-[560px] rounded-full opacity-75 blur-[110px]"
          style={{ background: 'radial-gradient(circle, #bfdbfe 0%, transparent 70%)' }}
        />
        <div
          className="animate-drift-b absolute top-1/4 -right-28 w-[540px] h-[540px] rounded-full opacity-70 blur-[120px]"
          style={{ background: 'radial-gradient(circle, #ddd6fe 0%, transparent 70%)' }}
        />
        <div
          className="animate-drift-a absolute -bottom-40 left-1/3 w-[600px] h-[440px] rounded-full opacity-65 blur-[115px]"
          style={{ background: 'radial-gradient(circle, #bae6fd 0%, transparent 72%)' }}
        />
      </div>

      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-30 glass-nav">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-Element Brand Title */}
          <button
            type="button"
            onClick={() => setActiveTab('workspace')}
            className="text-lg font-bold tracking-tight text-slate-900 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            PrismConvert
          </button>

          {/* Zone 2: 4 Clean Single-Line Navigation Links */}
          <nav
            aria-label="Primary Workspace"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-underline"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-blue-600 rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action (PWA Install when available, else Add Files) */}
          <div className="shrink-0">
            {showInstallInHeader ? (
              <PWAInstallButton />
            ) : (
              <button
                type="button"
                onClick={handleQuickAddFiles}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] transition-all shadow-xs whitespace-nowrap shrink-0"
              >
                Add Files
              </button>
            )}
          </div>
        </div>

        {/* Compact Mobile Navigation Row */}
        <nav
          aria-label="Mobile Workspace"
          className="md:hidden border-t border-slate-200/70 px-4 py-1.5 flex items-center gap-4 overflow-x-auto text-xs font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={`m-${item.id}`}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors ${
                  isActive ? 'text-blue-700 font-semibold' : 'text-slate-500'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Workspace Viewport */}
      <main className="relative z-10 flex-1 w-full max-w-[1280px] mx-auto px-5 sm:px-8 py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'workspace' && <PrecisionWorkspaceTab />}
            {activeTab === 'files' && (
              <UniversalConverterTab
                onSendToAudiobook={handleSendToAudiobook}
                openPickerSignal={openPickerSignal}
              />
            )}
            {activeTab === 'pdf' && (
              <PdfToolkitTab onSendToAudiobook={handleSendToAudiobook} />
            )}
            {activeTab === 'audiobook' && (
              <AudiobookStudioTab
                incomingFile={audiobookIncomingFile}
                onConsumeIncomingFile={() => setAudiobookIncomingFile(null)}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Offline Status Toast */}
      <OfflineIndicator />

      {/* Quiet Footer */}
      <footer className="relative z-10 border-t border-slate-200/70 mt-10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>PrismConvert · Offline conversion workspace</span>
          <span>Conversions, history, and favourites stay on your device</span>
        </div>
      </footer>
    </div>
  );
}
