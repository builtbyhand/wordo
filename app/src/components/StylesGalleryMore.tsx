import React, { useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { ChevronDown } from 'lucide-react';
import { DocDesign, allStyles, effectiveProps, getActiveStyleId, applyStyle, applyCharacterStyle, CHARACTER_STYLES } from '../services/docStyles';
import { previewStyle } from './StylePreview';
import { openStyleDialog } from './StylesPane';

interface Props { editor: Editor; design?: DocDesign }

/** The "more styles" arrow at the end of the Styles gallery, like Word's. */
export const StylesGalleryMore: React.FC<Props> = ({ editor, design }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const active = getActiveStyleId(editor);

  return (
    <div className="relative self-stretch" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        onMouseDown={(e) => e.preventDefault()}
        title="More styles"
        className="h-full px-0.5 rounded border border-[var(--border-color)] hover:bg-[var(--hover-bg)] text-[var(--text-primary)] transition-colors"
      >
        <ChevronDown className="w-3 h-3 opacity-70" />
      </button>
      {open && (
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="absolute right-0 top-full mt-1 p-1 bg-white dark:bg-[#252423] border border-[var(--border-color)] rounded-md shadow-2xl z-50 w-60 max-h-80 overflow-y-auto text-xs"
        >
          {allStyles(design).map((s) => (
            <button
              key={s.id}
              onClick={() => { applyStyle(editor, design, s.id); setOpen(false); }}
              className={`w-full text-left px-2 py-1 rounded truncate ${active === s.id ? 'bg-[var(--selection-bg)] text-[var(--accent-color)]' : 'hover:bg-[var(--hover-bg)] text-[var(--text-primary)]'}`}
              style={previewStyle(effectiveProps(design, s.id), 14)}
            >
              {s.name}
            </button>
          ))}
          <div className="px-2 pt-2 pb-0.5 text-[9px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Character formatting</div>
          {CHARACTER_STYLES.map((c) => (
            <button
              key={c.id}
              onClick={() => { applyCharacterStyle(editor, c.id); setOpen(false); }}
              className="w-full text-left px-2 py-1 rounded hover:bg-[var(--hover-bg)] text-[var(--text-primary)]"
              style={previewStyle(c.props, 14)}
            >
              {c.name}
            </button>
          ))}
          <div className="border-t border-[var(--border-color)] mt-1 pt-1">
            <button
              onClick={() => { openStyleDialog({ mode: 'create' }); setOpen(false); }}
              className="w-full text-left px-2 py-1 rounded hover:bg-[var(--hover-bg)] text-[var(--text-primary)]"
            >
              Create a Style from Selection…
            </button>
            <button
              onClick={() => { window.dispatchEvent(new CustomEvent('wordo:open-styles-pane')); setOpen(false); }}
              className="w-full text-left px-2 py-1 rounded hover:bg-[var(--hover-bg)] text-[var(--text-primary)]"
            >
              Open Styles pane
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
