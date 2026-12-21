import { create } from "zustand";

export type ScreenMode = "title" | "loading" | "menu" | "playing";
export type TitleModalKind =
  | "none"
  | "profile"
  | "load"
  | "settings"
  | "credits"
  | "inventory"
  | "quit";

export interface PlayerProfile {
  readonly explorerName: string;
  readonly createdAt: string;
  readonly lastPlayedAt: string;
  readonly region: string;
}

export interface GameSettings {
  readonly fogDensity: number;
  readonly atmosphericEffects: boolean;
  readonly cameraParallax: boolean;
}

export interface LoadingState {
  readonly progress: number;
  readonly label: string;
  readonly error: string | null;
  readonly attemptId: number;
}

export interface GameStoreState {
  readonly screenMode: ScreenMode;
  readonly activeModal: TitleModalKind;
  readonly hasSaveData: boolean;
  readonly playerProfile: PlayerProfile | null;
  readonly settings: GameSettings;
  readonly loading: LoadingState;
  readonly startLoading: () => void;
  readonly retryLoading: () => void;
  readonly setLoadingProgress: (progress: number, label: string) => void;
  readonly setLoadingError: (error: string) => void;
  readonly enterMenu: () => void;
  readonly createProfileAndStart: (explorerName: string) => void;
  readonly continueSession: () => void;
  readonly clearProfile: () => void;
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

const INITIAL_LOADING_STATE: LoadingState = {
  progress: 0,
  label: "Preparing ancient chamber...",
  error: null,
  attemptId: 0,
};

function getInitialScreenMode(): ScreenMode {
  if (typeof window === "undefined") return "title";
  const screenParam = new URLSearchParams(window.location.search).get("screen");
  if (screenParam === "loading") return "loading";
  if (screenParam === "menu") return "menu";
  if (screenParam === "playing") return "playing";
  return "title";
}

const PROFILE_STORAGE_KEY = "eotw_player_profile_v1";

function loadStoredProfile(): PlayerProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    if (
      typeof parsed.explorerName === "string" &&
      parsed.explorerName.trim().length > 0 &&
      typeof parsed.createdAt === "string"
    ) {
      return {
        explorerName: parsed.explorerName.trim(),
        createdAt: parsed.createdAt,
        lastPlayedAt:
          typeof parsed.lastPlayedAt === "string" ? parsed.lastPlayedAt : parsed.createdAt,
        region:
          typeof parsed.region === "string" ? parsed.region : "Verdant Reach",
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveStoredProfile(profile: PlayerProfile | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!profile) {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    }
  } catch {
    // Ignore storage quota errors
  }
}

const initialProfile = loadStoredProfile();

export const useGameStore = create<GameStoreState>((set) => ({
  screenMode: getInitialScreenMode(),
  activeModal: "none",
  hasSaveData: initialProfile !== null,
  playerProfile: initialProfile,
  settings: DEFAULT_SETTINGS,
  loading: INITIAL_LOADING_STATE,

  startLoading: () =>
    set((state) => ({
      screenMode: "loading",
      activeModal: "none",
      loading: {
        progress: 0,
        label: "Initializing WebGL engine...",
        error: null,
        attemptId: state.loading.attemptId + 1,
      },
    })),

  retryLoading: () =>
    set((state) => ({
      screenMode: "loading",
      loading: {
        progress: 0,
        label: "Retrying Verdant Reach asset load...",
        error: null,
        attemptId: state.loading.attemptId + 1,
      },
    })),

  setLoadingProgress: (progress, label) =>
    set((state) => ({
      loading: {
        ...state.loading,
        progress: Math.max(state.loading.progress, Math.min(1, progress)),
        label,
        error: null,
      },
    })),

  setLoadingError: (error) =>
    set((state) => ({
      loading: {
        ...state.loading,
        error,
      },
    })),

  enterMenu: () =>
    set({
      screenMode: "menu",
      activeModal: "none",
    }),

  createProfileAndStart: (explorerName) => {
    const cleanName = explorerName.trim();
    if (!cleanName) return;
    const now = new Date().toISOString();
    const profile: PlayerProfile = {
      explorerName: cleanName,
      createdAt: now,
      lastPlayedAt: now,
      region: "Verdant Reach",
    };
    saveStoredProfile(profile);
    set({
      playerProfile: profile,
      hasSaveData: true,
      screenMode: "playing",
      activeModal: "none",
    });
  },

  continueSession: () =>
    set((state) => {
      if (!state.playerProfile) return state;
      const updated: PlayerProfile = {
        ...state.playerProfile,
        lastPlayedAt: new Date().toISOString(),
      };
      saveStoredProfile(updated);
      return {
        playerProfile: updated,
        hasSaveData: true,
        screenMode: "playing",
        activeModal: "none",
      };
    }),

  clearProfile: () => {
    saveStoredProfile(null);
    set({
      playerProfile: null,
      hasSaveData: false,
      activeModal: "none",
    });
  },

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
