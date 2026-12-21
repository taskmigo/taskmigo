// Production Turbopack loader. Match the import binding rather than source text:
// shadowed names, unrelated methods, comments and strings must remain untouched.
// Turbopack loads this file as CommonJS.
/* oxlint-disable typescript/no-require-imports */
const { parse } = require("@babel/parser");
const { default: traverse } = require("@babel/traverse");

/* oxlint-enable typescript/no-require-imports */
const entry = "@taskmigo/protocol/debug";

module.exports = function stripRpcDebug(source) {
  if (!source.includes(entry)) {
    return source;
  }

  const edits = [];
  const ast = parse(source, { sourceType: "module", plugins: ["typescript"] });

  traverse(ast, {
    ImportDeclaration(path) {
      if (path.node.source.value !== entry || path.node.importKind === "type") {
        return;
      }
      const [specifier] = path.node.specifiers;
      if (path.node.specifiers.length !== 1 || specifier.type !== "ImportNamespaceSpecifier") {
        throw new Error("Import RPC diagnostics as a namespace");
      }
      edits.push(path.node);
      const binding = path.scope.getBinding(specifier.local.name);
      for (const reference of binding.referencePaths) {
        const member = reference.parentPath;
        const call = member.parentPath;
        if (
          !member.isMemberExpression() ||
          member.node.object !== reference.node ||
          member.node.computed ||
          !call?.isCallExpression() ||
          call.node.callee !== member.node
        ) {
          throw new Error("RPC diagnostics must be direct method calls");
        }
        edits.push(call.node);
      }
    },
  });

  let boundary = source.length;
  for (const { start, end, type } of edits.toSorted((a, b) => b.start - a.start)) {
    if (end > boundary) {
      throw new Error("Do not nest RPC diagnostics");
    }
    boundary = start;
    const replacement = type === "ImportDeclaration" ? "" : "(void 0)";

    source =
      source.slice(0, start) + replacement + source.slice(start, end).replaceAll(/[^\n]/gu, "") + source.slice(end);
  }

  return source;
};
