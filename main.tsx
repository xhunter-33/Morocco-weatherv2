import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import HomePage from "./pages/_index";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import "./base.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnReconnect: true,
      retry: 1,
    },
  },
});

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const appBase = new URL(import.meta.env.BASE_URL, window.location.href);
  navigator.serviceWorker
    .register(new URL("sw.js", appBase), { scope: appBase.pathname })
    .catch((error: unknown) => console.warn("Offline support could not be registered:", error));
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <HomePage />
      </QueryClientProvider>
    </AppErrorBoundary>
  </React.StrictMode>,
);
