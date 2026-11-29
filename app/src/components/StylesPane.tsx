import React from 'react';
import type { Editor } from '@tiptap/react';
import { X, Plus, Pencil, Trash2, RefreshCw } from 'lucide-react';
import {
  DocDesign, allStyles, effectiveProps, getActiveStyleId, applyStyle, applyCharacterStyle, CHARACTER_STYLES,
  clearStyleFromDocument, propsFromSelection,
} from '../services/docStyles';
import { previewStyle } from './StylePreview';

interface Props {
  editor: Editor | null;
  design?: DocDesign;
  onChangeDesign: (design: DocDesign) => void;
  onClose: () => void;
}

export const openStyleDialog = (detail: { mode: 'modify' | 'create'; id?: string }) =>
  window.dispatchEvent(new CustomEvent('wordo:style-dialog', { detail }));

export const StylesPane: React.FC<Props> = ({ editor, design, onChangeDesign, onClose }) => {
  // Re-render when the selection moves so the current style stays highlighted
  const [, tick] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => {
    if (!editor) return;
    editor.on('selectionUpdate', tick);
    editor.on('transaction', tick);
    return () => { editor.off('selectionUpdate', tick); editor.off('transaction', tick); };
  }, [editor]);

  const active = editor ? getActiveStyleId(editor) : 'Normal';
  const styles = allStyles(design);

  const updateToMatch = () => {
    if (!editor) return;
    const next: DocDesign = { ...(design || {}), overrides: { ...(design?.overrides || {}), [active]: propsFromSelection(editor, design) } };
    onChangeDesign(next);
  };

  const remove = (id: string) => {
    if (!editor) return;
    clearStyleFromDocument(editor, id);
    onChangeDesign({
      ...(design || {}),
      custom: (design?.custom || []).filter((s) => s.id !== id),
      overrides: Object.fromEntries(Object.entries(design?.overrides || {}).filter(([k]) => k !== id)),
    });
  };

  return (
    <aside className="w-80 bg-[var(--surface-primary)] border-l border-[var(--border-color)] flex flex-col h-full shadow-sm z-10 select-none text-xs">
      <div className="h-9 px-3 border-b border-[var(--border-color)] flex items-center justify-between bg-[var(--surface-secondary)]">
        <div className="font-semibold text-[var(--text-primary)]">Styles</div>
        <button onClick={onClose} title="Close" className="p-1 rounded hover:bg-[var(--hover-bg)] text-[var(--text-primary)]">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-1">
        {styles.map((s) => {
          const props = effectiveProps(design, s.id);
          const isActive = active === s.id;
          return (
            <div
              key={s.id}
              className={`group flex items-center justify-between px-3 py-1.5 cursor-pointer ${isActive ? 'bg-[var(--selection-bg)]' : 'hover:bg-[var(--hover-bg)]'}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor && applyStyle(editor, design, s.id)}
            >
              <div className="min-w-0 text-[var(--text-primary)] truncate" style={previewStyle(props, 15)}>
                {s.name}
              </div>
              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 flex-shrink-0">
                <button
                  title="Modify…" className="p-1 rounded hover:bg-[var(--hover-bg)]"
                  onClick={(e) => { e.stopPropagation(); openStyleDialog({ mode: 'modify', id: s.id }); }}
                ><Pencil className="w-3 h-3" /></button>
                {!s.builtIn && (
                  <button
                    title="Delete style" className="p-1 rounded hover:text-red-600"
                    onClick={(e) => { e.stopPropagation(); remove(s.id); }}
                  ><Trash2 className="w-3 h-3" /></button>
                )}
              </div>
            </div>
          );
        })}

        <div className="px-3 pt-3 pb-1 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Character formatting</div>
        {CHARACTER_STYLES.map((c) => (
          <div
            key={c.id}
            className="px-3 py-1.5 cursor-pointer hover:bg-[var(--hover-bg)] text-[var(--text-primary)]"
            style={previewStyle(c.props)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor && applyCharacterStyle(editor, c.id)}
          >
            {c.name}
          </div>
        ))}
      </div>

      <div className="border-t border-[var(--border-color)] p-2 flex items-center gap-1.5">
        <button
          onClick={() => openStyleDialog({ mode: 'create' })}
          onMouseDown={(e) => e.preventDefault()}
          className="flex items-center gap-1 h-7 px-2 rounded-[var(--radius-md)] border border-[var(--border-color)] hover:bg-[var(--hover-bg)] text-[var(--text-primary)]"
          title="Create a new style from the formatting at the cursor"
        >
          <Plus className="w-3 h-3" /> New style
        </button>
        <button
          onClick={updateToMatch}
          onMouseDown={(e) => e.preventDefault()}
          className="flex items-center gap-1 h-7 px-2 rounded-[var(--radius-md)] border border-[var(--border-color)] hover:bg-[var(--hover-bg)] text-[var(--text-primary)]"
          title="Update the current style to match the formatting at the cursor"
        >
          <RefreshCw className="w-3 h-3" /> Update to match
        </button>
      </div>
    </aside>
  );
};
