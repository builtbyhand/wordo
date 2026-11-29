import type React from 'react';
import { getFontFallback } from '../extensions/typography';
import type { StyleProps } from '../services/docStyles';

/** Inline CSS for a small live preview of a style (font size is capped so tiles stay compact). */
export function previewStyle(p: StyleProps, maxPt = 15): React.CSSProperties {
  const s: React.CSSProperties = {};
  if (p.fontFamily) s.fontFamily = `"${p.fontFamily}", ${getFontFallback(p.fontFamily)}`;
  if (p.fontSize) s.fontSize = `${Math.min(p.fontSize, maxPt)}pt`;
  if (p.color) s.color = p.color;
  if (p.bold !== undefined) s.fontWeight = p.bold ? 700 : 400;
  if (p.italic !== undefined) s.fontStyle = p.italic ? 'italic' : 'normal';
  if (p.underline) s.textDecoration = 'underline';
  if (p.allCaps) s.textTransform = 'uppercase';
  if (p.smallCaps) s.fontVariant = 'small-caps';
  if (p.letterSpacing) s.letterSpacing = `${p.letterSpacing}pt`;
  if (p.background) s.backgroundColor = p.background;
  return s;
}
