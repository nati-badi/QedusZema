import { Component, type ComponentChildren } from "preact";

interface ErrorBoundaryProps {
  children: ComponentChildren;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: "",
  };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message || error.name
        : String(error || "Unknown error");
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown) {
    console.error("Qedus Zema ErrorBoundary caught:", error);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <main class="error-boundary-screen">
          <div class="error-boundary-card" role="alert">
            <h1 class="error-boundary-title">Something went wrong</h1>
            <p class="error-boundary-desc">
              Qedus Zema ran into an unexpected error. Your favorites, playlists, and
              downloads are safe on this device.
            </p>
            <button
              type="button"
              class="primary-btn"
              onClick={this.handleReload}
            >
              Reload App
            </button>
            {this.state.message && (
              <details class="error-boundary-details">
                <summary>Error details</summary>
                <pre>{this.state.message}</pre>
              </details>
            )}
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
