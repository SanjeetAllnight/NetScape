import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "@/app/App";
import "@/index.css";
import "leaflet/dist/leaflet.css";
import "@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css";
import "@xyflow/react/dist/style.css";
import { initializePwa } from "@/pwa/register";
import { initializeTheme } from "@/stores/themeStore";

// Initialize theme synchronously before first render (defaults to Soft Mint & Pine Green)
initializeTheme();

// Initialize PWA service worker (prompt mode, app shell precache only)
initializePwa();

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element '#root' not found in document");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

