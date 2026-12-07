"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { copy } from "@cookalong/config";
import { ErrorState } from "@cookalong/ui";

interface Props {
  children: ReactNode;
  fallbackMessage?: string;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    if (process.env.NODE_ENV !== "production") {
      console.error("[ErrorBoundary]", error.message, info.componentStack);
    }
  }

  override render() {
    if (this.state.hasError) {
      return (
        <ErrorState
          message={this.props.fallbackMessage ?? copy.errors.unknown}
          onRetry={() => this.setState({ hasError: false })}
        />
      );
    }
    return this.props.children;
  }
}
