"use client";

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";

interface KeyboardShortcutsContextType {
  showHelp: boolean;
  setShowHelp: (show: boolean) => void;
}

const KeyboardShortcutsContext = createContext<KeyboardShortcutsContextType | null>(null);

interface Props {
  children: ReactNode;
  onNewLink?: () => void;
  onEditSelected?: () => void;
  onSearchFocus?: () => void;
}

export function KeyboardShortcutsProvider({ children, onNewLink, onEditSelected, onSearchFocus }: Props) {
  const [showHelp, setShowHelp] = useState(false);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement)?.isContentEditable) {
      return;
    }

    if (e.key === "?" || (e.shiftKey && e.key === "/")) {
      e.preventDefault();
      setShowHelp(prev => !prev);
      return;
    }

    if (e.key === "Escape") {
      setShowHelp(prev => {
        if (prev) e.preventDefault();
        return false;
      });
      return;
    }

    if (e.key === "n" && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      onNewLink?.();
      return;
    }

    if (e.key === "e" && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      onEditSelected?.();
      return;
    }

    if (e.key === "/" && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      onSearchFocus?.();
      return;
    }
  }, [onNewLink, onEditSelected, onSearchFocus, showHelp]);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  return (
    <KeyboardShortcutsContext.Provider value={{ showHelp, setShowHelp }}>
      {children}
      {showHelp && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)" }}
          onClick={() => setShowHelp(false)}
        >
          <div 
            className="mx-4 w-full max-w-sm rounded-2xl p-6"
            style={{ background: "var(--bg2)", border: "1px solid var(--border)" }}
            onClick={e => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold">Keyboard Shortcuts</h2>
              <button
                onClick={() => setShowHelp(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-lg transition-colors hover:bg-white/5"
                style={{ color: "var(--text3)" }}
              >
                ×
              </button>
            </div>
            <div className="space-y-3">
              <ShortcutRow keyName="n" description="Add new link" />
              <ShortcutRow keyName="e" description="Edit selected link" />
              <ShortcutRow keyName="/" description="Focus search" />
              <ShortcutRow keyName="?" description="Toggle this help" />
            </div>
            <p className="mt-5 text-center text-xs" style={{ color: "var(--text3)" }}>
              Press Escape to close
            </p>
          </div>
        </div>
      )}
    </KeyboardShortcutsContext.Provider>
  );
}

function ShortcutRow({ keyName, description }: { keyName: string; description: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm" style={{ color: "var(--text2)" }}>{description}</span>
      <kbd 
        className="rounded-lg px-2.5 py-1.5 text-xs font-bold"
        style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)" }}
      >
        {keyName}
      </kbd>
    </div>
  );
}

export function useKeyboardShortcuts() {
  const context = useContext(KeyboardShortcutsContext);
  if (!context) {
    throw new Error("useKeyboardShortcuts must be used within KeyboardShortcutsProvider");
  }
  return context;
}