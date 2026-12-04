import { Component } from 'react';
import type { ReactNode, ErrorInfo } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary] Caught error:', error, info);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.fallback) {
      return this.props.fallback;
    }

    return (
      <div className="flex flex-col items-center justify-center min-h-60 gap-4 p-8 text-center"
      >
        <AlertTriangle className="text-error shrink-0"
          size={40}
          aria-hidden="true"
        />
        <h2 className="text-lg font-semibold text-text-primary m-0"
        >
          Something went wrong
        </h2>
        {this.state.error && (
          <p className="text-sm text-text-secondary m-0 max-w-120 font-mono bg-bg-subtle py-2 px-3 rounded-md [word-break:break-word]"
          >
            {this.state.error.message}
          </p>
        )}
        <button className="inline-flex items-center gap-2 h-10 py-0 px-4 bg-primary text-primary-text border-0 rounded-md text-sm font-medium font-sans cursor-pointer"
          type="button"
          onClick={this.handleReload}
        >
          Reload page
        </button>
      </div>
    );
  }
}
