import React, { useEffect, useState } from 'react';
import { X, Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight, AlignJustify } from 'lucide-react';
import { CLOUD_FONTS, STANDARD_FONTS } from './RibbonToolbar';
import { useUserFonts } from '../services/userFonts';
import { StyleProps, stylePropsToCss } from '../services/docStyles';
import { previewStyle } from './StylePreview';

interface Props {
  open: boolean;
  mode: 'modify' | 'create';
  name: string;
  initial: StyleProps;
  onSave: (name: string, props: StyleProps) => void;
  onClose: () => void;
}

const inputCls =
  'h-7 px-2 rounded-[var(--radius-sm)] border border-[var(--border-color)] bg-[var(--surface-primary)] text-[var(--text-primary)] text-xs';
const toggleCls = (on: boolean) =>
  `p-1.5 rounded border ${on ? 'border-[var(--accent-color)] bg-[var(--selection-bg)] text-[var(--accent-color)]' : 'border-[var(--border-color)] hover:bg-[var(--hover-bg)] text-[var(--text-primary)]'}`;

export const ModifyStyleDialog: React.FC<Props> = ({ open, mode, name, initial, onSave, onClose }) => {
  const myFonts = useUserFonts();
  const [label, setLabel] = useState(name);
  const [p, setP] = useState<StyleProps>(initial);

  useEffect(() => {
    if (open) { setLabel(name); setP(initial); }
  }, [open, name, initial]);

  if (!open) return null;
  const set = (patch: Partial<StyleProps>) => setP((prev) => ({ ...prev, ...patch }));
  const num = (v: string) => (v === '' || !isFinite(parseFloat(v)) ? undefined : parseFloat(v));
  const fontList = [...myFonts.map((m) => m.family), ...STANDARD_FONTS, ...CLOUD_FONTS];
  const fontOptions = p.fontFamily && !fontList.includes(p.fontFamily) ? [p.fontFamily, ...fontList] : fontList;
  const canSave = mode === 'modify' || label.trim().length > 0;

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/40" onMouseDown={onClose}>
      <div
        className="w-[460px] max-w-[94vw] max-h-[88vh] flex flex-col rounded-[var(--radius-lg,12px)] border border-[var(--border-color)] bg-[var(--surface-primary,#fff)] text-[var(--text-primary)] shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={mode === 'create' ? 'Create New Style' : 'Modify Style'}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-color)]">
          <h2 className="text-sm font-semibold">{mode === 'create' ? 'Create New Style from Formatting' : `Modify Style: ${name}`}</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-[var(--hover-bg)]" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-3 space-y-3 overflow-y-auto text-xs">
          {mode === 'create' && (
            <label className="flex items-center gap-2">
              <span className="w-24 text-[var(--text-secondary)]">Name</span>
              <input autoFocus className={`${inputCls} flex-1`} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Style name" />
            </label>
          )}

          <div className="flex items-center gap-2">
            <span className="w-24 text-[var(--text-secondary)]">Font</span>
            <select className={`${inputCls} flex-1`} value={p.fontFamily || ''} onChange={(e) => set({ fontFamily: e.target.value || undefined })}>
              <option value="">(Document default)</option>
              {fontOptions.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
            <input
              className={`${inputCls} w-16`} type="number" min={1} max={400} step={0.5} placeholder="pt"
              value={p.fontSize ?? ''} onChange={(e) => set({ fontSize: num(e.target.value) })} title="Font size (pt)"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="w-24 text-[var(--text-secondary)]">Format</span>
            <button className={toggleCls(!!p.bold)} onClick={() => set({ bold: p.bold ? undefined : true })} title="Bold"><Bold className="w-3.5 h-3.5" /></button>
            <button className={toggleCls(!!p.italic)} onClick={() => set({ italic: p.italic ? undefined : true })} title="Italic"><Italic className="w-3.5 h-3.5" /></button>
            <button className={toggleCls(!!p.underline)} onClick={() => set({ underline: p.underline ? undefined : true })} title="Underline"><Underline className="w-3.5 h-3.5" /></button>
            <input
              type="color" className="h-7 w-9 rounded border border-[var(--border-color)] bg-transparent p-0.5" title="Font colour"
              value={/^#[0-9a-fA-F]{6}$/.test(p.color || '') ? p.color : '#000000'} onChange={(e) => set({ color: e.target.value })}
            />
            {p.color && <button className="text-[10px] text-[var(--text-secondary)] underline" onClick={() => set({ color: undefined })}>auto</button>}
            <span className="w-3" />
            {([['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight], ['justify', AlignJustify]] as const).map(([a, Icon]) => (
              <button key={a} className={toggleCls(p.align === a)} onClick={() => set({ align: p.align === a ? undefined : a })} title={`Align ${a}`}>
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="w-24 text-[var(--text-secondary)]">Spacing</span>
            <select className={`${inputCls} w-24`} value={p.lineHeight ?? ''} onChange={(e) => set({ lineHeight: num(e.target.value) })} title="Line spacing">
              <option value="">Line: auto</option>
              {[1, 1.08, 1.15, 1.5, 2, 2.5, 3].map((v) => <option key={v} value={v}>{v === 1 ? 'Single' : `${v}`}</option>)}
            </select>
            <input className={`${inputCls} w-20`} type="number" min={0} max={200} step={1} placeholder="Before"
              value={p.spaceBefore ?? ''} onChange={(e) => set({ spaceBefore: num(e.target.value) })} title="Space before (pt)" />
            <input className={`${inputCls} w-20`} type="number" min={0} max={200} step={1} placeholder="After"
              value={p.spaceAfter ?? ''} onChange={(e) => set({ spaceAfter: num(e.target.value) })} title="Space after (pt)" />
          </div>

          <div className="rounded border border-[var(--border-color)] p-3 bg-white text-black overflow-hidden" aria-label="Preview">
            <div style={{ ...previewStyle(p, 28), textAlign: p.align }}>
              {label || name || 'Style'} — The quick brown fox jumps over the lazy dog
            </div>
          </div>
          <div className="text-[10px] text-[var(--text-muted)] break-words">{stylePropsToCss(p).join('; ')}</div>
        </div>

        <div className="flex items-center justify-end gap-2 px-4 py-2.5 border-t border-[var(--border-color)] text-xs">
          <button onClick={onClose} className="h-7 px-3 rounded-[var(--radius-md)] border border-[var(--border-color)] hover:bg-[var(--hover-bg)]">Cancel</button>
          <button
            disabled={!canSave}
            onClick={() => onSave(label.trim() || name, p)}
            className="h-7 px-3 rounded-[var(--radius-md)] bg-[var(--accent-color)] text-white font-medium disabled:opacity-50"
          >
            {mode === 'create' ? 'Create' : 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
};
