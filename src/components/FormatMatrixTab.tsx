import React, { useState, useMemo } from 'react';
import { Search } from 'lucide-react';
import {
  FORMAT_SPECS,
  FormatCategory,
  getValidTargets,
} from '../lib/conversionMatrix';

const CATEGORIES: ('All' | FormatCategory)[] = [
  'All',
  'Documents & E-Books',
  'Spreadsheets & Data',
  'Images & Vector',
  'Audio',
  'Video',
  'Archives & Packages',
  'Executables & Binaries',
];

export const FormatMatrixTab: React.FC = () => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | FormatCategory>('All');

  const filteredFormats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FORMAT_SPECS.filter((f) => {
      if (category !== 'All' && f.category !== category) return false;
      if (!q) return true;
      return (
        f.ext.includes(q) ||
        f.label.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.notes.toLowerCase().includes(q)
      );
    });
  }, [search, category]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Supported Formats
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Look up any file extension to see what formats it can be converted to and which system files are blocked.
          </p>
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          {filteredFormats.length} of {FORMAT_SPECS.length} formats shown
        </span>
      </div>

      <section className="glass-surface rounded-3xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search formats (e.g. pdf, mp4, xlsx, apk)..."
              className="w-full bg-white/85 border border-slate-200 rounded-xl pl-10 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/70 border border-slate-200/80">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'Documents & E-Books'
                  ? 'Documents'
                  : cat === 'Spreadsheets & Data'
                    ? 'Spreadsheets'
                    : cat === 'Images & Vector'
                      ? 'Images'
                      : cat === 'Archives & Packages'
                        ? 'Archives'
                        : cat === 'Executables & Binaries'
                          ? 'Apps & System'
                          : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 text-xs font-semibold text-slate-500">
                <th className="py-3 pr-4">Format</th>
                <th className="py-3 pr-4">Type</th>
                <th className="py-3 pr-4">Can Convert To</th>
                <th className="py-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 text-xs">
              {filteredFormats.map((spec) => {
                const targets = getValidTargets(spec.ext);
                const allTargets = [
                  ...targets.direct,
                  ...targets.crossCategory,
                  ...targets.audiobook,
                ];
                const isBlockedBinary = allTargets.length === 0;

                return (
                  <tr
                    key={spec.ext}
                    className="hover:bg-white/60 transition-colors align-top"
                  >
                    <td className="py-3 pr-4 font-semibold text-blue-700 whitespace-nowrap">
                      .{spec.ext.toUpperCase()}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{spec.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{spec.category}</div>
                    </td>
                    <td className="py-3 pr-4 max-w-sm">
                      {isBlockedBinary ? (
                        <span className="text-rose-700 font-medium">
                          Not convertible (platform system file)
                        </span>
                      ) : (
                        <div className="text-slate-700 leading-relaxed">
                          {allTargets
                            .slice(0, 9)
                            .map((t) => `.${t.toUpperCase()}`)
                            .join(' · ')}
                          {allTargets.length > 9 && (
                            <span className="text-slate-400"> +{allTargets.length - 9} more</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 text-slate-600 leading-relaxed min-w-[220px]">
                      {spec.notes}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredFormats.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-500">
              No formats found for “{search}”.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
