import React from "react";

type Props = { children: React.ReactNode };
type State = { hasError: boolean };

export class AppErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Morocco Weather interface error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#08111b", color: "#e8f1f8", fontFamily: "system-ui, sans-serif" }}>
          <section style={{ width: "min(100%, 440px)", padding: 24, border: "1px solid #263b4c", borderRadius: 16, background: "#101e2b" }}>
            <p style={{ color: "#8ce9f2", fontWeight: 700, letterSpacing: 2 }}>MOROCCO WX</p>
            <h1>Something went wrong</h1>
            <p style={{ color: "#a8bac8", lineHeight: 1.6 }}>The weather workspace hit an unexpected error. Reload the page to try again.</p>
            <button type="button" onClick={() => window.location.reload()} style={{ padding: "12px 16px", border: 0, borderRadius: 10, background: "#35c5d8", color: "#04151b", fontWeight: 700, cursor: "pointer" }}>Reload website</button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}
