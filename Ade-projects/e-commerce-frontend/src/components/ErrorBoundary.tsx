import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

interface Props { children: ReactNode; resetKey: string }
interface State { error: Error | null }

class Boundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State { return { error }; }

  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Page crashed:', error, info.componentStack); }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const stale = /dynamically imported module|Importing a module script failed|Loading chunk/i.test(error.message);
    return (
      <div className="grid min-h-screen place-items-center bg-paper px-4">
        <div className="card w-full max-w-md p-6 text-center" role="alert">
          <h1 className="font-display text-xl font-bold text-ink">Something went wrong</h1>
          <p className="mt-2 text-sm text-mute">{stale ? 'A newer version of the app is available. Reload to get it.' : 'This page hit an unexpected problem. Reloading usually fixes it.'}</p>
          {!stale && <pre className="mt-4 max-h-40 overflow-auto rounded-lg bg-ink/5 p-3 text-left text-xs text-ink/80 whitespace-pre-wrap">{error.message}</pre>}
          <div className="mt-5 flex justify-center gap-2">
            <button className="btn-primary" onClick={() => window.location.reload()}>Reload page</button>
            <a className="btn-ghost" href="/">Go to home</a>
          </div>
        </div>
      </div>
    );
  }
}

/** Catches a crash on any screen and shows it, instead of an empty page. Moving to another page clears it. */
export function ErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Boundary resetKey={pathname}>{children}</Boundary>;
}
