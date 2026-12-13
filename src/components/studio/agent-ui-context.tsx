"use client";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

/** Un seul fil. L'étoile propose un texte, que le client peut modifier, ignorer ou envoyer lui-même. */
type Suggestion = { projectId: string; text: string };
const AgentUi = createContext(false);
const AgentPanel = createContext({
  open: false,
  setOpen: (_value: boolean) => {},
  suggestion: null as Suggestion | null,
  offer: (_draft: Suggestion | null) => {},
});
export function AgentUiProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const offer = useCallback((draft: Suggestion | null) => {
    setSuggestion(draft);
    if (draft) setOpen(true);
  }, []);
  return (
    <AgentUi.Provider value={enabled}>
      <AgentPanel.Provider value={{ open: enabled && open, setOpen, suggestion, offer }}>{children}</AgentPanel.Provider>
    </AgentUi.Provider>
  );
}
export const useAgentUi = () => useContext(AgentUi);
export const useAgentPanel = () => useContext(AgentPanel);
