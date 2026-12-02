import { useId, useRef, useState, type FormEvent } from 'react';
import { Settings } from 'lucide-react';
import { editorFontFamily, editorFonts, useEditorFont } from './editor-font';

const customOption = '__custom__';

export function EditorFontSettings() {
  const current = useEditorFont(state => state.name);
  const save = useEditorFont(state => state.save);
  const [choice, setChoice] = useState('');
  const [custom, setCustom] = useState('');
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const hintId = useId();
  const name = choice === customOption ? custom.trim() : choice;

  function open() {
    const preset = editorFonts.some(font => font.name === current);
    setChoice(preset ? current : customOption);
    setCustom(preset ? '' : current);
    setError('');
    dialog.current?.showModal();
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (choice === customOption && !name) return;
    try {
      save(name);
      dialog.current?.close();
    } catch {
      setError('フォント設定を保存できませんでした。');
    }
  }

  return <>
    <button className="icon-button" title="表示設定" aria-label="表示設定" onClick={open}><Settings size={17} /></button>
    <dialog ref={dialog} className="create-dialog editor-font-dialog" aria-labelledby={titleId}>
      <form onSubmit={apply}>
        <div className="dialog-heading"><h2 id={titleId}>表示設定</h2></div>
        <label>本文フォント
          <select autoFocus value={choice} onChange={event => setChoice(event.target.value)} aria-describedby={hintId}>
            {editorFonts.map(font => <option key={font.name} value={font.name}>{font.label}</option>)}
            <option value={customOption}>フォント名を入力…</option>
          </select>
        </label>
        {choice === customOption && <label>フォント名
          <input required value={custom} maxLength={120} onChange={event => setCustom(event.target.value)} placeholder="例：Noto Sans JP" />
        </label>}
        <p id={hintId}>PCにインストール済みのフォントを使います。指定のフォントにない文字は既定のフォントで表示します。</p>
        <div className="editor-font-preview" role="group" aria-label="プレビュー" style={{ fontFamily: editorFontFamily(name) }}>技術ノートの本文　測定値 12.5 mm<br />The quick brown fox jumps over the lazy dog.</div>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" className="button" onClick={() => dialog.current?.close()}>キャンセル</button>
          <button type="submit" className="button primary" disabled={choice === customOption && !name}>適用</button>
        </footer>
      </form>
    </dialog>
  </>;
}
