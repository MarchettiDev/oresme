import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "@/App";
import { ToastProvider } from "@/components/Toasts";
import "@/styles/app.css";

const root = document.getElementById("root");
if (!root) throw new Error("Falta el nodo #root");

createRoot(root).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
);
