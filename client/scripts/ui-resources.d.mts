export type UIResourceDeclaration = {
  id: string;
  label: string;
  context: "instance" | "organization";
  replaces: string[];
};

export type UIManifest = {
  version: string;
  resources: UIResourceDeclaration[];
  families: UIResourceDeclaration[];
};

export function collect(
  files: { path: string; source: string }[],
  retired: string[],
  baseRetired?: string[],
): UIManifest;

export function unretired(before: UIManifest, after: UIManifest, retired: string[]): string[];

export function forgotten(before: UIManifest, after: UIManifest): string[];
