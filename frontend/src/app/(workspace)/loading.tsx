export default function LoadingWorkspace() {
  return <div role="status" aria-label="Loading workspace">
    <div className="skeleton skeleton-heading" />
    <div className="glass loading-panel">
      <div className="skeleton" /><div className="skeleton" /><div className="skeleton" />
    </div>
  </div>;
}
