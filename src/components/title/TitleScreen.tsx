import { Maximize2, Minimize2 } from "lucide-react";
import { useEffect, useState } from "react";
import GameLogo from "./GameLogo";
import TitleCharacterStage from "./TitleCharacterStage";
import TitleFooter from "./TitleFooter";
import TitleMenu from "./TitleMenu";
import TitleModals from "./TitleModals";

export default function TitleScreen() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  const toggleFullscreen = async (): Promise<void> => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted environments
    }
  };

  return (
    <section className="title-screen" aria-label="Title Screen">
      <TitleCharacterStage />

      <div className="title-top-utils">
        <button
          type="button"
          className="title-util-btn"
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          onClick={() => {
            void toggleFullscreen();
          }}
        >
          {isFullscreen ? (
            <Minimize2 size={16} aria-hidden />
          ) : (
            <Maximize2 size={16} aria-hidden />
          )}
        </button>
      </div>

      <div className="title-shell">
        <div className="title-left-column">
          <GameLogo />
          <TitleMenu />
        </div>
      </div>

      <TitleFooter />
      <TitleModals />
    </section>
  );
}
