import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

// Word's Show/Hide ¶: paragraph marks, dots for spaces, arrows for tabs, ↵ for line breaks, ¤ for end of cell.
// Marks are decorations only; they never change the document or its layout.
interface MarksState { visible: boolean; deco: DecorationSet }

export const formattingMarksKey = new PluginKey<MarksState>('wordoFormattingMarks');
const STORAGE_KEY = 'wordo.showFormattingMarks';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    formattingMarks: { toggleFormattingMarks: () => ReturnType };
  }
}

export const formattingMarksVisible = (state: any): boolean => !!formattingMarksKey.getState(state)?.visible;

function widget(text: string, cls: string) {
  return () => {
    const el = document.createElement('span');
    el.className = cls;
    el.textContent = text;
    el.setAttribute('aria-hidden', 'true');
    return el;
  };
}

function build(doc: any): DecorationSet {
  const decos: Decoration[] = [];
  doc.descendants((node: any, pos: number, parent: any, index: number) => {
    if (node.isTextblock) {
      const inCell = parent && (parent.type.name === 'tableCell' || parent.type.name === 'tableHeader');
      const lastInCell = inCell && index === parent.childCount - 1;
      decos.push(Decoration.widget(pos + node.nodeSize - 1, widget(lastInCell ? '¤' : '¶', 'wordo-mark-para'), { side: 10, key: `p${pos}` }));
    }
    if (node.isText && node.text) {
      for (let i = 0; i < node.text.length; i++) {
        const ch = node.text[i];
        if (ch === ' ') decos.push(Decoration.inline(pos + i, pos + i + 1, { class: 'wordo-mark-space' }));
        else if (ch === '\u00a0') decos.push(Decoration.inline(pos + i, pos + i + 1, { class: 'wordo-mark-nbsp' }));
      }
    }
    if (node.type.name === 'hardBreak') {
      decos.push(Decoration.widget(pos, widget('↵', 'wordo-mark-break'), { side: -1, key: `b${pos}` }));
    }
    return true;
  });
  return DecorationSet.create(doc, decos);
}

export const FormattingMarks = Extension.create({
  name: 'formattingMarks',

  addCommands() {
    return {
      toggleFormattingMarks:
        () =>
        ({ tr, state, dispatch }) => {
          const next = !formattingMarksVisible(state);
          try { localStorage.setItem(STORAGE_KEY, next ? '1' : '0'); } catch { /* storage unavailable */ }
          dispatch?.(tr.setMeta(formattingMarksKey, next));
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      'Mod-Shift-8': () => this.editor.commands.toggleFormattingMarks(),
      'Mod-Shift-*': () => this.editor.commands.toggleFormattingMarks(),
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<MarksState>({
        key: formattingMarksKey,
        state: {
          init: (_, state) => {
            let visible = false;
            try { visible = localStorage.getItem(STORAGE_KEY) === '1'; } catch { /* ignore */ }
            return { visible, deco: visible ? build(state.doc) : DecorationSet.empty };
          },
          apply: (tr, prev, _old, newState) => {
            const toggled = tr.getMeta(formattingMarksKey);
            const visible = toggled === undefined ? prev.visible : !!toggled;
            if (!visible) return { visible, deco: DecorationSet.empty };
            if (toggled !== undefined || tr.docChanged) return { visible, deco: build(newState.doc) };
            return prev;
          },
        },
        props: {
          decorations: (state) => formattingMarksKey.getState(state)?.deco ?? null,
          attributes: (state) => (formattingMarksVisible(state) ? { class: 'wordo-show-marks' } : {}),
        },
      }),
    ];
  },
});
