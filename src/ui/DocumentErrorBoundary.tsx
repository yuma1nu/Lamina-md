import { Component, type ReactNode } from 'react';

export class DocumentErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return <div className="empty-pane" role="alert">
      <h2>文書を表示できませんでした</h2>
      <p>別のタブを開くか、アプリを起動し直してください。</p>
      <details><summary>エラーの詳細</summary><p>{error.message}</p></details>
    </div>;
  }
}
