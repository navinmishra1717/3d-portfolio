import React from 'react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[castle] render error:', error, info?.componentStack);
    this.props.onError?.(error);
  }

  render() {
    if (this.state.error) return this.props.fallback ?? null;
    return this.props.children;
  }
}

/** For optional in-world pieces (e.g. 3D text if the font fails to load). */
export function SilentBoundary({ children }) {
  return <ErrorBoundary fallback={null}>{children}</ErrorBoundary>;
}
