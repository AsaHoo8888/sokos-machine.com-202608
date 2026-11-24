// Excel quotes cells containing tabs or line breaks and doubles embedded quotes.
export function parseParameterPaste(text: string): string[][] {
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  const input = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (char === '"' && (quoted || cell === "")) {
      if (quoted && input[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (char === "\t" || char === "\n")) {
      rows[rows.length - 1].push(cell);
      cell = "";
      if (char === "\n") rows.push([]);
    } else cell += char;
  }
  rows[rows.length - 1].push(cell);
  if (input.endsWith("\n") && rows.length > 1) rows.pop();
  return rows;
}

export function pasteParameterCells(table: string[][], cells: string[][], row: number, column: number): string[][] {
  const width = Math.max(2, ...table.map((r) => r.length), column + Math.max(...cells.map((r) => r.length)));
  const result = Array.from({ length: Math.max(table.length, row + cells.length) }, (_, i) =>
    Array.from({ length: width }, (_, j) => table[i]?.[j] ?? ""));
  cells.forEach((r, i) => r.forEach((cell, j) => { result[row + i][column + j] = cell; }));
  return result;
}
