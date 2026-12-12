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
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F6F0] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-stone-200 rounded-2xl p-8 shadow-sm">
            <h2 className="text-2xl font-bold text-stone-900 mb-2">Expedition Interrupted</h2>
            <p className="text-sm text-stone-600 mb-4">
              Something went wrong while syncing with the Vault archives.
            </p>
            <pre className="text-xs bg-stone-100 text-stone-800 p-3 rounded-lg overflow-auto max-h-40 mb-6">
              {this.state.message}
            </pre>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-stone-900 text-white text-sm font-semibold rounded-lg hover:bg-stone-800 transition-colors"
            >
              Reload Expedition
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
