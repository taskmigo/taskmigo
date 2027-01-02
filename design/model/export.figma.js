// Runs inside `openpencil eval`, after `const ids = [...]`: the PNG of each layer in base64. One run opens the document
// once, where `openpencil export` would open it again for every layer.
const images = {};
for (const id of ids) {
  const node = await figma.getNodeByIdAsync(id);
  images[id] = figma.base64Encode(await node.exportAsync({ format: "PNG" }));
}
return images;
