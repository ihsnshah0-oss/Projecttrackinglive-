import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
  isQuota: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
    isQuota: false,
  };

  static getDerivedStateFromError(error: Error): State {
    const raw = error?.message ?? 'An unexpected error occurred.';
    let friendly = 'Something went wrong while syncing the board. Please refresh and try again.';
    let isQuota = false;

    if (raw.includes('Quota exceeded') || raw.includes('resource-exhausted')) {
      friendly =
        'The free daily Firestore quota has been reached. Usage resets at midnight Pacific time.';
      isQuota = true;
    } else if (raw.includes('Missing or insufficient permissions') || raw.includes('permission-denied')) {
      friendly =
        'You do not have permission to view or update this board. Ask the board owner to open link sharing or sign in with the right Google account.';
    }

    return { hasError: true, message: friendly, isQuota };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught boundary error:', error, info.componentStack);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '', isQuota: false });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 text-center">
          <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-semibold text-slate-900">
            {this.state.isQuota ? 'Daily quota reached' : 'Unable to load board'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">{this.state.message}</p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reload page
          </button>
        </div>
      </div>
    );
  }
}
