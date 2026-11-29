import React, { useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { ChevronDown, Check, Palette, Type, LayoutTemplate, Rows3, Stamp, Sparkles } from 'lucide-react';
import {
  DocDesign, THEMES, FONT_SETS, COLOR_SETS, STYLE_SETS, SPACING_PRESETS, effectiveProps, applySpacingToDocument,
} from '../services/docStyles';
import { previewStyle } from './StylePreview';

interface Props {
  editor: Editor;
  pageSettings?: any;
  onUpdatePageSettings?: (settings: any) => void;
}

const WATERMARKS = ['DRAFT', 'CONFIDENTIAL', 'DO NOT COPY', 'SAMPLE', 'URGENT', 'ASAP'];

const btnCls = 'flex flex-col items-center justify-center p-1 px-1.5 rounded hover:bg-[var(--hover-bg)] text-[var(--text-primary)] transition-colors';
const menuCls = 'absolute left-0 top-full mt-1 p-1 bg-white dark:bg-[#252423] border border-[var(--border-color)] rounded-md shadow-2xl z-50 text-xs';
const rowCls = 'w-full flex items-center justify-between p-2 rounded hover:bg-blue-50 dark:hover:bg-blue-900/30 text-left transition-colors';
const divider = <div className="w-[1px] h-10 bg-[var(--border-subtle)] self-center mx-1.5 flex-shrink-0" />;
const groupLabel = (t: string) => <div className="text-[10px] text-[var(--text-muted)] font-medium tracking-wide text-center">{t}</div>;

export const DesignTab: React.FC<Props> = ({ editor, pageSettings, onUpdatePageSettings }) => {
  const design: DocDesign = pageSettings?.design || {};
  const [open, setOpen] = useState<string | null>(null);
  const [custom, setCustom] = useState('');
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(null); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const commit = (patch: Partial<DocDesign>) => onUpdatePageSettings?.({ ...(pageSettings || {}), design: { ...design, ...patch } });
  const setWatermark = (text?: string) => {
    onUpdatePageSettings?.({ ...(pageSettings || {}), watermarkText: text });
    setOpen(null);
  };

  const dropdown = (id: string, title: string, icon: React.ReactNode, label: string, menu: React.ReactNode) => (
    <div className="relative">
      <button
        onClick={() => setOpen(open === id ? null : id)}
        onMouseDown={(e) => e.preventDefault()}
        className={btnCls}
        title={title}
      >
        <div className="h-5 flex items-center justify-center mb-0.5">{icon}</div>
        <span className="text-[10px] flex items-center">{label} <ChevronDown className="w-2.5 h-2.5 ml-0.5 opacity-60" /></span>
      </button>
      {open === id && <div className={menuCls} onMouseDown={(e) => e.preventDefault()}>{menu}</div>}
    </div>
  );

  return (
    <div ref={root} className="flex items-stretch space-x-1 h-full">
      {/* Document Formatting */}
      <div className="flex flex-col justify-between items-center h-full px-1">
        <div className="flex items-center space-x-1">
          {dropdown('themes', 'Themes', <LayoutTemplate className="w-4 h-4 text-[var(--accent-color)]" />, 'Themes',
            <div className="w-64">
              {THEMES.map((t) => {
                const f = FONT_SETS.find((x) => x.id === t.fontsId)!;
                const c = COLOR_SETS.find((x) => x.id === t.colorsId)!;
                return (
                  <button key={t.id} className={rowCls}
                    onClick={() => { commit({ themeId: t.id, fontsId: t.fontsId, colorsId: t.colorsId, styleSetId: t.styleSetId }); setOpen(null); }}>
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-semibold w-8" style={{ color: c.h1, fontFamily: `"${f.heading}", sans-serif` }}>Aa</span>
                      <div>
                        <div className="font-semibold text-[var(--text-primary)]">{t.name}</div>
                        <div className="text-[10px] text-[var(--text-secondary)]">{f.heading} / {f.body}</div>
                      </div>
                    </div>
                    {design.themeId === t.id && <Check className="w-4 h-4 text-[var(--accent-color)]" />}
                  </button>
                );
              })}
              <button className={rowCls} onClick={() => { commit({ themeId: undefined, fontsId: undefined, colorsId: undefined, styleSetId: undefined }); setOpen(null); }}>
                <span className="text-[var(--text-primary)]">Reset to Default Theme</span>
              </button>
            </div>
          )}

          {dropdown('sets', 'Style Sets', <Sparkles className="w-4 h-4 text-purple-600" />, 'Style Sets',
            <div className="w-60">
              {STYLE_SETS.map((s) => (
                <button key={s.id} className={rowCls} onClick={() => { commit({ styleSetId: s.id === 'default' ? undefined : s.id, themeId: undefined }); setOpen(null); }}>
                  <div className="min-w-0">
                    <div className="truncate" style={previewStyle({ ...effectiveProps({ styleSetId: s.id }, 'Heading1'), fontSize: 13, color: undefined, background: undefined }, 14)}>
                      <span className="text-[var(--text-primary)]">Heading</span>
                    </div>
                    <div className="text-[10px] text-[var(--text-secondary)]">{s.name}</div>
                  </div>
                  {(design.styleSetId || 'default') === s.id && <Check className="w-4 h-4 text-[var(--accent-color)]" />}
                </button>
              ))}
            </div>
          )}

          {dropdown('colors', 'Colors', <Palette className="w-4 h-4 text-orange-500" />, 'Colors',
            <div className="w-56">
              {COLOR_SETS.map((c) => (
                <button key={c.id} className={rowCls} onClick={() => { commit({ colorsId: c.id, themeId: undefined }); setOpen(null); }}>
                  <div className="flex items-center gap-2">
                    <div className="flex">
                      {[c.h1, c.h2, c.h3, c.accent].map((col, i) => <span key={i} className="w-3.5 h-3.5 border border-white" style={{ background: col }} />)}
                    </div>
                    <span className="text-[var(--text-primary)]">{c.name}</span>
                  </div>
                  {design.colorsId === c.id && <Check className="w-4 h-4 text-[var(--accent-color)]" />}
                </button>
              ))}
              <button className={rowCls} onClick={() => { commit({ colorsId: undefined, themeId: undefined }); setOpen(null); }}>
                <span className="text-[var(--text-primary)]">Default colors</span>
              </button>
            </div>
          )}

          {dropdown('fonts', 'Fonts', <Type className="w-4 h-4 text-blue-600" />, 'Fonts',
            <div className="w-60">
              {FONT_SETS.map((f) => (
                <button key={f.id} className={rowCls} onClick={() => { commit({ fontsId: f.id, themeId: undefined }); setOpen(null); }}>
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-lg w-8 text-[var(--text-primary)]" style={{ fontFamily: `"${f.heading}", sans-serif` }}>Aa</span>
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--text-primary)] truncate">{f.name}</div>
                      <div className="text-[10px] text-[var(--text-secondary)] truncate">{f.heading} / {f.body}</div>
                    </div>
                  </div>
                  {design.fontsId === f.id && <Check className="w-4 h-4 text-[var(--accent-color)]" />}
                </button>
              ))}
              <button className={rowCls} onClick={() => { commit({ fontsId: undefined, themeId: undefined }); setOpen(null); }}>
                <span className="text-[var(--text-primary)]">Default fonts</span>
              </button>
            </div>
          )}

          {dropdown('spacing', 'Paragraph Spacing', <Rows3 className="w-4 h-4 text-emerald-600" />, 'Paragraph Spacing',
            <div className="w-56">
              {SPACING_PRESETS.map((s) => (
                <button key={s.id} className={rowCls} onClick={() => { commit({ spacingId: s.id === 'default' ? undefined : s.id }); applySpacingToDocument(editor, s); setOpen(null); }}>
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">{s.name}</div>
                    <div className="text-[10px] text-[var(--text-secondary)]">Line {s.lineHeight} · {s.after} pt after</div>
                  </div>
                  {(design.spacingId || 'default') === s.id && <Check className="w-4 h-4 text-[var(--accent-color)]" />}
                </button>
              ))}
            </div>
          )}
        </div>
        {groupLabel('Document Formatting')}
      </div>

      {divider}

      {/* Page Background */}
      <div className="flex flex-col justify-between items-center h-full px-1">
        <div className="flex items-center space-x-1">
          {dropdown('watermark', 'Watermark', <Stamp className="w-4 h-4 text-slate-500" />, 'Watermark',
            <div className="w-52">
              {WATERMARKS.map((w) => (
                <button key={w} className={rowCls} onClick={() => setWatermark(w)}>
                  <span className="text-[var(--text-primary)]">{w}</span>
                  {pageSettings?.watermarkText === w && <Check className="w-4 h-4 text-[var(--accent-color)]" />}
                </button>
              ))}
              <div className="flex items-center gap-1 p-1">
                <input
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && custom.trim()) setWatermark(custom.trim()); }}
                  placeholder="Custom text…"
                  className="h-7 flex-1 min-w-0 px-2 rounded-[var(--radius-sm)] border border-[var(--border-color)] bg-[var(--surface-primary)] text-[var(--text-primary)] text-xs"
                />
                <button
                  disabled={!custom.trim()}
                  onClick={() => setWatermark(custom.trim())}
                  className="h-7 px-2 rounded-[var(--radius-md)] bg-[var(--accent-color)] text-white disabled:opacity-50"
                >Add</button>
              </div>
              <button className={rowCls} onClick={() => setWatermark(undefined)}>
                <span className="text-[var(--text-primary)]">Remove Watermark</span>
              </button>
            </div>
          )}
        </div>
        {groupLabel('Page Background')}
      </div>
    </div>
  );
};
