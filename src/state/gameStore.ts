import { create } from "zustand";

export type ScreenMode = "title" | "playing";
export type TitleModalKind = "none" | "settings" | "credits" | "inventory" | "quit";

export interface GameSettings {
  readonly fogDensity: number;
  readonly atmosphericEffects: boolean;
  readonly cameraParallax: boolean;
}

export interface GameStoreState {
  readonly screenMode: ScreenMode;
  readonly activeModal: TitleModalKind;
  readonly hasSaveData: boolean;
  readonly settings: GameSettings;
  readonly enterWorld: () => void;
  readonly returnToTitle: () => void;
  readonly openModal: (modal: TitleModalKind) => void;
  readonly closeModal: () => void;
  readonly updateSettings: (partial: Partial<GameSettings>) => void;
  readonly resetSettings: () => void;
}

export const DEFAULT_SETTINGS: GameSettings = {
  fogDensity: 0.0068,
  atmosphericEffects: true,
  cameraParallax: true,
};

export const useGameStore = create<GameStoreState>((set) => ({
  screenMode: "title",
  activeModal: "none",
  hasSaveData: false,
  settings: DEFAULT_SETTINGS,

  enterWorld: () =>
    set({
      screenMode: "playing",
      activeModal: "none",
    }),

  returnToTitle: () =>
    set({
      screenMode: "title",
      activeModal: "none",
    }),

  openModal: (modal) => set({ activeModal: modal }),

  closeModal: () => set({ activeModal: "none" }),

  updateSettings: (partial) =>
    set((state) => ({
      settings: {
        ...state.settings,
        ...partial,
      },
    })),

  resetSettings: () =>
    set({
      settings: DEFAULT_SETTINGS,
    }),
}));
