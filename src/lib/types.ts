import type { RoleName } from "./permissions";
import type { CategoryName, Shape, IssueTypeName, PriorityName } from "./labels";
export type { IssueCard, IssueDetail } from "@/server/services/issues";
export type { Dashboard, ProjectReport, SprintReport } from "@/server/services/reports";

export type Person = { id: string; name: string; avatarColor: string; jobTitle: string | null; role: RoleName; isMember: boolean };
export type Status = { id: string; name: string; category: CategoryName; position: number; wipLimit: number | null };
export type Sprint = { id: string; name: string; goal: string; state: "PLANNED" | "ACTIVE" | "COMPLETED"; startDate: string | null; endDate: string | null; completedAt: string | null; committedPoints: number | null; completedPoints: number | null };
export type ProjectDetail = {
  id: string; key: string; name: string; description: string; icon: string; color: string; type: "SCRUM" | "KANBAN" | "TASKS"; methodology: string; leadId: string | null;
  archived: boolean; favorite: boolean; role: RoleName; people: Person[]; statuses: Status[]; sprints: Sprint[];
  components: { id: string; name: string; description: string }[];
  versions: { id: string; name: string; description: string; releaseDate: string | null; released: boolean }[];
  workflow: { restricted: boolean; transitions: { fromId: string; toId: string }[] };
  labels: string[];
  github: boolean;
};
export type GithubRepo = { id: string; fullName: string; secret: string; url: string; lastEventAt: string | null; commits: number };
export type ProjectSummary = { id: string; key: string; name: string; description: string; icon: string; color: string; type: ProjectDetail["type"]; lead: { name: string; avatarColor: string } | null; favorite: boolean; archived: boolean; memberCount: number; issueCount: number; role: RoleName };
export type Me = { id: string; name: string; email: string; avatarColor: string; jobTitle: string | null; prefs: { widgets?: string[] }; role: RoleName; workspaceId: string; unread: number; workspaces: { id: string; name: string }[]; canCreateProject: boolean; canAdminUsers: boolean };
export type Activity = { id: string; action: string; field: string | null; fromValue: string | null; toValue: string | null; createdAt: string; actor: { name: string; avatarColor: string } | null; issue?: { key: string; title: string } | null; projectKey?: string };
export type Notice = { id: string; type: string; title: string; link: string; readAt: string | null; createdAt: string };
export type SearchResult = { total: number; pages: number; issues: (import("@/server/services/issues").IssueCard & { status: { name: string; category: CategoryName; shape?: Shape }; assignee: { name: string; avatarColor: string } | null; sprintName: string | null })[] };
export type { CategoryName, IssueTypeName, PriorityName };
