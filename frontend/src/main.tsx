/**
 * Browser entry point.
 *
 * Mounts the single-page dashboard into #root. All routing is hash-based (see
 * App.tsx), so the same static build works at a domain root or under a subpath.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
