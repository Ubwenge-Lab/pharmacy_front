/**
 * Guard: screens that were translated must not grow new hard-coded English.
 * Looks for plain English in JSX text, user-facing attributes, label-like properties and toasts that is not
 * wrapped in t() / tr(). Add a folder to AREAS once it is translated.
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(__dirname, '../..');
const AREAS = ['app/verify-email', 'app/pending-approval', 'app/privacy', 'app/terms', 'components/legal', 'app/patient', 'components/patient', 'app/super-admin', 'components/super-admin', 'app/system-admin', 'components/system-admin', 'components/shell', 'components/shared', 'components/ui', 'components/table', 'components/map', 'components/chat', 'components/hospital', 'app/pharmacy', 'app/hospital', 'app/branch'];

const ATTR = new Set(['eyebrow', 'lede', 'confirmLabel', 'cancelLabel', 'summary', 'caption', 'emptyTitle', 'emptyMessage', 'tooltip', 'placeholder', 'title', 'aria-label', 'alt', 'label', 'description', 'helper', 'hint', 'emptyText', 'subtitle', 'heading', 'kicker', 'topLabel', 'footLeft', 'footRight', 'cta', 'action', 'empty', 'footnote', 'badge', 'meta', 'right']);
const PROP = new Set(['label', 'title', 'description', 'text', 'message', 'subtitle', 'hint', 'placeholder', 'heading', 'cta', 'body', 'desc', 'sub', 'note', 'tag']);
const BRAND = new Set(['Excel', 'Word', 'OpenStreetMap', 'E-Vuze', 'Evuze', 'Kigali', 'RWF', 'MRN', 'Google']);
const looksEnglish = (s: string) =>
  (/^e\.g\./.test(s) || /[A-Za-z]{3,}/.test(s)) && /[a-z]/.test(s) && !/^[a-z0-9_.\-/:#@]+$/.test(s) && !/^(https?:|\/|#|\.)/.test(s) && /\s|^[A-Z]/.test(s) && !BRAND.has(s.trim());

function files(dir: string): string[] {
  if (fs.statSync(dir).isFile()) return [dir];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : /\.tsx$/.test(e.name) ? [p] : [];
  });
}

/** A module-level table marked "i18n-fallback" holds English defaults that are translated through t() where rendered. */
function inFallbackTable(n: ts.Node): boolean {
  for (let p: ts.Node | undefined = n; p; p = p.parent) {
    if (ts.isVariableStatement(p)) {
      const text = p.getSourceFile().getFullText();
      return (ts.getLeadingCommentRanges(text, p.getFullStart()) ?? []).some((r) => /i18n-fallback/.test(text.slice(r.pos, r.end)));
    }
  }
  return false;
}

/** The fixed text of a string or template literal (the parts around the placeholders, joined by a space). */
function literalText(n: ts.Node): string {
  if (ts.isTemplateExpression(n)) return [n.head.text, ...n.templateSpans.map((x) => x.literal.text)].join(' ').replace(/\s+/g, ' ').trim();
  return ts.isStringLiteralLike(n) ? n.text : '';
}

function findings(file: string): string[] {
  const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: string[] = [];
  const at = (n: ts.Node, s: string) => out.push(`${path.relative(ROOT, file)}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1} ${s}`);
  const visit = (n: ts.Node) => {
    if (ts.isJsxText(n)) {
      const s = n.getText().replace(/\s+/g, ' ').trim();
      if (looksEnglish(s) && !/^[{}()|·•,.;:!?/\d\s-]*$/.test(s)) at(n, s);
    } else if (ts.isJsxAttribute(n) && n.initializer && ts.isStringLiteral(n.initializer) && ATTR.has(n.name.getText())) {
      if (looksEnglish(n.initializer.text)) at(n, n.initializer.text);
    } else if (ts.isPropertyAssignment(n) && ts.isStringLiteralLike(n.initializer) && PROP.has(n.name.getText().replace(/['"]/g, '')) && !inFallbackTable(n)) {
      if (looksEnglish(n.initializer.text) && n.initializer.text.length > 2) at(n, n.initializer.text);
    } else if (ts.isPropertyAssignment(n) && ts.isTemplateExpression(n.initializer) && PROP.has(n.name.getText().replace(/['"]/g, '')) && !inFallbackTable(n)) {
      const text = literalText(n.initializer);
      if (looksEnglish(text) && text.length > 2) at(n, text);
    } else if (ts.isCallExpression(n) && /^(toast(\.\w+)?|notifySuccess|notifyError|confirm|prompt|alert|window\.(confirm|prompt|alert))$/.test(n.expression.getText())) {
      for (const a of n.arguments) {
        if (ts.isStringLiteralLike(a) || ts.isTemplateExpression(a)) {
          const text = literalText(a);
          if (looksEnglish(text)) at(n, text);
        }
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

describe('no hard-coded English in translated areas', () => {
  test.each(AREAS)('%s', (area) => {
    const bad = files(path.join(ROOT, area)).flatMap(findings);
    expect(bad).toEqual([]);
  });
});
