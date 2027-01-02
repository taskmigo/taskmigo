// Preloaded into every OpenPencil process. It would otherwise fetch web fonts for the families a document names, so a
// document from a pull request could make requests, and a render would depend on what a provider answers.
globalThis.fetch = async (input) => {
  throw new TypeError(`The design tooling runs without network access: ${input?.url ?? input}`);
};
