// Word-style named styles, themes, style sets, fonts, colours and paragraph-spacing presets.
// Everything is stored as plain data in pageSettings.design (so it is saved with the document) and
// turned into one <style> element. Built-in styles that are not changed add no CSS at all, so a document
// looks exactly as before until a style is modified or a theme is chosen.
import type { Editor } from '@tiptap/react';
import { getFontFallback } from '../extensions/typography';
import { wordToCssLineHeight } from './fontMetrics';

export interface Border { width: number; color: string; style?: 'solid' | 'double' | 'dashed' }
export interface StyleProps {
  fontFamily?: string; fontSize?: number; color?: string;
  bold?: boolean; italic?: boolean; underline?: boolean; allCaps?: boolean; smallCaps?: boolean; letterSpacing?: number;
  align?: 'left' | 'center' | 'right' | 'justify';
  lineHeight?: number;            // Word line multiple (1.0 = single)
  spaceBefore?: number; spaceAfter?: number; // points
  indentLeft?: number;            // px
  borderTop?: Border; borderBottom?: Border; background?: string;
}
export type StyleBlock = 'p' | 'h1' | 'h2' | 'h3' | 'quote';
export interface StyleDef { id: string; name: string; block: StyleBlock; builtIn: boolean; props: StyleProps }
export interface DocDesign {
  themeId?: string; fontsId?: string; colorsId?: string; styleSetId?: string; spacingId?: string;
  overrides?: Record<string, StyleProps>;
  custom?: StyleDef[];
}

const ACCENT = '#007AFF';

export const BUILT_IN_STYLES: StyleDef[] = [
  { id: 'Normal', name: 'Normal', block: 'p', builtIn: true, props: {} },
  { id: 'NoSpacing', name: 'No Spacing', block: 'p', builtIn: true, props: { lineHeight: 1, spaceBefore: 0, spaceAfter: 0 } },
  { id: 'Heading1', name: 'Heading 1', block: 'h1', builtIn: true, props: {} },
  { id: 'Heading2', name: 'Heading 2', block: 'h2', builtIn: true, props: {} },
  { id: 'Heading3', name: 'Heading 3', block: 'h3', builtIn: true, props: {} },
  { id: 'Title', name: 'Title', block: 'p', builtIn: true, props: { fontFamily: 'Aptos', fontSize: 26, color: ACCENT } },
  { id: 'Subtitle', name: 'Subtitle', block: 'p', builtIn: true, props: { fontSize: 14, color: '#595959', letterSpacing: 0.5 } },
  { id: 'Quote', name: 'Quote', block: 'quote', builtIn: true, props: {} },
  {
    id: 'IntenseQuote', name: 'Intense Quote', block: 'p', builtIn: true,
    props: { italic: true, color: ACCENT, align: 'center', spaceBefore: 14, spaceAfter: 14, borderTop: { width: 1, color: ACCENT }, borderBottom: { width: 1, color: ACCENT } },
  },
  { id: 'ListParagraph', name: 'List Paragraph', block: 'p', builtIn: true, props: { indentLeft: 48 } },
];

/** Character formats shown beside the styles (applied as direct formatting). */
export const CHARACTER_STYLES: { id: string; name: string; props: StyleProps }[] = [
  { id: 'Emphasis', name: 'Emphasis', props: { italic: true } },
  { id: 'Strong', name: 'Strong', props: { bold: true } },
  { id: 'SubtleEmphasis', name: 'Subtle Emphasis', props: { italic: true, color: '#595959' } },
  { id: 'IntenseEmphasis', name: 'Intense Emphasis', props: { bold: true, italic: true, color: ACCENT } },
];

// ---------------------------------------------------------------- themes, sets, presets
export interface FontSet { id: string; name: string; heading: string; body: string }
export const FONT_SETS: FontSet[] = [
  { id: 'office', name: 'Office', heading: 'Aptos Display', body: 'Aptos' },
  { id: 'office-classic', name: 'Office Classic', heading: 'Calibri Light', body: 'Calibri' },
  { id: 'editorial', name: 'Editorial', heading: 'Cambria', body: 'Calibri' },
  { id: 'traditional', name: 'Traditional', heading: 'Times New Roman', body: 'Times New Roman' },
  { id: 'elegant', name: 'Elegant', heading: 'Georgia', body: 'Georgia' },
  { id: 'clean', name: 'Clean', heading: 'Arial', body: 'Verdana' },
  { id: 'humanist', name: 'Humanist', heading: 'Trebuchet MS', body: 'Calibri' },
];

export interface ColorSet { id: string; name: string; h1: string; h2: string; h3: string; accent: string }
export const COLOR_SETS: ColorSet[] = [
  { id: 'office', name: 'Office', h1: '#0F4761', h2: '#0F4761', h3: '#1F3864', accent: '#156082' },
  { id: 'ocean', name: 'Ocean', h1: '#1F4E79', h2: '#2E75B6', h3: '#2E75B6', accent: '#2E75B6' },
  { id: 'forest', name: 'Forest', h1: '#385723', h2: '#548235', h3: '#548235', accent: '#70AD47' },
  { id: 'sunset', name: 'Sunset', h1: '#C55A11', h2: '#ED7D31', h3: '#C55A11', accent: '#ED7D31' },
  { id: 'plum', name: 'Plum', h1: '#5B2C6F', h2: '#7D3C98', h3: '#7D3C98', accent: '#A569BD' },
  { id: 'rose', name: 'Rose', h1: '#922B21', h2: '#C0392B', h3: '#C0392B', accent: '#E74C3C' },
  { id: 'slate', name: 'Slate', h1: '#2C3E50', h2: '#34495E', h3: '#566573', accent: '#5D6D7E' },
];

export interface StyleSet { id: string; name: string; styles: Record<string, StyleProps> }
const rule = (color: string): Border => ({ width: 1, color });
export const STYLE_SETS: StyleSet[] = [
  { id: 'default', name: 'Default', styles: {} },
  {
    id: 'classic', name: 'Classic',
    styles: {
      Title: { align: 'center', fontSize: 28, bold: false, spaceAfter: 6 },
      Subtitle: { align: 'center', italic: true },
      Heading1: { fontSize: 20, bold: true, smallCaps: true },
      Heading2: { fontSize: 15, bold: true, italic: true },
      Heading3: { fontSize: 13, bold: true },
    },
  },
  {
    id: 'lines', name: 'Lines',
    styles: {
      Title: { fontSize: 28, borderBottom: { width: 2, color: '#808080' }, spaceAfter: 8 },
      Heading1: { fontSize: 18, bold: true, borderBottom: rule('#A6A6A6'), spaceBefore: 16, spaceAfter: 6 },
      Heading2: { fontSize: 14, bold: true, borderBottom: rule('#D0D0D0'), spaceBefore: 12, spaceAfter: 4 },
    },
  },
  {
    id: 'minimal', name: 'Minimalist',
    styles: {
      Title: { fontSize: 24, bold: false, letterSpacing: 1 },
      Heading1: { fontSize: 16, bold: false, spaceBefore: 14, spaceAfter: 4 },
      Heading2: { fontSize: 13, bold: false, spaceBefore: 10, spaceAfter: 2 },
      Heading3: { fontSize: 11, bold: true, spaceBefore: 8, spaceAfter: 2 },
    },
  },
  {
    id: 'modern', name: 'Modern',
    styles: {
      Title: { fontSize: 30, bold: true, allCaps: true, letterSpacing: 1.5 },
      Heading1: { fontSize: 16, bold: true, allCaps: true, letterSpacing: 1, spaceBefore: 18, spaceAfter: 6 },
      Heading2: { fontSize: 13, bold: true, allCaps: true, letterSpacing: 0.75 },
      Heading3: { fontSize: 11, bold: true, allCaps: true, letterSpacing: 0.5 },
    },
  },
  {
    id: 'shaded', name: 'Shaded',
    styles: {
      Heading1: { fontSize: 16, bold: true, color: '#FFFFFF', background: '#5B6770', spaceBefore: 14, spaceAfter: 6 },
      Heading2: { fontSize: 13, bold: true, background: '#EDEFF1', spaceBefore: 10, spaceAfter: 4 },
    },
  },
];

export interface SpacingPreset { id: string; name: string; lineHeight: number; before: number; after: number }
export const SPACING_PRESETS: SpacingPreset[] = [
  { id: 'default', name: 'Default', lineHeight: 1.08, before: 0, after: 8 },
  { id: 'none', name: 'No Paragraph Space', lineHeight: 1, before: 0, after: 0 },
  { id: 'compact', name: 'Compact', lineHeight: 1, before: 0, after: 4 },
  { id: 'tight', name: 'Tight', lineHeight: 1.15, before: 0, after: 6 },
  { id: 'open', name: 'Open', lineHeight: 1.15, before: 0, after: 10 },
  { id: 'relaxed', name: 'Relaxed', lineHeight: 1.5, before: 0, after: 6 },
  { id: 'double', name: 'Double', lineHeight: 2, before: 0, after: 8 },
];

export interface Theme { id: string; name: string; fontsId: string; colorsId: string; styleSetId: string }
export const THEMES: Theme[] = [
  { id: 'office', name: 'Office', fontsId: 'office', colorsId: 'office', styleSetId: 'default' },
  { id: 'classic', name: 'Classic', fontsId: 'traditional', colorsId: 'slate', styleSetId: 'classic' },
  { id: 'editorial', name: 'Editorial', fontsId: 'editorial', colorsId: 'ocean', styleSetId: 'lines' },
  { id: 'modern', name: 'Modern', fontsId: 'clean', colorsId: 'sunset', styleSetId: 'modern' },
  { id: 'elegant', name: 'Elegant', fontsId: 'elegant', colorsId: 'plum', styleSetId: 'minimal' },
  { id: 'report', name: 'Report', fontsId: 'office-classic', colorsId: 'forest', styleSetId: 'shaded' },
];

const merge = (a: StyleProps, b: StyleProps): StyleProps => ({ ...a, ...b });
const find = <T extends { id: string }>(list: T[], id?: string) => (id ? list.find((x) => x.id === id) : undefined);

/** The formatting the chosen fonts, colours, style set and spacing add on top of the built-in styles. */
function themeLayer(design?: DocDesign): Record<string, StyleProps> {
  const out: Record<string, StyleProps> = {};
  const add = (id: string, p: StyleProps) => { out[id] = merge(out[id] || {}, p); };
  const fonts = find(FONT_SETS, design?.fontsId);
  if (fonts) {
    for (const id of ['Normal', 'NoSpacing', 'ListParagraph', 'IntenseQuote']) add(id, { fontFamily: fonts.body });
    for (const id of ['Heading1', 'Heading2', 'Heading3', 'Title', 'Subtitle']) add(id, { fontFamily: fonts.heading });
  }
  const colors = find(COLOR_SETS, design?.colorsId);
  if (colors) {
    add('Title', { color: colors.h1 }); add('Heading1', { color: colors.h1 }); add('Heading2', { color: colors.h2 });
    add('Heading3', { color: colors.h3 }); add('IntenseQuote', { color: colors.accent, borderTop: rule(colors.accent), borderBottom: rule(colors.accent) });
  }
  const set = find(STYLE_SETS, design?.styleSetId);
  if (set) for (const [id, p] of Object.entries(set.styles)) add(id, p);
  const sp = find(SPACING_PRESETS, design?.spacingId);
  if (sp) add('Normal', { lineHeight: sp.lineHeight, spaceBefore: sp.before, spaceAfter: sp.after });
  return out;
}

export function allStyles(design?: DocDesign): StyleDef[] {
  return [...BUILT_IN_STYLES, ...(design?.custom || [])];
}
export const findStyle = (design: DocDesign | undefined, id: string) => allStyles(design).find((s) => s.id === id);

/** Built-in defaults < theme layer < the user's own changes. */
export function effectiveProps(design: DocDesign | undefined, id: string): StyleProps {
  const def = findStyle(design, id);
  if (!def) return {};
  return merge(merge(merge({}, def.props), themeLayer(design)[id] || {}), design?.overrides?.[id] || {});
}

/** Has anything changed from the built-in look (so CSS is needed)? */
function isCustomised(design: DocDesign | undefined, id: string) {
  const def = findStyle(design, id);
  if (!def) return false;
  if (!def.builtIn) return true;
  return Object.keys(def.props).length > 0 || !!themeLayer(design)[id] || !!design?.overrides?.[id];
}

// ---------------------------------------------------------------- CSS
const R = '.tiptap-content .ProseMirror';
const SELECTORS: Record<string, string> = {
  Normal: `${R} p:not([data-style]), ${R} p[data-style="Normal"]`,
  Heading1: `${R} h1`, Heading2: `${R} h2`, Heading3: `${R} h3`, Quote: `${R} blockquote`,
};
const selectorFor = (id: string) => SELECTORS[id] || `${R} p[data-style="${id.replace(/["\\]/g, '')}"]`;

export function stylePropsToCss(p: StyleProps): string[] {
  const css: string[] = [];
  if (p.fontFamily) css.push(`font-family: "${p.fontFamily.replace(/["'<>&]/g, '')}", ${getFontFallback(p.fontFamily)}`);
  if (p.fontSize) css.push(`font-size: ${p.fontSize}pt`);
  if (p.color) css.push(`color: ${p.color}`);
  if (p.bold !== undefined) css.push(`font-weight: ${p.bold ? 700 : 400}`);
  if (p.italic !== undefined) css.push(`font-style: ${p.italic ? 'italic' : 'normal'}`);
  if (p.underline !== undefined) css.push(`text-decoration: ${p.underline ? 'underline' : 'none'}`);
  if (p.allCaps !== undefined) css.push(`text-transform: ${p.allCaps ? 'uppercase' : 'none'}`);
  if (p.smallCaps !== undefined) css.push(`font-variant: ${p.smallCaps ? 'small-caps' : 'normal'}`);
  if (p.letterSpacing !== undefined) css.push(`letter-spacing: ${p.letterSpacing}pt`);
  if (p.align) css.push(`text-align: ${p.align}`);
  if (p.lineHeight) css.push(`line-height: ${wordToCssLineHeight(p.lineHeight, p.fontFamily)}`);
  if (p.spaceBefore !== undefined) css.push('margin-top: 0', `padding-top: ${p.spaceBefore}pt`);
  if (p.spaceAfter !== undefined) css.push(`margin-bottom: ${p.spaceAfter}pt`);
  if (p.indentLeft !== undefined) css.push(`margin-left: ${p.indentLeft}px`);
  const border = (side: 'top' | 'bottom', b?: Border) => {
    if (b) css.push(`border-${side}: ${b.style === 'double' ? Math.max(3, b.width * 3) : b.width}px ${b.style || 'solid'} ${b.color}`, `padding-${side === 'top' ? 'top' : 'bottom'}: ${side === 'top' && p.spaceBefore !== undefined ? p.spaceBefore : 2}pt`);
  };
  border('top', p.borderTop); border('bottom', p.borderBottom);
  if (p.background) css.push(`background-color: ${p.background}`, 'padding-left: 6px', 'padding-right: 6px');
  return css;
}

export function buildDocStylesCss(design?: DocDesign): string {
  const rules: string[] = [];
  for (const def of allStyles(design)) {
    if (!isCustomised(design, def.id)) continue;
    const css = stylePropsToCss(effectiveProps(design, def.id));
    if (css.length) rules.push(`${selectorFor(def.id)} { ${css.join('; ')} }`);
  }
  return rules.join('\n');
}

// ---------------------------------------------------------------- editor operations
export function getActiveStyleId(editor: Editor): string {
  const { $from } = editor.state.selection;
  let inQuote = false;
  for (let d = $from.depth; d >= 0; d--) {
    const n = $from.node(d);
    if (n.type.name === 'heading') return `Heading${n.attrs.level}`;
    if (n.type.name === 'blockquote') inQuote = true;
  }
  if (inQuote) return 'Quote';
  return $from.parent.attrs?.styleId || 'Normal';
}

/** Font and size that apply at the caret: run formatting, then paragraph, then the paragraph's style. */
export function effectiveFormat(editor: Editor, design?: DocDesign): { fontFamily?: string; fontSize?: string } {
  design = design ?? (editor.storage as any)?.docDesign;
  const run = editor.getAttributes('textStyle');
  const block = editor.getAttributes(editor.isActive('heading') ? 'heading' : 'paragraph');
  const style = effectiveProps(design, getActiveStyleId(editor));
  const normal = effectiveProps(design, 'Normal');
  return {
    fontFamily: run?.fontFamily || block?.fontFamily || style.fontFamily || normal.fontFamily,
    fontSize: run?.fontSize || block?.fontSize || (style.fontSize ? String(style.fontSize) : undefined) || (normal.fontSize ? String(normal.fontSize) : undefined),
  };
}

const PARA_ATTR_FOR: Record<string, Record<string, any>> = {
  fontFamily: { fontFamily: null }, fontSize: { fontSize: null }, align: { textAlign: null }, lineHeight: { lineHeight: null },
  spaceBefore: { marginTop: null, spaceBefore: false }, spaceAfter: { marginBottom: null, spaceAfter: true },
  indentLeft: { indent: 0 }, borderTop: { wdBorder: null }, borderBottom: { wdBorder: null },
};

export function applyStyle(editor: Editor, design: DocDesign | undefined, id: string) {
  const def = findStyle(design, id);
  if (!def) return;
  const chain = editor.chain().focus();
  if (def.block === 'quote') { chain.toggleBlockquote().run(); return; }
  if (def.block === 'h1' || def.block === 'h2' || def.block === 'h3') {
    chain.toggleHeading({ level: Number(def.block[1]) as 1 | 2 | 3 }).run();
    return;
  }
  if (editor.isActive('blockquote')) chain.lift('blockquote');
  chain.setParagraph();
  const props = effectiveProps(design, id);
  chain.command(({ tr, state }) => {
    const textStyle = state.schema.marks.textStyle;
    const clearAttrs: Record<string, any> = {};
    for (const key of Object.keys(props)) Object.assign(clearAttrs, PARA_ATTR_FOR[key] || {});
    const dropRunFormat = !!(props.fontFamily || props.fontSize || props.color);
    state.doc.nodesBetween(state.selection.from, state.selection.to, (node, pos) => {
      if (node.type.name !== 'paragraph' && node.type.name !== 'heading') return;
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...clearAttrs, styleId: id === 'Normal' ? null : id });
      if (dropRunFormat && textStyle && node.content.size > 0) tr.removeMark(pos + 1, pos + 1 + node.content.size, textStyle);
    });
    return true;
  });
  chain.run();
}

/** Read the formatting at the caret so it can become a style. */
export function propsFromSelection(editor: Editor, design?: DocDesign): StyleProps {
  const fmt = effectiveFormat(editor, design);
  const block = editor.getAttributes(editor.isActive('heading') ? 'heading' : 'paragraph');
  const run = editor.getAttributes('textStyle');
  const p: StyleProps = {};
  if (fmt.fontFamily) p.fontFamily = fmt.fontFamily;
  if (fmt.fontSize && isFinite(parseFloat(fmt.fontSize))) p.fontSize = parseFloat(fmt.fontSize);
  if (run?.color) p.color = run.color;
  p.bold = editor.isActive('bold'); p.italic = editor.isActive('italic'); p.underline = editor.isActive('underline');
  if (block?.textAlign) p.align = block.textAlign;
  if (block?.lineHeight && isFinite(parseFloat(block.lineHeight))) p.lineHeight = parseFloat(block.lineHeight);
  if (block?.marginTop != null) p.spaceBefore = block.marginTop;
  if (block?.marginBottom != null) p.spaceAfter = block.marginBottom;
  return p;
}

export function createStyleFromSelection(editor: Editor, design: DocDesign | undefined, name: string): StyleDef {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'style';
  let id = `custom-${slug}`;
  for (let n = 2; findStyle(design, id); n++) id = `custom-${slug}-${n}`;
  return { id, name, block: 'p', builtIn: false, props: propsFromSelection(editor, design) };
}

/** Apply a spacing preset to every paragraph (Word's Design → Paragraph Spacing). */
export function applySpacingToDocument(editor: Editor, preset: SpacingPreset) {
  editor.chain().command(({ tr, state }) => {
    state.doc.descendants((node, pos) => {
      if (node.type.name !== 'paragraph') return;
      if (node.attrs.styleId && node.attrs.styleId !== 'Normal') return; // styled paragraphs keep their own spacing
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, lineHeight: String(preset.lineHeight), marginTop: preset.before, marginBottom: preset.after });
    });
    return true;
  }).run();
}

/** Remove a style from the paragraphs that use it. */
export function clearStyleFromDocument(editor: Editor, id: string) {
  editor.chain().command(({ tr, state }) => {
    state.doc.descendants((node, pos) => {
      if (node.attrs?.styleId === id) tr.setNodeMarkup(pos, undefined, { ...node.attrs, styleId: null });
    });
    return true;
  }).run();
}

export function applyCharacterStyle(editor: Editor, id: string) {
  const def = CHARACTER_STYLES.find((c) => c.id === id);
  if (!def) return;
  const p = def.props;
  const chain = editor.chain().focus();
  chain.unsetBold().unsetItalic().unsetUnderline();
  if (p.bold) chain.setBold();
  if (p.italic) chain.setItalic();
  if (p.color) chain.setColor(p.color); else chain.unsetColor();
  chain.run();
}
