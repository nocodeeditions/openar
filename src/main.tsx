import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { applyTheme } from "./sdk/themes.ts";
import "./styles.css";
import "./editor/thumbs.css";
import "./editor/panels.css";
import "./editor/publish.css";

// Styles des thèmes (themes/<id>/editor.css), chacun sous :root[data-theme~=<id>] : sans effet hors de son thème.
import.meta.glob("../themes/*/editor.css", { eager: true });

applyTheme();
const root = document.getElementById("root");
if (!root) throw new Error("#root manquant");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
