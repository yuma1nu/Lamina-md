import { EditorState, type StateCommand } from '@codemirror/state';
import { commonmarkLanguage } from '@codemirror/lang-markdown';
import { compose, type TextChange } from '../../domain/documents';
import { sourceFilesField } from './source-model';
import { formatLines } from './formatting';
import { taskMarker } from './task-marker';
export { taskMarker } from './task-marker';

// Work against each physical source, including selections across month labels.
function taskCommand(cycle: boolean): StateCommand { return ({ state, dispatch }) => {
  if (state.readOnly) return true;
  const files = state.field(sourceFilesField), { segments } = compose(files);
  const lines: { from: number; task: ReturnType<typeof taskMarker>; insertion: number; prefix: string; marker: { from: number; to: number } | undefined; normalize: boolean }[] = [];
  files.forEach((file, index) => {
    const segment = segments[index], local = EditorState.create({ doc: file.content });
    const selected = new Set<number>();
    for (const range of state.selection.ranges) {
      if (range.to < segment.from || range.from > segment.to || !range.empty && range.to === segment.from) continue;
      const first = local.doc.lineAt(Math.max(0, range.from - segment.from)).number;
      const end = Math.min(file.content.length, range.to - segment.from), lastLine = local.doc.lineAt(end);
      const last = lastLine.number - (!range.empty && end === lastLine.from && end > 0 ? 1 : 0);
      for (let n = first; n <= last; n++) selected.add(n);
    }
    if (!selected.size) return;
    const marks = new Map<number, { from: number; to: number }>(), excluded: { from: number; to: number }[] = [];
    const frontmatter = /^---[ \t]*\n[\s\S]*?\n---[ \t]*(?:\n|$)/.exec(file.content)?.[0].length ?? 0;
    commonmarkLanguage.parser.parse(file.content).iterate({ enter(node) {
      if (['FencedCode', 'CodeBlock', 'HTMLBlock', 'LinkReference', 'HorizontalRule'].includes(node.name) || /^(?:ATX|Setext)Heading/.test(node.name)) {
        excluded.push({ from: node.from, to: node.to }); return false;
      }
      if (node.name === 'ListMark') marks.set(local.doc.lineAt(node.from).number, { from: node.from, to: node.to });
    } });
    for (const number of selected) {
      const line = local.doc.line(number);
      if (cycle && !line.text.trim() && state.selection.ranges.some(range => !range.empty)) continue;
      if (line.from < frontmatter || excluded.some(range => range.from <= line.to && range.to > line.from)) continue;
      // Explicit conversion also recognizes a numbered marker in a lazy
      // paragraph continuation (e.g. a pasted "3." after an unordered item).
      const raw = /^(?:[ \t]*>[ \t]?)*[ \t]*([-+*]|\d+[.)])(?=[ \t]|$)/.exec(line.text);
      const marker = marks.get(number) ?? (!cycle && raw ? { from: line.from + raw[0].length - raw[1].length, to: line.from + raw[0].length } : undefined);
      const task = marker === undefined ? null : taskMarker(file.content, marker.to);
      const indentation = /^(?:[ \t]*>[ \t]?)*[ \t]*/.exec(line.text)![0].length;
      const insertion = marker === undefined ? line.from + indentation : marker.to + /^[ \t]*/.exec(file.content.slice(marker.to, line.to))![0].length;
      const checkbox = cycle ? '[x] ' : '[ ] ';
      lines.push({ from: segment.from, task, marker, normalize: !cycle && !!marker && !/^[-+*]$/.test(file.content.slice(marker.from, marker.to)), insertion: segment.from + insertion, prefix: (marker === undefined ? '- ' : '') + checkbox });
    }
  });
  if (!lines.length) return true;
  const allTasks = lines.every(line => line.task);
  // Remove both list marker and checkbox; promote any descendants so they
  // remain editable lists rather than becoming indented code blocks.
  if (cycle && allTasks && lines.every(line => !line.task!.checked)) return formatLines('plain')({ state, dispatch });
  const changes: TextChange[] = lines.flatMap(line => [
    ...(line.normalize ? [{ from: line.from + line.marker!.from, to: line.from + line.marker!.to, insert: '-' }] : []),
    ...(line.task
    ? !cycle || !allTasks ? [] : [{ from: line.from + line.task.checkFrom, to: line.from + line.task.checkFrom + 1, insert: ' ' }]
    : [{ from: line.insertion, to: line.insertion, insert: line.prefix }]),
  ]);
  if (changes.length) {
    const set = state.changes(changes.sort((a, b) => a.from - b.from));
    dispatch(state.update({ changes: set, selection: state.selection.map(set), scrollIntoView: true, userEvent: 'input.task' }));
  }
  return true;
}; }

/** Ctrl+L: checked → unchecked → plain text → checked. */
export const markdownTaskToggle = taskCommand(true);
/** Explicit conversion is idempotent and keeps existing completion states. */
export const addTaskCheckboxes = taskCommand(false);
