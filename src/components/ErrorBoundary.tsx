import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let errorMessage = "An unexpected error occurred.";
      try {
        const parsed = JSON.parse(this.state.error?.message || "");
        if (parsed.error) errorMessage = `Firestore Error: ${parsed.error} (${parsed.operationType} on ${parsed.path})`;
      } catch (e) {
        errorMessage = this.state.error?.message || errorMessage;
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-950 p-6 relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,#1e293b,transparent)] opacity-50" />
          <div className="max-w-md w-full bg-slate-900/50 border border-rose-500/20 rounded-3xl backdrop-blur-xl p-10 shadow-2xl relative z-10">
            <div className="w-16 h-16 bg-rose-500/10 rounded-2xl flex items-center justify-center border border-rose-500/20 mb-8 mx-auto">
              <div className="w-8 h-8 bg-rose-500 rounded-lg animate-pulse" />
            </div>
            <h1 className="text-xl font-black text-white uppercase tracking-[0.2em] mb-4 text-center">System Fault Detected</h1>
            <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl mb-8">
              <p className="text-xs text-rose-400 font-mono leading-relaxed text-center">{errorMessage}</p>
            </div>
            <button 
              onClick={() => window.location.reload()}
              className="w-full py-4 bg-rose-600 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] hover:bg-rose-500 transition-all shadow-lg shadow-rose-900/20"
            >
              Initialize Recovery
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
