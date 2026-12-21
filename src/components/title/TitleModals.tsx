import { RotateCcw, X } from "lucide-react";
import { useEffect } from "react";
import { useGameStore } from "../../state/gameStore";

export default function TitleModals() {
  const activeModal = useGameStore((s) => s.activeModal);
  const settings = useGameStore((s) => s.settings);
  const closeModal = useGameStore((s) => s.closeModal);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const resetSettings = useGameStore((s) => s.resetSettings);

  useEffect(() => {
    if (activeModal === "none") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeModal, closeModal]);

  if (activeModal === "none") {
    return null;
  }

  return (
    <div
      className="title-modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeModal();
      }}
    >
      <div
        className="title-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="title-modal-heading"
      >
        <div className="title-modal-header">
          <h2 id="title-modal-heading" className="title-modal-title">
            {activeModal === "load" && "Load Game"}
            {activeModal === "settings" && "Settings"}
            {activeModal === "inventory" && "Expedition Inventory"}
            {activeModal === "credits" && "Credits"}
            {activeModal === "quit" && "Exit Game"}
          </h2>
          <button
            type="button"
            className="title-modal-close"
            aria-label="Close dialog"
            onClick={closeModal}
          >
            <X size={18} aria-hidden />
          </button>
        </div>

        <div className="title-modal-body">
          {activeModal === "load" && (
            <div className="modal-copy">
              <p>
                No saved expeditions were found yet. Start a{" "}
                <strong>New Game</strong> or select <strong>Continue</strong>{" "}
                to enter Verdant Reach.
              </p>
              <div className="title-modal-actions">
                <button
                  type="button"
                  className="modal-btn modal-btn-primary"
                  onClick={closeModal}
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {activeModal === "settings" && (
            <div className="settings-list">
              <label className="setting-row">
                <span className="setting-meta">
                  <span className="setting-label">Atmospheric Mist Density</span>
                  <span className="setting-value">
                    {(settings.fogDensity * 1000).toFixed(1)}
                  </span>
                </span>
                <input
                  type="range"
                  min={0.002}
                  max={0.014}
                  step={0.0004}
                  value={settings.fogDensity}
                  onChange={(e) =>
                    updateSettings({ fogDensity: Number(e.target.value) })
                  }
                />
              </label>

              <label className="setting-toggle">
                <span className="setting-label">Echo Spores & Vignette</span>
                <input
                  type="checkbox"
                  checked={settings.atmosphericEffects}
                  onChange={(e) =>
                    updateSettings({ atmosphericEffects: e.target.checked })
                  }
                />
              </label>

              <label className="setting-toggle">
                <span className="setting-label">Title Camera Parallax</span>
                <input
                  type="checkbox"
                  checked={settings.cameraParallax}
                  onChange={(e) =>
                    updateSettings({ cameraParallax: e.target.checked })
                  }
                />
              </label>

              <div className="title-modal-actions">
                <button
                  type="button"
                  className="modal-btn modal-btn-secondary"
                  onClick={resetSettings}
                >
                  <RotateCcw size={15} aria-hidden />
                  <span>Reset Defaults</span>
                </button>
                <button
                  type="button"
                  className="modal-btn modal-btn-primary"
                  onClick={closeModal}
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {activeModal === "inventory" && (
            <div className="modal-copy">
              <p>
                Your expedition pack and Echo Core gear will be accessible during
                active exploration once player character and Echo Core systems are
                implemented.
              </p>
              <div className="title-modal-actions">
                <button
                  type="button"
                  className="modal-btn modal-btn-primary"
                  onClick={closeModal}
                >
                  Return
                </button>
              </div>
            </div>
          )}

          {activeModal === "credits" && (
            <div className="modal-copy">
              <p>
                <strong>ECHOES OF THE WILD</strong> — Region 01: Verdant Reach
                prototype.
              </p>
              <p className="modal-muted">
                Built with Babylon.js, React, TypeScript, Zustand, and Blender
                5.3.1 procedural environment assets.
              </p>
              <div className="title-modal-actions">
                <button
                  type="button"
                  className="modal-btn modal-btn-primary"
                  onClick={closeModal}
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {activeModal === "quit" && (
            <div className="modal-copy">
              <p>
                Web browsers prevent applications from closing tabs automatically.
                You can close this browser tab directly or return to the title
                screen.
              </p>
              <div className="title-modal-actions">
                <button
                  type="button"
                  className="modal-btn modal-btn-primary"
                  onClick={closeModal}
                >
                  Stay on Title Screen
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
