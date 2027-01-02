// Runs inside `openpencil eval`: returns the document as plain data, with variables named instead of numbered.
const collections = figma.variables.getLocalVariableCollections();
const variables = figma.variables.getLocalVariables();
const styles = await figma.getLocalTextStylesAsync();
const collectionById = new Map(collections.map((item) => [item.id, item]));
const variableName = (id) => variables.find((item) => item.id === id)?.name ?? `missing:${id}`;
const styleName = (id) => styles.find((item) => item.id === id)?.name ?? `missing:${id}`;

const value = (raw) => (raw?.type === "VARIABLE_ALIAS" ? { alias: variableName(raw.id) } : raw);

const paints = (list) =>
  Array.isArray(list)
    ? list.map((paint) => ({
        type: paint.type,
        visible: paint.visible !== false,
        opacity: paint.opacity ?? 1,
        color: paint.color,
        gradient: paint.gradientStops,
        image: paint.imageHash,
        variable: paint.boundVariables?.color ? variableName(paint.boundVariables.color.id) : null,
      }))
    : [];

function bindings(node) {
  const result = {};
  for (const [field, bound] of Object.entries(node.boundVariables ?? {})) {
    if (field === "fills" || field === "strokes") continue;
    const alias = Array.isArray(bound) ? bound[0] : bound;
    if (alias?.id) result[field] = variableName(alias.id);
  }
  return result;
}

const layout = [
  "x",
  "y",
  "width",
  "height",
  "visible",
  "opacity",
  "layoutMode",
  "layoutWrap",
  "itemSpacing",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "primaryAxisAlignItems",
  "counterAxisAlignItems",
  "primaryAxisSizingMode",
  "counterAxisSizingMode",
  "layoutGrow",
  "layoutAlign",
  "cornerRadius",
  "strokeWeight",
  "strokeTopWeight",
  "strokeRightWeight",
  "strokeBottomWeight",
  "strokeLeftWeight",
  "strokeAlign",
  "topLeftRadius",
  "topRightRadius",
  "bottomLeftRadius",
  "bottomRightRadius",
  "textAlignHorizontal",
  "textAlignVertical",
  "textDecoration",
  "clipsContent",
  "rotation",
  "blendMode",
  "characters",
  "fontSize",
];

const plain = (item) => (typeof item === "number" ? Math.round(item * 1000) / 1000 : item);

async function dump(node) {
  // A name reaches logs and reports, so it stays on one line.
  const result = { id: node.id, type: node.type, name: node.name.replace(/[\u0000-\u001f]+/g, " ") };
  for (const key of layout) {
    const item = node[key];
    if (item !== undefined && typeof item !== "symbol") result[key] = plain(item);
  }
  // What else changes the look of a layer, so that the diff cannot miss it.
  if (node.type === "TEXT") result.font = `${node.fontName?.family} ${node.fontName?.style}`;
  if (node.effects?.length > 0) result.effects = node.effects.map(({ boundVariables: _bound, ...effect }) => effect);
  if (node.type === "VECTOR") result.paths = node.vectorPaths?.map((path) => path.data);
  result.fills = paints(node.fills);
  result.strokes = paints(node.strokes);
  result.bound = bindings(node);
  if (node.textStyleId) result.textStyle = styleName(node.textStyleId);
  const modes = Object.entries(node.explicitVariableModes ?? {});
  if (modes.length > 0) {
    result.modes = Object.fromEntries(
      modes.map(([collection, mode]) => {
        const found = collectionById.get(collection);
        return [found?.name ?? collection, found?.modes.find((item) => item.modeId === mode)?.name ?? mode];
      }),
    );
  }
  const metadata = node.getPluginData?.("taskmigo");
  if (metadata) result.meta = JSON.parse(metadata);
  if (node.type === "INSTANCE") result.main = node.mainComponent?.id ?? null;
  if (node.children) result.children = await Promise.all(node.children.map(dump));
  return result;
}

return {
  collections: collections.map((item) => ({ name: item.name, modes: item.modes.map((mode) => mode.name) })),
  variables: variables.map((item) => {
    const collection = collectionById.get(item.variableCollectionId);
    return {
      name: item.name,
      collection: collection.name,
      type: item.resolvedType,
      values: Object.fromEntries(collection.modes.map((mode) => [mode.name, value(item.valuesByMode[mode.modeId])])),
      description: item.description ?? "",
      syntax: item.codeSyntax?.WEB ?? "",
    };
  }),
  textStyles: styles.map((style) => ({
    name: style.name,
    family: style.fontName.family,
    style: style.fontName.style,
    size: style.fontSize,
    lineHeight: style.lineHeight?.value ?? 0,
    letterSpacing: style.letterSpacing?.value ?? 0,
  })),
  pages: await Promise.all(
    figma.root.children.map(async (page) => ({
      name: page.name,
      children: await Promise.all(page.children.map(dump)),
    })),
  ),
};
