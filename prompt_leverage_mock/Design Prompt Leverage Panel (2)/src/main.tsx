
import { createRoot } from "react-dom/client";
import App from "./app/App.tsx";
import { VscodeApp } from "./app/VscodeApp.tsx";
import "./styles/index.css";

const hasVscodeApi = typeof (globalThis as any).acquireVsCodeApi === "function";
createRoot(document.getElementById("root")!).render(hasVscodeApi ? <VscodeApp /> : <App />);
  