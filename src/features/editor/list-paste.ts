import { countColumn, Text, type EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { commonmarkLanguage } from '@codemirror/lang-markdown';
import { compose } from '../../domain/documents';
import { listPrefixField } from './list-navigation';
import { sourceFilesField } from './source-model';

function clipboardList(text: string, tabSize: number, marker: string): string[] | null {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const first = lines.findIndex(line => line.trim());
  if (first < 0 || !/^[ \t]*[-+*](?=[ \t]|$)/.test(lines[first])) return null;
  while (!lines.at(-1)!.trim()) lines.pop();

  // A copied child list can look like a code block until its old base indent is removed.
  const base = countColumn(/^[ \t]*/.exec(lines[first])![0], tabSize);
  const relative = lines.slice(first).map(line => {
    if (!line.trim()) return '';
    const whitespace = /^[ \t]*/.exec(line)![0];
    return ' '.repeat(Math.max(0, countColumn(whitespace, tabSize) - base)) + line.slice(whitespace.length);
  });
  const doc = Text.of(relative);
  const tree = commonmarkLanguage.parser.parse(doc.toString());
  for (let list = tree.topNode.firstChild; list; list = list.nextSibling) {
    if (list.name !== 'BulletList') return null;
    for (let item = list.firstChild; item; item = item.nextSibling) {
      const mark = item.getChild('ListMark');
      if (!mark) continue;
      const line = doc.lineAt(mark.from);
      const offset = mark.from - line.from;
      relative[line.number - 1] = line.text.slice(0, offset) + marker + line.text.slice(mark.to - line.from);
    }
  }
  return relative;
}

export function listPasteChange(state: EditorState, text: string) {
  if (state.readOnly || state.selection.ranges.length !== 1) return null;
  const { from, to } = state.selection.main;
  const line = state.doc.lineAt(from);
  const prefix = state.field(listPrefixField).find(item => item.from === line.from);
  if (!prefix || from !== prefix.to && (from !== line.from || to < prefix.to)) return null;
  const files = state.field(sourceFilesField);
  const segment = compose(files).segments.find(item => line.from >= item.from && line.to <= item.to);
  if (!segment || to > segment.to) return null;
  const content = files[segment.index].content;
  const frontmatter = /^---[ \t]*\n[\s\S]*?\n---[ \t]*(?:\n|$)/.exec(content);
  if (frontmatter && line.from - segment.from < frontmatter[0].length) return null;

  // Whole-item selections may end at the next line's start, not only at EOL.
  const last = state.doc.lineAt(to);
  if (last.number !== line.number && to !== last.from && to !== last.to) return null;
  const replaceTo = last.number !== line.number && to === last.from ? to - 1 : last.to;
  const originalPrefix = state.sliceDoc(prefix.from, prefix.to);
  const target = /^((?:[ \t]*>[ \t]?)*[ \t]*)([-+*])(?:[ \t]+(?:\[[ xX]\][ \t]*)?)?$/.exec(originalPrefix);
  if (!target) return null;

  const [, indent, marker] = target;
  const lines = clipboardList(text, state.tabSize, marker);
  if (!lines) return null;
  const pasted = lines.map(line => line ? indent + line : indent.trimEnd()).join('\n');
  const remaining = to < replaceTo ? state.sliceDoc(to, replaceTo) : '';
  const suffix = remaining.trim() ? '\n' + originalPrefix + remaining : '';
  return {
    changes: { from: line.from, to: replaceTo, insert: pasted + suffix },
    selection: { anchor: line.from + pasted.length },
  };
}

export const listPaste = EditorView.domEventHandlers({
  paste(event, view) {
    const text = event.clipboardData?.getData('text/plain');
    if (!text || view.composing) return false;
    const change = listPasteChange(view.state, text);
    if (!change) return false;
    event.preventDefault();
    view.dispatch({ ...change, scrollIntoView: true, userEvent: 'input.paste.list' });
    return true;
  },
});
