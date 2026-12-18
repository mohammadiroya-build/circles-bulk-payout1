import { Component, type ErrorInfo, type ReactNode } from 'react';
import { errorDetails } from '../lib/errors';

interface State {
  error: unknown;
  copied: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, copied: false };

  static getDerivedStateFromError(error: unknown): State {
    return { error, copied: false };
  }

  componentDidCatch(_error: unknown, _info: ErrorInfo) {}

  copy = async () => {
    try {
      await navigator.clipboard.writeText(errorDetails(this.state.error));
      this.setState({ copied: true });
    } catch {
      /* clipboard may be blocked */
    }
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-xl font-bold">Something broke on our side</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Your saved recipient list is still safe in this browser. Reload the page to pick up where you left off.
        </p>
        <div className="flex gap-3">
          <button className="btn-primary" onClick={() => window.location.reload()}>
            Reload
          </button>
          <button className="btn-ghost" onClick={this.copy}>
            {this.state.copied ? 'Copied' : 'Copy details'}
          </button>
        </div>
      </div>
    );
  }
}
