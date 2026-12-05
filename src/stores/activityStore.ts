/**
 * Ephemeral Session Engineering Activity Store.
 * Records only verified events observed in the current browser session.
 * Never persists a separate event database; persisted facts are read directly
 * from active DesignAggregate & AnalysisRecord timestamps.
 */

import { create } from "zustand";

export type ActivityCategory =
  | "project"
  | "design"
  | "topology"
  | "addressing"
  | "analysis"
  | "delivery";

export interface SessionActivityEntry {
  id: string;
  timestamp: number;
  category: ActivityCategory;
  title: string;
  detail: string;
}

export interface ActivityStoreState {
  entries: SessionActivityEntry[];
  recordEvent: (entry: Omit<SessionActivityEntry, "id" | "timestamp"> & { timestamp?: number }) => void;
  clearSessionActivity: () => void;
}

const MAX_SESSION_ENTRIES = 40;
let seq = 1;

export const useActivityStore = create<ActivityStoreState>((set) => ({
  entries: [],

  recordEvent: ({ category, title, detail, timestamp }) =>
    set((state) => {
      const next: SessionActivityEntry = {
        id: `act_${Date.now()}_${seq++}`,
        timestamp: timestamp ?? Date.now(),
        category,
        title,
        detail,
      };
      return {
        entries: [next, ...state.entries].slice(0, MAX_SESSION_ENTRIES),
      };
    }),

  clearSessionActivity: () => set({ entries: [] }),
}));
