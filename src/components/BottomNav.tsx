import type { TabId } from "../types";
import type { Strings } from "../i18n";

interface BottomNavProps {
  t: Strings;
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  isAdmin: boolean;
}

export function BottomNav({ t, activeTab, onSelectTab, isAdmin }: BottomNavProps) {
  const tabs: { id: TabId; label: string; icon: (active: boolean) => preact.JSX.Element }[] = [
    {
      id: "muzmurs",
      label: t.tabMuzmurs,
      icon: (active) => (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? "2.2" : "1.8"} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" fill={active ? "currentColor" : "none"} />
          <circle cx="18" cy="16" r="3" fill={active ? "currentColor" : "none"} />
        </svg>
      ),
    },
    {
      id: "favorites",
      label: t.tabFavorites,
      icon: (active) => (
        <svg width="20" height="20" viewBox="0 0 24 24" fill={active ? "currentColor" : "none"} stroke="currentColor" stroke-width={active ? "2" : "1.8"} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      ),
    },
    {
      id: "playlists",
      label: t.tabPlaylists,
      icon: (active) => (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? "2.4" : "1.8"} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="8" y1="6" x2="21" y2="6" />
          <line x1="8" y1="12" x2="21" y2="12" />
          <line x1="8" y1="18" x2="21" y2="18" />
          <line x1="3" y1="6" x2="3.01" y2="6" />
          <line x1="3" y1="12" x2="3.01" y2="12" />
          <line x1="3" y1="18" x2="3.01" y2="18" />
        </svg>
      ),
    },
    ...(isAdmin
      ? [
          {
            id: "add" as TabId,
            label: t.tabAdd,
            icon: (active: boolean) => (
              <svg width="20" height="20" viewBox="0 0 24 24" fill={active ? "currentColor" : "none"} stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <line x1="12" y1="8" x2="12" y2="16" stroke={active ? "var(--nav-active-bg)" : "currentColor"} stroke-width="2.2" />
                <line x1="8" y1="12" x2="16" y2="12" stroke={active ? "var(--nav-active-bg)" : "currentColor"} stroke-width="2.2" />
              </svg>
            ),
          },
        ]
      : []),
    {
      id: "settings",
      label: t.tabSettings,
      icon: (active) => (
        <svg width="20" height="20" viewBox="0 0 24 24" fill={active ? "currentColor" : "none"} stroke="currentColor" stroke-width={active ? "1.8" : "1.8"} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          <circle cx="12" cy="12" r="3" fill={active ? "var(--nav-active-bg)" : "none"} stroke={active ? "var(--nav-active-bg)" : "currentColor"} />
        </svg>
      ),
    },
  ];

  return (
    <nav class="bottom-nav" aria-label="Main navigation">
      <div class="bottom-nav-inner">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              class={`bottom-nav-item ${active ? "active" : ""}`}
              onClick={() => onSelectTab(tab.id)}
              aria-current={active ? "page" : undefined}
              aria-label={tab.label}
            >
              <span class="bottom-nav-icon">{tab.icon(active)}</span>
              <span class="bottom-nav-label">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
