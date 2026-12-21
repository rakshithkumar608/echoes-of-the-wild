import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import GameViewport from "./components/GameViewport";
import LoadingScreen from "./components/loading/LoadingScreen";
import MainMenuScreen from "./components/menu/MainMenuScreen";
import AtmosphericOverlay from "./components/title/AtmosphericOverlay";
import TitleBackdrop from "./components/title/TitleBackdrop";
import TitleScreen from "./components/title/TitleScreen";
import { useGameStore } from "./state/gameStore";
import "./styles/game.css";
import "./styles/loading.css";
import "./styles/menu.css";
import "./styles/title.css";

function App() {
  const screenMode = useGameStore((s) => s.screenMode);
  const loading = useGameStore((s) => s.loading);
  const startLoading = useGameStore((s) => s.startLoading);
  const retryLoading = useGameStore((s) => s.retryLoading);
  const enterMenu = useGameStore((s) => s.enterMenu);
  const returnToTitle = useGameStore((s) => s.returnToTitle);

  useEffect(() => {
    if (screenMode !== "playing") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        enterMenu();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [screenMode, enterMenu]);

  return (
    <main className="app">
      {screenMode !== "title" && <GameViewport />}

      {screenMode === "title" && (
        <>
          <TitleBackdrop />
          <AtmosphericOverlay />
          <TitleScreen onSplashComplete={startLoading} />
        </>
      )}

      {screenMode === "loading" && (
        <LoadingScreen
          progress={loading.progress}
          label={loading.label}
          error={loading.error}
          onComplete={enterMenu}
          onRetry={retryLoading}
        />
      )}

      {screenMode === "menu" && <MainMenuScreen />}

      {screenMode === "playing" && (
        <>
          <AtmosphericOverlay />
          <button
            type="button"
            className="world-title-return-btn"
            onClick={returnToTitle}
          >
            <ArrowLeft size={15} aria-hidden />
            <span>Title Screen (Esc)</span>
          </button>
        </>
      )}
    </main>
  );
}

export default App;
