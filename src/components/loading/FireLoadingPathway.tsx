export interface FireLoadingPathwayProps {
  readonly progress: number;
  readonly isCompleting: boolean;
}

/**
 * Sleek, compact cyan-blue loading bar driven by real Babylon.js asset-loading
 * progress (0..1) with a smooth travelling cyan energy shimmer and crisp glowing tip.
 */
export default function FireLoadingPathway({
  progress,
  isCompleting,
}: FireLoadingPathwayProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const widthPct = `${(clamped * 100).toFixed(2)}%`;

  return (
    <div
      className={`blue-loader-wrap ${isCompleting ? "is-completing" : ""}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
    >
      <div className="blue-loader-track">
        <div className="blue-loader-fill" style={{ width: widthPct }}>
          <span className="blue-loader-shimmer" aria-hidden="true" />
          {clamped > 0.01 && <span className="blue-loader-tip" aria-hidden="true" />}
        </div>
      </div>
    </div>
  );
}
