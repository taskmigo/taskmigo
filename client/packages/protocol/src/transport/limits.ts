/** Per-connection structural and concurrency limits, bounded by Protocol. */
export interface TransportLimitOptions {
  readonly maxInFlight?: number;
  readonly maxPayloadBytes?: number;
}

export interface TransportLimits {
  readonly maxInFlight: number;
  readonly maxPayloadBytes: number;
}

export function boundedInteger(value: number, maximum: number, name: string): number {
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum) {
    throw new RangeError(name + " must be a positive integer no greater than " + maximum);
  }

  return value;
}

export function resolveTransportLimits(options: TransportLimitOptions): TransportLimits {
  return {
    maxInFlight: boundedInteger(options.maxInFlight ?? 64, 1024, "maxInFlight"),
    maxPayloadBytes: boundedInteger(options.maxPayloadBytes ?? 262_144, 4_194_304, "maxPayloadBytes"),
  };
}

/** Check plain-data shape and a conservative structural budget, not exact structured-clone bytes. */
function checkPayload(input: unknown, maxBytes: number, optional?: { omitted: boolean }): boolean {
  let remaining = maxBytes;
  let nodes = 0;
  const ancestors = new WeakSet<object>();

  function visit(value: unknown, depth: number): boolean {
    remaining -= 8;
    nodes += 1;
    if (remaining < 0 || depth > 32 || nodes > 16_384) {
      return false;
    }
    if (typeof value === "string") {
      remaining -= value.length * 2;

      return remaining >= 0;
    }
    if (typeof value === "number") {
      return Number.isFinite(value);
    }
    if (typeof value === "boolean" || (typeof value === "object" && !value)) {
      return true;
    }
    if (typeof value !== "object" || ancestors.has(value)) {
      return false;
    }
    if (Array.isArray(value)) {
      remaining -= value.length * 8;
      if (Object.getPrototypeOf(value) !== Array.prototype || value.length > 16_384 || remaining < 0) {
        return false;
      }
    } else {
      const prototype = Object.getPrototypeOf(value);
      if (prototype && prototype !== Object.prototype) {
        return false;
      }
    }
    ancestors.add(value);
    const keys = Object.keys(value);
    if (Array.isArray(value) && keys.length !== value.length) {
      return false;
    }
    for (const [index, key] of keys.entries()) {
      if (Array.isArray(value) && String(index) !== key) {
        return false;
      }
      remaining -= key.length * 2;
      const property = Object.getOwnPropertyDescriptor(value, key);
      if (remaining < 0 || !property || !Object.hasOwn(property, "value")) {
        return false;
      }
      if (property.value === undefined && optional && !Array.isArray(value)) {
        optional.omitted = true;
      } else if (!visit(property.value, depth + 1)) {
        return false;
      }
    }
    ancestors.delete(value);

    return true;
  }

  try {
    return visit(input, 0);
  } catch {
    return false;
  }
}

export function isBoundedPayload(input: unknown, maxBytes: number) {
  return checkPayload(input, maxBytes);
}

// Only walk again when a caller explicitly supplied an absent optional field.
function omitAbsent(input: unknown): unknown {
  if (Array.isArray(input)) {
    return input.map((item: unknown) => omitAbsent(item));
  }
  if (input && typeof input === "object") {
    return Object.fromEntries(
      Object.entries(input)
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => [key, omitAbsent(value)]),
    );
  }

  return input;
}

export function wirePayload(input: unknown, maxBytes: number) {
  const state = { omitted: false };
  if (!checkPayload(input, maxBytes, state)) {
    return;
  }

  return state.omitted ? omitAbsent(input) : input;
}
