import { Component } from 'react';
import { AlertOctagon, RefreshCw } from 'lucide-react';

/**
 * Top-level React error boundary preventing blank screens on unexpected runtime errors.
 */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : 'Unexpected application error.',
    };
  }

  componentDidCatch(error) {
    // Error captured cleanly by boundary state for user recovery UI
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught:', error);
    }
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="app-canvas flex min-h-screen items-center justify-center p-6">
          <div
            role="alert"
            className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-7 text-center shadow-[var(--shadow-card)]"
          >
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-brand-red">
              <AlertOctagon className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 font-display text-lg font-bold text-navy-900">
              Something went wrong
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {this.state.errorMessage || 'An unexpected error interrupted rendering.'}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reload Application</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
