import { create } from "zustand";

type CreateDefaults = { projectKey?: string; statusId?: string; sprintId?: string | null; epicId?: string | null; dueDate?: string; type?: "EPIC" | "STORY" | "TASK" | "BUG" };
type UiState = {
  collapsed: boolean;
  drawer: boolean;
  createIssue: CreateDefaults | null;
  shortcuts: boolean;
  set: (patch: Partial<Omit<UiState, "set">>) => void;
};
export const useUi = create<UiState>((set) => ({ collapsed: false, drawer: false, createIssue: null, shortcuts: false, set }));
