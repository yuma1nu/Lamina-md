import { create } from 'zustand';

const storageKey = 'lamina.editorFont';
const maxFontNameLength = 120;

export const editorFonts = [
  { name: '', label: '既定（Segoe UI Variable）' },
  { name: 'Yu Gothic UI', label: '游ゴシック UI' },
  { name: 'Meiryo', label: 'メイリオ' },
  { name: 'Yu Mincho', label: '游明朝' },
  { name: 'BIZ UDGothic', label: 'BIZ UDゴシック' },
  { name: 'BIZ UDMincho', label: 'BIZ UD明朝' },
  { name: 'Cascadia Code', label: 'Cascadia Code' },
  { name: 'Consolas', label: 'Consolas' },
];

function readFontName(value: string): string {
  const name = value.trim();
  if (name.length > maxFontNameLength || /[\u0000-\u001f\u007f]/.test(name)) return '';
  return name;
}

export function editorFontFamily(name: string): string {
  const family = readFontName(name);
  return family ? `"${family.replace(/["\\]/g, '\\$&')}", var(--font-body)` : 'var(--font-body)';
}

function storedEditorFont(): string {
  try { return readFontName(localStorage.getItem(storageKey) ?? ''); }
  catch { return ''; }
}

export const useEditorFont = create<{ name: string; save: (value: string) => void }>(set => ({
  name: storedEditorFont(),
  save(value) {
    const name = readFontName(value);
    if (value.trim() && !name) throw new Error('フォント名を確認してください。');
    if (name) localStorage.setItem(storageKey, name);
    else localStorage.removeItem(storageKey);
    set({ name });
  },
}));
