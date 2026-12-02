/** Positions in the original Markdown; no synthetic characters enter the file. */
export function taskMarker(text: string, markerTo: number) {
  const lineEnd = text.indexOf('\n', markerTo);
  const match = /^([ \t]+)\[([ xX])\](?:[ \t]+|$)/.exec(text.slice(markerTo, lineEnd < 0 ? text.length : lineEnd));
  return match ? { checkFrom: markerTo + match[1].length + 1, bodyFrom: markerTo + match[0].length, checked: match[2] !== ' ' } : null;
}
