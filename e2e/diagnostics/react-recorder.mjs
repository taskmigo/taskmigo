/**
 * Browser init script. Installs the React DevTools global hook before React loads and writes one
 * payload-free "[render] {...}" console record per commit: component names, render counts, renders
 * caused only by a parent, self time, the parent component and why it rendered (prop names and kinds,
 * never values). Names need an unmangled build; times need a profiling build.
 * It runs inside the page, so it must not reference anything outside its own body.
 */
export function installRenderRecorder() {
  if (window.top !== window || window.__REACT_DEVTOOLS_GLOBAL_HOOK__) return;
  // Function, class, forward-ref and memo fibers.
  const componentTags = new Set([0, 1, 11, 14, 15]);
  const performedWork = 1;

  const nameOf = (type) => {
    if (!type) return undefined;
    if (typeof type === "function") return type.displayName || type.name || undefined;
    return type.displayName || nameOf(type.render) || nameOf(type.type);
  };

  // Prop names and value kinds only. A new function or object each time is what defeats memoization.
  const changedProps = (before, after) => {
    if (before === after) return [];
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...keys]
      .filter((key) => !Object.is(before[key], after[key]))
      .slice(0, 8)
      .map((key) => `prop:${key.slice(0, 40)}:${typeof after[key]}`);
  };

  const changedState = (fiber, previous) => {
    if (fiber.tag === 1) return fiber.memoizedState !== previous.memoizedState;
    let next = fiber.memoizedState;
    let last = previous.memoizedState;
    while (next && last) {
      // Effect hooks allocate a new record on every render; only state-like hooks have a queue.
      if (next.queue && !Object.is(next.memoizedState, last.memoizedState)) return true;
      next = next.next;
      last = last.next;
    }
    return false;
  };

  const changedContext = (fiber, previous) => {
    let next = fiber.dependencies?.firstContext;
    let last = previous.dependencies?.firstContext;
    while (next && last) {
      if (!Object.is(next.memoizedValue, last.memoizedValue)) return true;
      next = next.next;
      last = last.next;
    }
    return false;
  };

  const reasonsFor = (fiber) => {
    const previous = fiber.alternate;
    if (!previous) return ["mount"];
    const reasons = changedProps(previous.memoizedProps, fiber.memoizedProps);
    if (changedState(fiber, previous)) reasons.push("state");
    if (changedContext(fiber, previous)) reasons.push("context");
    return reasons.length > 0 ? reasons : ["parent"];
  };

  const record = (fiber, totals, parent) => {
    // A bailed-out fiber keeps PerformedWork clear.
    if (fiber.alternate && (fiber.flags & performedWork) === 0) return;
    const name = nameOf(fiber.type);
    if (!name) return;
    let self = fiber.actualDuration ?? 0;
    for (let child = fiber.child; child; child = child.sibling) self -= child.actualDuration ?? 0;
    const key = `${parent}>${name}`;
    const entry = totals.get(key) ?? [name, 0, 0, 0, {}, parent];
    const reasons = reasonsFor(fiber);
    entry[1] += 1;
    if (reasons[0] === "parent") entry[2] += 1;
    entry[3] += Math.max(0, self);
    for (const reason of reasons) entry[4][reason] = (entry[4][reason] ?? 0) + 1;
    totals.set(key, entry);
  };

  const walk = (root, totals) => {
    const stack = [[root, ""]];
    while (stack.length > 0) {
      const [fiber, parent] = stack.pop();
      const isComponent = componentTags.has(fiber.tag);
      if (isComponent) record(fiber, totals, parent);
      const childParent = (isComponent && nameOf(fiber.type)) || parent;
      // React reuses the whole child list when nothing below was updated; its flags are stale then.
      if (fiber.alternate && fiber.child === fiber.alternate.child) continue;
      for (let child = fiber.child; child; child = child.sibling) stack.push([child, childParent]);
    }
  };

  const renderers = new Map();
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    renderers,
    supportsFiber: true,
    isDisabled: false,
    inject(renderer) {
      renderers.set(renderers.size + 1, renderer);
      return renderers.size;
    },
    checkDCE() {},
    onScheduleFiberRoot() {},
    onCommitFiberUnmount() {},
    onPostCommitFiberRoot() {},
    onCommitFiberRoot(_renderer, root) {
      try {
        const totals = new Map();
        walk(root.current, totals);
        if (totals.size === 0) return;
        const duration = root.current.actualDuration ?? 0;
        console.debug(
          "[render] " + JSON.stringify({ time: Date.now() - duration, duration, components: [...totals.values()] }),
        );
      } catch {
        // Diagnostics must never break the application.
      }
    },
  };
}
