export interface ExplorerSilhouetteProps {
  readonly isCompleting: boolean;
}

/**
 * Subtle synchronized cyan rim-light pulse positioned directly over the single
 * intact painted explorer in the chamber backdrop.
 * Avoids rendering a duplicate overlay silhouette or second staff.
 */
export default function ExplorerSilhouette({
  isCompleting,
}: ExplorerSilhouetteProps) {
  return (
    <div
      className={`explorer-silhouette-layer ${isCompleting ? "is-completing" : ""}`}
      aria-hidden="true"
    >
      <div className="explorer-rim-pulse" />
    </div>
  );
}
