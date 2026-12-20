import {
  Backpack,
  Compass,
  Play,
  Power,
  Settings,
  Users,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ComponentType,
} from "react";
import { useGameStore } from "../../state/gameStore";

type MenuActionId =
  | "continue"
  | "new-game"
  | "settings"
  | "inventory"
  | "credits"
  | "quit";

interface MenuItemDef {
  readonly id: MenuActionId;
  readonly label: string;
  readonly icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  readonly disabled?: boolean;
  readonly hint?: string;
}

export default function TitleMenu() {
  const hasSaveData = useGameStore((s) => s.hasSaveData);
  const activeModal = useGameStore((s) => s.activeModal);
  const enterWorld = useGameStore((s) => s.enterWorld);
  const openModal = useGameStore((s) => s.openModal);

  const items = useMemo<readonly MenuItemDef[]>(
    () => [
      {
        id: "continue",
        label: "Continue",
        icon: Play,
        disabled: !hasSaveData,
        hint: hasSaveData ? undefined : "No saved expedition yet",
      },
      {
        id: "new-game",
        label: "New Game",
        icon: Compass,
      },
      {
        id: "settings",
        label: "Settings",
        icon: Settings,
      },
      {
        id: "inventory",
        label: "Inventory",
        icon: Backpack,
      },
      {
        id: "credits",
        label: "Credits",
        icon: Users,
      },
      {
        id: "quit",
        label: "Quit",
        icon: Power,
      },
    ],
    [hasSaveData]
  );

  const [activeId, setActiveId] = useState<MenuActionId>(
    hasSaveData ? "continue" : "new-game"
  );
  const buttonRefs = useRef<Partial<Record<MenuActionId, HTMLButtonElement | null>>>({});

  const triggerItem = (id: MenuActionId): void => {
    switch (id) {
      case "continue":
        if (hasSaveData) enterWorld();
        break;
      case "new-game":
        enterWorld();
        break;
      case "settings":
        openModal("settings");
        break;
      case "inventory":
        openModal("inventory");
        break;
      case "credits":
        openModal("credits");
        break;
      case "quit":
        openModal("quit");
        break;
    }
  };

  useEffect(() => {
    if (activeModal !== "none") return;

    const enabledItems = items.filter((item) => !item.disabled);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();

      const currentIdx = enabledItems.findIndex((i) => i.id === activeId);
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const nextIdx =
        currentIdx === -1
          ? 0
          : (currentIdx + delta + enabledItems.length) % enabledItems.length;
      const nextId = enabledItems[nextIdx].id;
      setActiveId(nextId);
      buttonRefs.current[nextId]?.focus();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeId, activeModal, items]);

  return (
    <nav className="title-menu" aria-label="Main Menu">
      <ul className="title-menu-list">
        {items.map((item, idx) => {
          const Icon = item.icon;
          const isActive = activeId === item.id && !item.disabled;
          const itemStyle = { "--item-idx": idx } as CSSProperties;

          return (
            <li
              key={item.id}
              className="title-menu-item"
              style={itemStyle}
            >
              <button
                ref={(el) => {
                  buttonRefs.current[item.id] = el;
                }}
                type="button"
                className={`title-menu-btn ${isActive ? "is-active" : ""} ${
                  item.disabled ? "is-disabled" : ""
                }`}
                aria-disabled={item.disabled || undefined}
                title={item.hint}
                onMouseEnter={() => {
                  if (!item.disabled) setActiveId(item.id);
                }}
                onFocus={() => {
                  if (!item.disabled) setActiveId(item.id);
                }}
                onClick={() => {
                  if (!item.disabled) {
                    setActiveId(item.id);
                    triggerItem(item.id);
                  }
                }}
              >
                {/* Chamfered cyan selection banner frame (visible when active) */}
                <svg
                  className="title-menu-frame"
                  viewBox="0 0 300 44"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <polygon
                    className="title-menu-frame-fill"
                    points="10,2 290,2 298,22 290,42 10,42 2,22"
                  />
                  <polygon
                    className="title-menu-frame-stroke"
                    points="10,2 290,2 298,22 290,42 10,42 2,22"
                  />
                </svg>

                <span
                  className="title-menu-diamond title-menu-diamond-left"
                  aria-hidden="true"
                />
                <Icon className="title-menu-icon" aria-hidden />
                <span className="title-menu-label">{item.label}</span>
                {item.disabled && (
                  <span className="title-menu-tag">No Save</span>
                )}
                <span
                  className="title-menu-diamond title-menu-diamond-right"
                  aria-hidden="true"
                />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
