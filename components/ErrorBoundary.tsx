
import React, { ErrorInfo, ReactNode, Component } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Button } from './ui/Button';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

class ErrorBoundary extends React.Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null
  };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReset = () => {
    // Clear critical storage that might be causing loops/crashes
    localStorage.removeItem('xf_installed');
    localStorage.removeItem('xf_mode');
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white dark:bg-slate-800 shadow-2xl rounded-xl border border-red-100 dark:border-red-900/30 p-8 text-center">
            <div className="w-20 h-20 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="h-10 w-10 text-red-600 dark:text-red-500" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Something went wrong</h1>
            <p className="text-slate-500 dark:text-slate-400 mb-6">
              The application encountered an unexpected error.
            </p>
            
            <div className="text-left bg-slate-100 dark:bg-slate-950 p-4 rounded-lg mb-6 overflow-auto max-h-48 text-xs font-mono border border-slate-200 dark:border-slate-700">
              <p className="text-red-600 font-bold mb-2">{this.state.error?.toString()}</p>
              <pre className="text-slate-500">{this.state.errorInfo?.componentStack}</pre>
            </div>

            <div className="flex gap-3 justify-center">
                <Button onClick={() => window.location.reload()} variant="secondary">
                    <RefreshCw className="h-4 w-4 mr-2"/> Reload Page
                </Button>
                <Button onClick={this.handleReset} className="bg-red-600 hover:bg-red-700 text-white">
                    <Home className="h-4 w-4 mr-2"/> Hard Reset
                </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
