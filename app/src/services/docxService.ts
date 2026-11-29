// DOCX Import & Export Service using mammoth and docx with full OpenXML parity
import mammoth from 'mammoth';
import { importDocxStyled } from './docxImport';
import type { PageSettings } from '../types';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  ImageRun,
  ExternalHyperlink,
  PageBreak,
  HeadingLevel,
  AlignmentType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  PageOrientation,
  Header,
  Footer,
  PageNumber,
  TabStopType,
  ShadingType,
  LevelFormat,
  VerticalAlign,
  Tab,
  HeightRule,
} from 'docx';
import { PlatformService } from './platform';
import { DocDesign, StyleProps, allStyles, effectiveProps, findStyle } from './docStyles';

export class DocxService {
  /**
   * Imports a DOCX file from an ArrayBuffer and converts to structured HTML,
   * preserving embedded images, tables, lists, and formatting.
   * Surfaces meaningful import warnings to the user.
   */
  public static async importDocx(
    arrayBuffer: ArrayBuffer
  ): Promise<{ html: string; warnings: string[]; pageSettings?: Partial<PageSettings> }> {
    // Preferred path: read the OOXML directly so fonts, sizes, colors, alignment, spacing and page setup survive
    try {
      return await importDocxStyled(arrayBuffer);
    } catch (styledErr) {
      console.warn('[Wordo] Styled DOCX import failed, falling back to simplified import:', styledErr);
    }
    // Fallback: Mammoth (structure only; drops most visual formatting)
    try {
      const options = {
        convertImage: mammoth.images.imgElement((image: any) => {
          return image.read('base64').then((imageBuffer: string) => {
            return {
              src: `data:${image.contentType};base64,${imageBuffer}`,
            };
          });
        }),
      };
      const result = await (mammoth as any).convertToHtml({ arrayBuffer }, options);

      // Clean and surface meaningful warnings without overwhelming technical internals
      const rawMessages: string[] = result.messages?.map((m: any) => m.message) || [];
      const userWarnings: string[] = [];

      for (const msg of rawMessages) {
        const lower = msg.toLowerCase();
        if (lower.includes('unrecognised style') || lower.includes('unrecognized style')) {
          // Normal harmless formatting fallback; skip spamming user
          continue;
        }
        if (lower.includes('table') || lower.includes('row') || lower.includes('column')) {
          userWarnings.push('Complex table layout was simplified to match standard editor tables.');
        } else if (lower.includes('image') || lower.includes('drawing')) {
          userWarnings.push('Some advanced graphics or shapes were imported as static images.');
        } else if (lower.includes('hyperlink') || lower.includes('link')) {
          userWarnings.push('Some hyperlink formatting was simplified.');
        } else if (!userWarnings.includes(msg)) {
          userWarnings.push(msg);
        }
      }

      userWarnings.unshift('Some formatting (fonts, sizes, colors, spacing) could not be read and was simplified.');
      return {
        html: result.value,
        warnings: Array.from(new Set(userWarnings)),
      };
    } catch (err: any) {
      console.error('Error importing DOCX:', err);
      throw new Error(`Failed to parse DOCX file: ${err.message || 'Unknown error'}`);
    }
  }

  /**
   * Exports document content to a real .docx file with full OpenXML parity.
   */
  // Styles/theme of the document being exported (set at the start of exportDocx)
  private static exportDesign?: DocDesign;

  private static wordStyleId(id: string): string {
    const known: Record<string, string> = {
      Normal: 'Normal', NoSpacing: 'NoSpacing', Subtitle: 'Subtitle', IntenseQuote: 'IntenseQuote', ListParagraph: 'ListParagraph',
      Title: 'Title', Heading1: 'Heading1', Heading2: 'Heading2', Heading3: 'Heading3',
    };
    return known[id] || `Custom${id.replace(/[^a-zA-Z0-9]/g, '')}`;
  }

  private static styleToDocx(p: StyleProps): { run: any; paragraph: any } {
    const border = (b?: { width: number; color: string; style?: string }) =>
      b ? { style: b.style === 'double' ? BorderStyle.DOUBLE : b.style === 'dashed' ? BorderStyle.DASHED : BorderStyle.SINGLE, size: Math.max(2, Math.round(b.width * 6)), color: this.toHex(b.color) || '000000', space: 1 } : undefined;
    const bT = border(p.borderTop), bB = border(p.borderBottom);
    const fill = this.toHex(p.background);
    return {
      run: {
        font: p.fontFamily, size: p.fontSize ? Math.round(p.fontSize * 2) : undefined, color: this.toHex(p.color),
        bold: p.bold, italics: p.italic, underline: p.underline ? {} : undefined,
        allCaps: p.allCaps, smallCaps: p.smallCaps, characterSpacing: p.letterSpacing ? Math.round(p.letterSpacing * 20) : undefined,
      },
      paragraph: {
        alignment: p.align ? this.getAlignment(p.align) : undefined,
        spacing: {
          before: p.spaceBefore !== undefined ? Math.round(p.spaceBefore * 20) : undefined,
          after: p.spaceAfter !== undefined ? Math.round(p.spaceAfter * 20) : undefined,
          line: p.lineHeight ? Math.round(p.lineHeight * 240) : undefined,
        },
        indent: p.indentLeft ? { left: Math.round(p.indentLeft * 15) } : undefined,
        border: bT || bB ? { top: bT, bottom: bB } : undefined,
        shading: fill ? { type: ShadingType.CLEAR, color: 'auto', fill } : undefined,
      },
    };
  }

  /** Word styles for everything that differs from the built-in look (modified styles, themes, custom styles). */
  private static buildDocxStyles(design?: DocDesign): any {
    if (!design) return undefined;
    const out: any = { default: {}, paragraphStyles: [] };
    const defaults: Record<string, string> = { Normal: 'document', Heading1: 'heading1', Heading2: 'heading2', Heading3: 'heading3', Title: 'title', ListParagraph: 'listParagraph' };
    for (const def of allStyles(design)) {
      if (def.block === 'quote') continue;
      const props = effectiveProps(design, def.id);
      const changed = !def.builtIn || Object.keys(props).length > 0;
      if (!changed || Object.keys(props).length === 0) continue;
      const { run, paragraph } = this.styleToDocx(props);
      if (defaults[def.id]) out.default[defaults[def.id]] = { run, paragraph };
      else out.paragraphStyles.push({ id: this.wordStyleId(def.id), name: def.name, basedOn: 'Normal', next: 'Normal', quickFormat: true, run, paragraph });
    }
    if (!out.paragraphStyles.length) delete out.paragraphStyles;
    return Object.keys(out.default).length || out.paragraphStyles ? out : undefined;
  }

  public static async exportDocx(
    editorJson: any,
    _editorHtml: string,
    filename: string = 'Document.docx',
    pageSettings?: any,
    destinationPath?: string
  ): Promise<string | false> {
    try {
      this.exportDesign = pageSettings?.design;
      const docChildren: (Paragraph | Table)[] = [];
      const numberingConfigs: any[] = [];
      let listCounter = 0;
      const exportWarnings: string[] = [];

      // Parse Tiptap JSON content into docx library elements
      if (editorJson && editorJson.content && Array.isArray(editorJson.content)) {
        for (const node of editorJson.content) {
          const docElement = this.convertNodeToDocx(node, 0, () => {
            listCounter++;
            return `num_list_${listCounter}`;
          }, numberingConfigs, exportWarnings);

          if (docElement) {
            if (Array.isArray(docElement)) {
              docChildren.push(...docElement);
            } else {
              docChildren.push(docElement);
            }
          }
        }
      }

      if (exportWarnings.length > 0) {
        console.warn('[Wordo DOCX Export Warnings]:', exportWarnings);
      }

      // If document is empty, add at least one empty paragraph
      if (docChildren.length === 0) {
        docChildren.push(new Paragraph({ text: '' }));
      }

      const topMargin = Math.round((pageSettings?.margins?.top ?? 96) * 15);
      const bottomMargin = Math.round((pageSettings?.margins?.bottom ?? 96) * 15);
      const leftMargin = Math.round((pageSettings?.margins?.left ?? 96) * 15);
      const rightMargin = Math.round((pageSettings?.margins?.right ?? 96) * 15);
      const isLandscape = pageSettings?.orientation === 'landscape';

      const dimensions = pageSettings?.size === 'a4'
        ? { width: 11906, height: 16838 }
        : pageSettings?.size === 'legal'
          ? { width: 12240, height: 20160 }
          : { width: 12240, height: 15840 };
      const pageWidthTwips = isLandscape ? dimensions.height : dimensions.width;
      const contentWidth = Math.max(1, pageWidthTwips - leftMargin - rightMargin);
      const sectionProps: any = {
        page: {
          margin: { top: topMargin, bottom: bottomMargin, left: leftMargin, right: rightMargin },
          size: {
            // docx swaps width/height itself when orientation is LANDSCAPE, so pass portrait values
            width: dimensions.width,
            height: dimensions.height,
            orientation: isLandscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
          },
        },
      };

      // Build Header
      const headerLeftText = (pageSettings?.headerLeft || pageSettings?.headerText || '').replace('{title}', filename.replace(/\.docx$/i, ''));
      const headerRightText = pageSettings?.headerRight || '';
      const headerParagraphs: Paragraph[] = [];
      if (headerLeftText || headerRightText) {
        headerParagraphs.push(
          new Paragraph({
            tabStops: [{ type: TabStopType.RIGHT, position: contentWidth }],
            children: [
              new TextRun({ text: headerLeftText, size: 18, color: '71717A', font: 'Aptos' }),
              ...(headerRightText ? [new TextRun({ text: `\t${headerRightText}`, size: 18, color: '71717A', font: 'Aptos' })] : []),
            ],
          })
        );
      }

      // Build Footer
      const footerLeftText = pageSettings?.footerLeft || pageSettings?.footerText || '';
      const showPageNumbers = pageSettings?.showPageNumbers !== false;
      const footerParagraphs: Paragraph[] = [];
      if (footerLeftText || showPageNumbers) {
        const footerRuns: (TextRun | any)[] = [];
        if (footerLeftText) {
          footerRuns.push(new TextRun({ text: footerLeftText, size: 18, color: '71717A', font: 'Aptos' }));
        }
        if (showPageNumbers) {
          footerRuns.push(
            new TextRun({
              text: footerLeftText ? '\tPage ' : 'Page ',
              size: 18,
              color: '71717A',
              font: 'Aptos',
            }),
            new TextRun({
              children: [PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES],
              size: 18,
              color: '71717A',
              font: 'Aptos',
            })
          );
        }
        footerParagraphs.push(
          new Paragraph({
            tabStops: [{ type: TabStopType.RIGHT, position: contentWidth }],
            children: footerRuns,
          })
        );
      }

      const doc = new Document({
        title: filename.replace(/\.docx$/i, ''),
        description: 'Created with Wordo',
        numbering: numberingConfigs.length > 0 ? { config: numberingConfigs } : undefined,
        styles: this.buildDocxStyles(pageSettings?.design),
        sections: [
          {
            properties: sectionProps,
            headers: headerParagraphs.length > 0 ? { default: new Header({ children: headerParagraphs }) } : undefined,
            footers: footerParagraphs.length > 0 ? { default: new Footer({ children: footerParagraphs }) } : undefined,
            children: docChildren,
          },
        ],
      });

      const blob = await Packer.toBlob(doc);
      const safeFilename = filename.endsWith('.docx') ? filename : `${filename}.docx`;
      return await PlatformService.saveFile(
        safeFilename,
        blob,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        destinationPath
      );
    } catch (err: any) {
      console.error('Error exporting DOCX:', err);
      throw new Error(`Failed to export DOCX: ${err.message || 'Unknown error'}`);
    }
  }

  private static paragraphBorders(json?: string | null): any {
    if (!json) return undefined;
    try {
      const b = JSON.parse(json);
      const styleMap: Record<string, any> = {
        single: BorderStyle.SINGLE, double: BorderStyle.DOUBLE, dashed: BorderStyle.DASHED, dotted: BorderStyle.DOTTED,
      };
      const out: any = {};
      for (const side of ['top', 'bottom', 'left', 'right']) {
        const d = b[side];
        if (d) out[side] = { style: styleMap[d.style] || BorderStyle.SINGLE, size: d.size || 4, color: d.color || '000000', space: d.space || 0 };
      }
      return Object.keys(out).length ? out : undefined;
    } catch {
      return undefined;
    }
  }

  /** Parse the inline CSS that the importer stores on table cells (borders, padding, alignment, shading, height). */
  private static parseCellStyle(css?: string | null): {
    borders?: any; margins?: any; vAlign?: any; fill?: string; height?: number;
  } {
    if (!css) return {};
    const decl: Record<string, string> = {};
    for (const part of css.split(';')) {
      const i = part.indexOf(':');
      if (i > 0) decl[part.slice(0, i).trim()] = part.slice(i + 1).trim();
    }
    const out: any = {};
    const borders: any = {};
    for (const side of ['top', 'right', 'bottom', 'left']) {
      const v = decl[`border-${side}`];
      if (!v) continue;
      if (v === 'none') { borders[side] = { style: BorderStyle.NONE, size: 0, color: 'auto' }; continue; }
      const m = /^([\d.]+)px\s+(solid|double|dashed|dotted)\s+#?([0-9a-fA-F]{6})/.exec(v);
      if (m) {
        const px = parseFloat(m[1]);
        const style = m[2] === 'double' ? BorderStyle.DOUBLE : m[2] === 'dashed' ? BorderStyle.DASHED : m[2] === 'dotted' ? BorderStyle.DOTTED : BorderStyle.SINGLE;
        borders[side] = { style, size: m[2] === 'double' ? 4 : Math.max(2, Math.round(px * 6)), color: m[3].toUpperCase() };
      }
    }
    if (Object.keys(borders).length) out.borders = borders;
    const pad = decl['padding'];
    if (pad) {
      const v = pad.split(/\s+/).map((x) => Math.round(parseFloat(x) * 15));
      if (v.length === 4 && v.every((n) => isFinite(n))) out.margins = { top: v[0], right: v[1], bottom: v[2], left: v[3] };
    }
    const va = decl['vertical-align'];
    if (va) out.vAlign = va === 'middle' ? VerticalAlign.CENTER : va === 'bottom' ? VerticalAlign.BOTTOM : VerticalAlign.TOP;
    const bg = this.toHex(decl['background-color']);
    if (bg) out.fill = bg;
    if (decl['height']) out.height = Math.round(parseFloat(decl['height']) * 15);
    return out;
  }

  private static convertNodeToDocx(
    node: any,
    currentLevel: number = 0,
    getNextListRef: () => string,
    numberingConfigs: any[],
    warnings: string[]
  ): Paragraph | Table | (Paragraph | Table)[] | null {
    if (!node) return null;

    switch (node.type) {
      case 'paragraph': {
        const styleId: string | undefined = node.attrs?.styleId || undefined;
        const styled = !!styleId && !!findStyle(this.exportDesign, styleId);
        const runs = this.extractParagraphRuns(node.content, { inherit: styled });
        const alignment = this.getAlignment(node.attrs?.textAlign);
        // Paragraphs without their own spacing follow their style (or the document's Normal style)
        const normal = effectiveProps(this.exportDesign, 'Normal');
        const base = styled ? undefined : normal;
        // lineHeight is stored as Word's line multiple (1.0 = single); default is Word's 1.08
        const lineSpacing = node.attrs?.lineHeight
          ? Math.round(parseFloat(node.attrs.lineHeight) * 240)
          : styled ? undefined : Math.round((base?.lineHeight ?? 1.08) * 240);
        const indentLeft = node.attrs?.indent
          ? Math.round(node.attrs.indent * 360)
          : undefined;

        const before = node.attrs?.marginTop != null ? Math.round(node.attrs.marginTop * 20) : node.attrs?.spaceBefore ? 240 : styled ? undefined : Math.round((base?.spaceBefore ?? 0) * 20);
        const after = node.attrs?.marginBottom != null ? Math.round(node.attrs.marginBottom * 20) : node.attrs?.spaceAfter === false ? 0 : styled ? undefined : Math.round((base?.spaceAfter ?? 8) * 20);

        return new Paragraph({
          children: runs,
          style: styled ? this.wordStyleId(styleId!) : undefined,
          alignment,
          indent: indentLeft ? { left: indentLeft } : undefined,
          spacing: { before, after, line: lineSpacing },
          border: this.paragraphBorders(node.attrs?.wdBorder),
          // Paragraph-mark formatting: keeps the height of empty paragraphs the same as in the source document
          run: {
            font: node.attrs?.fontFamily || undefined,
            size: node.attrs?.fontSize ? Math.round(parseFloat(node.attrs.fontSize) * 2) : undefined,
          },
        });
      }

      case 'heading': {
        const level = node.attrs?.level || 1;
        const headingStyleId = `Heading${Math.min(Math.max(Number(level) || 1, 1), 3)}`;
        const headingStyled = Object.keys(effectiveProps(this.exportDesign, headingStyleId)).length > 0;
        const runs = this.extractParagraphRuns(node.content, { inherit: true });
        const headingLevels = [
          HeadingLevel.HEADING_1,
          HeadingLevel.HEADING_2,
          HeadingLevel.HEADING_3,
          HeadingLevel.HEADING_4,
          HeadingLevel.HEADING_5,
          HeadingLevel.HEADING_6,
        ];
        const headingLevel = headingLevels[Math.min(Math.max(Number(level) || 1, 1), 6) - 1];
        const alignment = this.getAlignment(node.attrs?.textAlign);

        return new Paragraph({
          children: runs,
          heading: headingLevel,
          alignment,
          spacing: headingStyled ? undefined : { before: 240, after: 120 },
        });
      }

      case 'bulletList':
      case 'bullet_list': {
        return this.convertListItems(node, currentLevel, 'bullet', undefined, getNextListRef, numberingConfigs, warnings);
      }

      case 'orderedList':
      case 'ordered_list': {
        const startNumber = typeof node.attrs?.start === 'number' ? node.attrs.start : 1;
        const listRef = getNextListRef();

        numberingConfigs.push(this.createOrderedNumbering(listRef, startNumber));

        return this.convertListItems(node, currentLevel, 'ordered', listRef, getNextListRef, numberingConfigs, warnings);
      }

      case 'taskList':
      case 'task_list': {
        return this.convertListItems(node, currentLevel, 'task', undefined, getNextListRef, numberingConfigs, warnings);
      }

      case 'blockquote': {
        // Blockquote children are paragraph nodes, not text nodes
        const quoteParagraphs: Paragraph[] = [];
        for (const child of node.content || []) {
          quoteParagraphs.push(
            new Paragraph({
              children: this.extractParagraphRuns(child.content),
              indent: { left: 720 },
              spacing: { before: 120, after: 120 },
            })
          );
        }
        return quoteParagraphs.length > 0 ? quoteParagraphs : null;
      }

      case 'codeBlock':
      case 'code_block': {
        const text = node.content?.map((c: any) => c.text || '').join('') || '';
        return new Paragraph({
          children: [new TextRun({ text, font: 'Consolas', size: 20 })],
          shading: { fill: 'F1F5F9' },
          spacing: { before: 120, after: 120 },
        });
      }

      case 'horizontalRule': {
        return new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: '666666' } },
        });
      }

      case 'pageBreak': {
        return new Paragraph({ children: [new PageBreak()] });
      }

      case 'image': {
        const imgRun = this.createImageRun(node.attrs?.src, node.attrs?.width, node.attrs?.height);
        if (imgRun) {
          return new Paragraph({
            children: [imgRun],
            spacing: { before: 120, after: 120 },
          });
        }
        return null;
      }

      case 'table': {
        const rows: TableRow[] = [];
        if (node.content && Array.isArray(node.content)) {
          for (const rowNode of node.content) {
            const cells: TableCell[] = [];
            let rowHeight = 0;
            if (rowNode.content && Array.isArray(rowNode.content)) {
              for (const cellNode of rowNode.content) {
                const cellChildren: (Paragraph | Table)[] = [];
                if (cellNode.content && Array.isArray(cellNode.content)) {
                  for (const childBlock of cellNode.content) {
                    const block = this.convertNodeToDocx(childBlock, 0, getNextListRef, numberingConfigs, warnings);
                    if (block) {
                      if (Array.isArray(block)) {
                        cellChildren.push(...block);
                      } else {
                        cellChildren.push(block);
                      }
                    }
                  }
                }
                if (cellChildren.length === 0) {
                  cellChildren.push(new Paragraph({ text: '' }));
                }

                const isHeader = cellNode.type === 'tableHeader';
                const wd = this.parseCellStyle(cellNode.attrs?.wdStyle);
                const customBg = wd.fill || this.toHex(cellNode.attrs?.background);
                if (wd.height) rowHeight = Math.max(rowHeight, wd.height);

                const colSpan = cellNode.attrs?.colspan || undefined;
                const rowSpan = cellNode.attrs?.rowspan || undefined;

                let cellWidthConfig: any = undefined;
                if (cellNode.attrs?.colwidth && Array.isArray(cellNode.attrs.colwidth) && cellNode.attrs.colwidth[0]) {
                  cellWidthConfig = {
                    size: Math.round(cellNode.attrs.colwidth[0] * 15),
                    type: WidthType.DXA,
                  };
                }

                cells.push(
                  new TableCell({
                    children: cellChildren,
                    columnSpan: colSpan,
                    rowSpan: rowSpan,
                    width: cellWidthConfig,
                    verticalAlign: wd.vAlign || VerticalAlign.TOP,
                    margins: wd.margins,
                    shading: customBg ? { fill: customBg } : (isHeader && !cellNode.attrs?.wdStyle ? { fill: 'F1F5F9' } : undefined),
                    borders: wd.borders || {
                      top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                      bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                      left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                      right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                    },
                  })
                );
              }
            }
            rows.push(new TableRow({ children: cells, height: rowHeight ? { value: rowHeight, rule: HeightRule.ATLEAST } : undefined }));
          }
        }

        // Use the real column widths when every first-row cell has them (keeps narrow tables narrow)
        const colWidths: number[] = [];
        let widthsKnown = Array.isArray(node.content?.[0]?.content) && node.content[0].content.length > 0;
        for (const c of node.content?.[0]?.content || []) {
          const cw = c.attrs?.colwidth;
          const span = c.attrs?.colspan || 1;
          if (Array.isArray(cw) && cw.length === span && cw.every(Boolean)) colWidths.push(...cw.map((w: number) => Math.round(w * 15)));
          else widthsKnown = false;
        }
        const totalWidth = colWidths.reduce((a, b) => a + b, 0);

        return new Table({
          rows,
          width: widthsKnown && totalWidth > 0 ? { size: totalWidth, type: WidthType.DXA } : { size: 100, type: WidthType.PERCENTAGE },
          columnWidths: widthsKnown && totalWidth > 0 ? colWidths : undefined,
        });
      }

      default: {
        // Fallback for unsupported nodes: preserve any text or children rather than discarding
        if (node.content && Array.isArray(node.content)) {
          const fallbackChildren: (Paragraph | Table)[] = [];
          for (const sub of node.content) {
            const childResult = this.convertNodeToDocx(sub, currentLevel, getNextListRef, numberingConfigs, warnings);
            if (childResult) {
              if (Array.isArray(childResult)) fallbackChildren.push(...childResult);
              else fallbackChildren.push(childResult);
            }
          }
          if (fallbackChildren.length > 0) {
            warnings.push(`Unsupported node type '${node.type}' converted via child block fallback.`);
            return fallbackChildren;
          }
        }
        if (node.text) {
          warnings.push(`Unsupported inline node converted to text run.`);
          return new Paragraph({ text: node.text });
        }
        warnings.push(`Skipped unrecognized empty node type '${node.type}'.`);
        return null;
      }
    }
  }

  /**
   * Recursively convert list items preserving nested list hierarchy and numbering
   */
  private static convertListItems(
    listNode: any,
    level: number,
    type: 'bullet' | 'ordered' | 'task',
    numberingRef: string | undefined,
    getNextListRef: () => string,
    numberingConfigs: any[],
    warnings: string[]
  ): Paragraph[] {
    const paragraphs: Paragraph[] = [];
    if (!listNode.content || !Array.isArray(listNode.content)) return paragraphs;

    for (const item of listNode.content) {
      if (!item.content || !Array.isArray(item.content)) continue;

      const isChecked = item.attrs?.checked;
      const taskPrefix = isChecked ? '☑ ' : '☐ ';

      for (const child of item.content) {
        if (child.type === 'paragraph') {
          const runs = this.extractParagraphRuns(child.content);
          if (type === 'bullet') {
            paragraphs.push(
              new Paragraph({
                children: runs,
                bullet: { level },
                spacing: { after: 80 },
              })
            );
          } else if (type === 'ordered' && numberingRef) {
            paragraphs.push(
              new Paragraph({
                children: runs,
                numbering: { reference: numberingRef, level },
                spacing: { after: 80 },
              })
            );
          } else if (type === 'task') {
            paragraphs.push(
              new Paragraph({
                children: [new TextRun({ text: taskPrefix, bold: true, font: 'Aptos' }), ...runs],
                indent: { left: (level + 1) * 360 },
                spacing: { after: 80 },
              })
            );
          }
        } else if (child.type === 'bulletList' || child.type === 'bullet_list') {
          paragraphs.push(
            ...this.convertListItems(child, level + 1, 'bullet', undefined, getNextListRef, numberingConfigs, warnings)
          );
        } else if (child.type === 'orderedList' || child.type === 'ordered_list') {
          // A nested ordered list inside a bullet/task list has no numbering reference yet
          let nestedRef = numberingRef;
          if (!nestedRef) {
            nestedRef = getNextListRef();
            numberingConfigs.push(
              this.createOrderedNumbering(nestedRef, typeof child.attrs?.start === 'number' ? child.attrs.start : 1)
            );
          }
          paragraphs.push(
            ...this.convertListItems(
              child,
              numberingRef ? level + 1 : 0,
              'ordered',
              nestedRef,
              getNextListRef,
              numberingConfigs,
              warnings
            )
          );
        } else if (child.type === 'taskList' || child.type === 'task_list') {
          paragraphs.push(
            ...this.convertListItems(child, level + 1, 'task', undefined, getNextListRef, numberingConfigs, warnings)
          );
        } else {
          // Other nested node in list item (e.g. blockquote, codeblock)
          const nested = this.convertNodeToDocx(child, level + 1, getNextListRef, numberingConfigs, warnings);
          if (nested) {
            if (Array.isArray(nested)) {
              for (const n of nested) {
                if (n instanceof Paragraph) paragraphs.push(n);
              }
            } else if (nested instanceof Paragraph) {
              paragraphs.push(nested);
            }
          }
        }
      }
    }

    return paragraphs;
  }

  private static createOrderedNumbering(reference: string, start: number = 1): any {
    const fmt = [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN, LevelFormat.DECIMAL];
    return {
      reference,
      levels: fmt.map((format, level) => ({
        level,
        format,
        text: `%${level + 1}.`,
        alignment: AlignmentType.LEFT,
        start: level === 0 ? start : 1,
      })),
    };
  }

  private static toHex(value?: string): string | undefined {
    if (!value) return undefined;
    const v = String(value).trim().toLowerCase();
    let m = v.match(/^#?([0-9a-f]{6})$/);
    if (m) return m[1].toUpperCase();
    m = v.match(/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/);
    if (m) return (m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toUpperCase();
    const rgb = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/);
    if (rgb) {
      return [rgb[1], rgb[2], rgb[3]]
        .map((n) => Math.min(255, parseInt(n, 10)).toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
    }
    return undefined;
  }

  private static extractParagraphRuns(
    content: any[] | undefined,
    opts: { inherit?: boolean } = {}
  ): (TextRun | ExternalHyperlink | ImageRun)[] {
    if (!content || !Array.isArray(content)) return [];

    const runs: (TextRun | ExternalHyperlink | ImageRun)[] = [];
    for (const item of content) {
      if (item.type === 'text') {
        let bold = false;
        let italics = false;
        let underline = false;
        let strike = false;
        let subScript = false;
        let superScript = false;
        let linkHref: string | null = null;
        let highlightFill: string | undefined = undefined;
        let color: string | undefined = undefined;
        // Text in a styled paragraph (heading, Title, custom style) inherits the style's font; plain text uses the Normal font
        let font: string | undefined = opts.inherit ? undefined : effectiveProps(this.exportDesign, 'Normal').fontFamily || 'Aptos';
        let size: number | undefined = undefined;

        if (item.marks && Array.isArray(item.marks)) {
          for (const mark of item.marks) {
            if (mark.type === 'bold') bold = true;
            if (mark.type === 'italic') italics = true;
            if (mark.type === 'underline') underline = true;
            if (mark.type === 'strike') strike = true;
            if (mark.type === 'subscript') subScript = true;
            if (mark.type === 'superscript') superScript = true;
            if (mark.type === 'highlight') {
              highlightFill = this.toHex(mark.attrs?.color) || 'FFFF00';
            }
            if (mark.type === 'link' && mark.attrs?.href) {
              linkHref = mark.attrs.href;
            }
            if (mark.type === 'textStyle') {
              if (mark.attrs?.color) {
                color = this.toHex(mark.attrs.color);
              }
              if (mark.attrs?.fontFamily) {
                font = String(mark.attrs.fontFamily).split(',')[0].replace(/["']/g, '').trim() || font;
              }
              if (mark.attrs?.fontSize) {
                const numeric = parseFloat(mark.attrs.fontSize.toString());
                if (!isNaN(numeric)) {
                  size = Math.round(numeric * 2); // docx size is half-points
                }
              }
            }
          }
        }

        const textRun = new TextRun({
          text: item.text || '',
          bold: bold || undefined,
          italics: italics || undefined,
          underline: underline ? {} : undefined,
          strike: strike || undefined,
          subScript: subScript ? true : undefined,
          superScript: superScript ? true : undefined,
          shading: highlightFill ? { type: ShadingType.CLEAR, color: 'auto', fill: highlightFill } : undefined,
          color,
          font,
          size,
        });

        if (linkHref) {
          runs.push(
            new ExternalHyperlink({
              children: [textRun],
              link: linkHref,
            })
          );
        } else {
          runs.push(textRun);
        }
      } else if (item.type === 'tab') {
        runs.push(new TextRun({ children: [new Tab()] }));
      } else if (item.type === 'hardBreak') {
        runs.push(new TextRun({ break: 1 }));
      } else if (item.type === 'image') {
        const imgRun = this.createImageRun(item.attrs?.src, item.attrs?.width, item.attrs?.height);
        if (imgRun) {
          runs.push(imgRun);
        }
      }
    }
    return runs;
  }

  /**
   * Create an ImageRun with aspect-ratio preservation and max bounds fitting
   */
  private static createImageRun(src?: string, rawWidth?: number, rawHeight?: number): ImageRun | null {
    if (!src || typeof src !== 'string' || !src.startsWith('data:')) {
      return null;
    }
    try {
      const parts = src.split(',');
      if (parts.length === 2) {
        const binaryString = atob(parts[1]);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        const mimeMatch = parts[0].match(/image\/(jpeg|jpg|png|gif|bmp)/);
        if (!mimeMatch) {
          console.warn('Unsupported image type for DOCX export, skipped:', parts[0]);
          return null;
        }
        const imgType: 'jpg' | 'png' | 'gif' | 'bmp' =
          mimeMatch[1] === 'jpeg' || mimeMatch[1] === 'jpg' ? 'jpg' : (mimeMatch[1] as 'png' | 'gif' | 'bmp');

        // Proportional dimension scaling preserving aspect ratio
        const maxWidth = 580;
        const maxHeight = 780;

        let width = rawWidth && rawWidth > 0 ? rawWidth : 450;
        let height = rawHeight && rawHeight > 0 ? rawHeight : 300;

        const aspectRatio = width / height;

        if (width > maxWidth) {
          width = maxWidth;
          height = Math.round(maxWidth / aspectRatio);
        }
        if (height > maxHeight) {
          height = maxHeight;
          width = Math.round(maxHeight * aspectRatio);
        }

        return new ImageRun({
          data: bytes,
          type: imgType,
          transformation: {
            width,
            height,
          },
        });
      }
    } catch (e) {
      console.warn('Could not parse image data for docx:', e);
    }
    return null;
  }

  private static getAlignment(align?: string): (typeof AlignmentType)[keyof typeof AlignmentType] {
    switch (align) {
      case 'center':
        return AlignmentType.CENTER;
      case 'right':
        return AlignmentType.RIGHT;
      case 'justify':
        return AlignmentType.JUSTIFIED;
      default:
        return AlignmentType.LEFT;
    }
  }
}
