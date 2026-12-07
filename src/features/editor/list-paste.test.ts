import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { fromDisk } from '../../domain/documents';
import { listPasteChange } from './list-paste';
import { listPrefixField } from './list-navigation';
import { sourceFilesField } from './source-model';

function paste(marked: string, text: string) {
  const anchor = marked.indexOf('|'), head = marked.lastIndexOf('|');
  const doc = marked.replaceAll('|', '');
  const file = fromDisk({ path: 'メモ/記録.md', revision: 'r', content: doc });
  const state = EditorState.create({ doc, selection: { anchor, head: head === anchor ? head : head - 1 }, extensions: [sourceFilesField.init(() => [file]), listPrefixField, EditorState.tabSize.of(4)] });
  const change = listPasteChange(state, text);
  if (!change) return null;
  return state.update(change).state.doc.toString();
}

describe('箇条書きの貼り付け', () => {
  it('空項目の記号を重ねず、チェック状態と親子を貼り付け先の深さへ移す', () => {
    expect(paste('- 親\n    - |\n- 次', '\t+ 一\r\n\t    + 子\r\n\t+ [x] 二\r\n')).toBe('- 親\n    - 一\n        + 子\n    - [x] 二\n- 次');
    expect(paste('- |', '    - 最初\n        - 子\n    - 次')).toBe('- 最初\n    - 子\n- 次');
  });
  it('選択した項目だけ置き換え、選択外の本文は項目として残す', () => {
    expect(paste('- |残す\n    - 元の子', '- 第一\n- 第二')).toBe('- 第一\n- 第二\n- 残す\n    - 元の子');
    expect(paste('- 前\n|- 置換一\n- 置換二\n|- 後', '- 貼付')).toBe('- 前\n- 貼付\n- 後');
  });
  it('引用内のリストと空行を含む続きの段落を維持する', () => {
    expect(paste('> - |', '- 本文\n\n  続き\n- 次')).toBe('> - 本文\n>\n>   続き\n> - 次');
  });
  it('途中のキャレット、コード、混在する文書は通常の貼り付けに任せる', () => {
    expect(paste('- 本|文', '- 項目')).toBeNull();
    expect(paste('```md\n- |\n```', '- 項目')).toBeNull();
    expect(paste('- |', '- - -')).toBeNull();
    expect(paste('- |', '- 項目\n\n別の段落')).toBeNull();
  });
});
