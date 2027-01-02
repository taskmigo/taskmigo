// Walks the document model.

export function* layers(node, path = []) {
  for (const child of node.children ?? []) {
    const childPath = [...path, child];
    yield { node: child, path: childPath };
    yield* layers(child, childPath);
  }
}

export function* allLayers(model) {
  for (const page of model.pages) {
    for (const item of layers(page)) yield { ...item, page };
  }
}

/** The names of the variables and text styles that a layer binds. */
export function usedNames(model) {
  const used = new Set();
  for (const { node } of allLayers(model)) {
    for (const paint of [...node.fills, ...node.strokes]) if (paint.variable) used.add(paint.variable);
    for (const name of Object.values(node.bound)) used.add(name);
    if (node.textStyle) used.add(node.textStyle);
  }
  return used;
}
