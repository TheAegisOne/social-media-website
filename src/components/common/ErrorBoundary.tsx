import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error): void {
    console.error('SocialPilot AI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed.operationType && parsed.error) {
          friendly = `Firebase ${parsed.operationType} on ${parsed.path || 'database'}: ${parsed.error}`;
        }
      } catch {
        // Plain error string
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#080C17] p-6 text-slate-100">
          <div className="w-full max-w-lg rounded-xl border border-rose-500/30 bg-[#0D1426] p-6">
            <h1 className="text-lg font-bold text-white">Something went wrong</h1>
            <p className="mt-2 break-words text-sm text-rose-200">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
            >
              Reload SocialPilot AI
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
