import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import "../packages/ui/src/firefox-128-click-workaround";
import "../packages/ui/src/theme.css";

// Testing Library unmounts by itself only when the hooks of Vitest are global.
afterEach(cleanup);
