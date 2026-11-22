import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { applyTemplate } from "./theme.ts";
import "./styles.css";
import "./editor/thumbs.css";
import "./editor/panels.css";
import "./editor/publish.css";
import "./themes/sonar/editor.css";
import "./themes/okto/editor.css";

applyTemplate();
const root = document.getElementById("root");
if (!root) throw new Error("#root manquant");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
