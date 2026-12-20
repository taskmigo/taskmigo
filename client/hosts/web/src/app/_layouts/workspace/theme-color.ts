import type { ThemeColor } from "#/internal/runtime/settings/account-settings.ts";

import { localPreference } from "./local-preference";

/// The theme color chosen on the account; the browser copy only speeds up the first paint.
export const themeColorPreference = localPreference<ThemeColor>("taskmigo-theme-color", "indigo", ["indigo", "blue"]);
