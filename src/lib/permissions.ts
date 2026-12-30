export type RoleName = "ADMIN" | "MANAGER" | "MEMBER" | "VIEWER";

export const ROLE_LABEL: Record<RoleName, string> = {
  ADMIN: "Administrador",
  MANAGER: "Gerente de projeto",
  MEMBER: "Membro",
  VIEWER: "Visualizador",
};

const RULES = {
  "project.create": ["ADMIN", "MANAGER"],
  "project.edit": ["ADMIN", "MANAGER"],
  "project.delete": ["ADMIN"],
  "issue.create": ["ADMIN", "MANAGER", "MEMBER"],
  "issue.edit": ["ADMIN", "MANAGER", "MEMBER"],
  "issue.delete": ["ADMIN", "MANAGER"],
  "sprint.manage": ["ADMIN", "MANAGER"],
  "comment.create": ["ADMIN", "MANAGER", "MEMBER"],
  "users.admin": ["ADMIN"],
  view: ["ADMIN", "MANAGER", "MEMBER", "VIEWER"],
} as const satisfies Record<string, readonly RoleName[]>;

export type Permission = keyof typeof RULES;

export const can = (role: RoleName | null | undefined, permission: Permission) =>
  !!role && (RULES[permission] as readonly RoleName[]).includes(role);

/** Papel válido em um projeto: administrador do espaço vê tudo; visualizador do espaço nunca passa de visualizador. */
export function effectiveRole(workspaceRole: RoleName, projectRole?: RoleName | null): RoleName | null {
  if (workspaceRole === "ADMIN") return "ADMIN";
  if (!projectRole) return null;
  return workspaceRole === "VIEWER" ? "VIEWER" : projectRole;
}
