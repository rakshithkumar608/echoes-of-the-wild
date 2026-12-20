import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import GameViewport from "./components/GameViewport";
import AtmosphericOverlay from "./components/title/AtmosphericOverlay";
import TitleBackdrop from "./components/title/TitleBackdrop";
import TitleScreen from "./components/title/TitleScreen";
import { useGameStore } from "./state/gameStore";
import "./styles/game.css";
import "./styles/title.css";

function App() {
  const screenMode = useGameStore((s) => s.screenMode);
  const returnToTitle = useGameStore((s) => s.returnToTitle);

  useEffect(() => {
    if (screenMode !== "playing") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        returnToTitle();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [screenMode, returnToTitle]);

  return (
    <main className="app">
      <GameViewport />
      {screenMode === "title" && <TitleBackdrop />}
      <AtmosphericOverlay />
      {screenMode === "title" ? (
        <TitleScreen />
      ) : (
        <button
          type="button"
          className="world-title-return-btn"
          onClick={returnToTitle}
        >
          <ArrowLeft size={15} aria-hidden />
          <span>Title Screen (Esc)</span>
        </button>
      )}
    </main>
  );
}

export default App;
