"use client";

import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="flex flex-col items-center justify-center rounded-2xl border p-12 text-center" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
          <div className="mb-3 text-3xl">⚠️</div>
          <h3 className="mb-1 text-lg font-bold">Something went wrong</h3>
          <p className="text-sm" style={{ color: "var(--text3)" }}>
            Try refreshing the page
          </p>
          <button
            onClick={() => this.setState({ hasError: false })}
            className="mt-4 rounded-lg px-4 py-2 text-sm font-medium"
            style={{ background: "var(--accent)", color: "#fff" }}
          >
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
