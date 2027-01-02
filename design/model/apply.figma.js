// Runs inside `openpencil eval -w` after `const operations = [...]`: applies a synchronization plan. It changes
// variables and text styles only; a layer is written only to give back the paint opacity that the release drops.
const collections = () => figma.variables.getLocalVariableCollections();
const variables = () => figma.variables.getLocalVariables();
const collectionNamed = (name) => collections().find((item) => item.name === name);
const variableNamed = (name) => variables().find((item) => item.name === name);

// Every font is loaded and the text styles are listed once, before the operations that need them.
await Promise.all(
  operations
    .filter((operation) => operation.op === "textStyle")
    .map((operation) => figma.loadFontAsync({ family: operation.family, style: operation.style })),
);
const styles = new Map((await figma.getLocalTextStylesAsync()).map((style) => [style.name, style]));

// The pinned release resets the opacity of a bound paint to 1 when its variable gets a new value.
const translucent = figma.root
  .findAll(() => true)
  .flatMap((node) => ["fills", "strokes"].map((field) => ({ node, field, paints: node[field] })))
  .filter(({ paints }) => Array.isArray(paints) && paints.some((paint) => paint.opacity < 1));

for (const operation of operations) {
  if (operation.op === "collection") {
    let collection = collectionNamed(operation.name);
    if (!collection) {
      collection = figma.variables.createVariableCollection(operation.name);
      collection.renameMode(collection.modes[0].modeId, operation.modes[0]);
    }
    for (const mode of operation.modes) {
      if (!collection.modes.some((item) => item.name === mode)) collection.addMode(mode);
    }
  } else if (operation.op === "variable") {
    const collection = collectionNamed(operation.collection);
    const variable =
      variableNamed(operation.name) ?? figma.variables.createVariable(operation.name, collection, operation.type);
    for (const mode of collection.modes) {
      const value = operation.values[mode.name];
      variable.setValueForMode(
        mode.modeId,
        value?.alias ? figma.variables.createVariableAlias(variableNamed(value.alias)) : value,
      );
    }
    variable.description = operation.description ?? "";
    if (operation.syntax) variable.setVariableCodeSyntax("WEB", operation.syntax);
    else if (variable.codeSyntax?.WEB) variable.removeVariableCodeSyntax("WEB");
  } else if (operation.op === "removeVariable") {
    variableNamed(operation.name).remove();
  } else if (operation.op === "removeTextStyle") {
    styles.get(operation.name).remove();
  } else {
    const style = styles.get(operation.name) ?? figma.createTextStyle();
    style.name = operation.name;
    style.fontName = { family: operation.family, style: operation.style };
    style.fontSize = operation.size;
    style.lineHeight = { unit: "PIXELS", value: operation.lineHeight };
    style.letterSpacing = { unit: "PIXELS", value: operation.letterSpacing };
  }
}
for (const { node, field, paints } of translucent) {
  node[field] = node[field].map((paint, index) => ({ ...paint, opacity: paints[index].opacity }));
}
return operations.length;
