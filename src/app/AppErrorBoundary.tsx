import { Component, type ErrorInfo, type PropsWithChildren } from "react";
import { Button } from "../components/ui/Button";

interface AppErrorBoundaryState {
  readonly hasError: boolean;
}

export class AppErrorBoundary extends Component<
  PropsWithChildren,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Qubit Studio encountered a rendering error.", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="app-error">
          <div className="app-error-panel">
            <p className="section-kicker">APPLICATION ERROR</p>
            <h1>Qubit Studio could not load this view.</h1>
            <p>Your work has not been changed. Reload the application to try again.</p>
            <Button onClick={() => window.location.reload()} variant="primary">
              Reload application
            </Button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
