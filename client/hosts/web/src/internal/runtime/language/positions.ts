import type { Position } from "vscode-languageserver-protocol";

export function positionAt(source: string, offset: number): Position {
  const lines = source.slice(0, offset).split("\n");

  return { line: lines.length - 1, character: lines.at(-1)?.length ?? 0 };
}

export function offsetAt(source: string, { line, character }: Position): number | undefined {
  const lines = source.split("\n");
  const current = lines[line];

  if (current === undefined || character < 0 || character > current.length || !Number.isInteger(character)) {
    return undefined;
  }

  let offset = character;
  for (let index = 0; index < line; index++) {
    offset += (lines[index]?.length ?? 0) + 1;
  }

  return offset;
}
