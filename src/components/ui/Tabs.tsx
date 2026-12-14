import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export interface TabItem {
  readonly content: ReactNode;
  readonly id: string;
  readonly label: string;
}

export interface TabsProps {
  readonly ariaLabel: string;
  readonly defaultTabId?: string;
  readonly tabs: readonly TabItem[];
}

export function Tabs({ ariaLabel, defaultTabId, tabs }: TabsProps) {
  const id = useId();
  const initialTabId =
    tabs.find((tab) => tab.id === defaultTabId)?.id ?? tabs[0]?.id ?? "";
  const [activeTabId, setActiveTabId] = useState(initialTabId);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];

  if (!activeTab) {
    return null;
  }

  function selectTab(index: number) {
    const tab = tabs[index];
    if (!tab) {
      return;
    }

    setActiveTabId(tab.id);
    tabRefs.current[index]?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | undefined;

    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex !== undefined) {
      event.preventDefault();
      selectTab(nextIndex);
    }
  }

  const activeIndex = tabs.indexOf(activeTab);
  const tabId = `${id}-tab-${activeIndex}`;

  return (
    <div className="ui-tabs">
      <div aria-label={ariaLabel} className="ui-tab-list" role="tablist">
        {tabs.map((tab, index) => {
          const selected = tab.id === activeTab.id;
          const currentTabId = `${id}-tab-${index}`;

          return (
            <button
              aria-controls={`${id}-panel-${index}`}
              aria-selected={selected}
              className={`ui-tab${selected ? " is-active" : ""}`}
              id={currentTabId}
              key={tab.id}
              onClick={() => setActiveTabId(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              role="tab"
              tabIndex={selected ? 0 : -1}
              type="button"
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        aria-labelledby={tabId}
        className="ui-tab-panel"
        id={`${id}-panel-${activeIndex}`}
        role="tabpanel"
        tabIndex={0}
      >
        {activeTab.content}
      </div>
    </div>
  );
}
