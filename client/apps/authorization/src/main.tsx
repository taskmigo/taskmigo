import { createRoot } from "react-dom/client";

import { readLoginContext } from "./features/login/login-context";
import { LoginScreen } from "./features/login/login-screen";
import "./styles.css";

const root = document.querySelector<HTMLElement>("#login-root");
if (!root) {
  throw new Error("Missing authorization application root");
}

createRoot(root).render(<LoginScreen {...readLoginContext(root)} />);
