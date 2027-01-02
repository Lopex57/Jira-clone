"use client";
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { GithubRepo, IssueCard, IssueDetail, Me, Notice, Person, ProjectDetail, ProjectSummary } from "@/lib/types";

const get = <T,>(key: QueryKey, path: string, enabled = true) => ({ queryKey: key, queryFn: () => api<T>("GET", path), enabled });

export const useMe = () => useQuery(get<Me>(["me"], "/me"));
export const useProjects = () => useQuery(get<ProjectSummary[]>(["projects"], "/projects"));
export const useProject = (key?: string) => useQuery(get<ProjectDetail>(["project", key], `/projects/${key}`, !!key));
export const useIssues = (key?: string) => useQuery(get<IssueCard[]>(["issues", key], `/projects/${key}/issues`, !!key));
export const useIssue = (key?: string | null) => useQuery({ ...get<IssueDetail>(["issue", key], `/issues/${key}`, !!key), retry: false });
export const useGithub = (key: string, enabled: boolean) => useQuery(get<GithubRepo[]>(["project", key, "github"], `/projects/${key}/github`, enabled));
export const useNotices = () => useQuery(get<Notice[]>(["notifications"], "/notifications"));
export const usePeople = () => useQuery(get<(Person & { email: string })[]>(["people"], "/people"));

/** Mutação padrão: mostra erro, confirma sucesso e atualiza tudo que pode ter mudado. */
export function useAction<V = void, R = unknown>(fn: (v: V) => Promise<R>, options: { success?: string | ((r: R) => string); onSuccess?: (r: R, v: V) => void } = {}) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (result, variables) => {
      if (options.success) toast.success(typeof options.success === "string" ? options.success : options.success(result));
      options.onSuccess?.(result, variables);
    },
    onError: (e) => toast.error(e.message),
    onSettled: () => client.invalidateQueries(),
  });
}

type IssueMove = { issue: IssueCard; patch: Partial<Pick<IssueCard, "statusId" | "sprintId" | "startDate" | "dueDate">>; order?: string[]; aboveId?: string | null; belowId?: string | null };

/** Movimento otimista: a tela muda na hora e volta ao estado anterior se o servidor recusar. */
export function useMoveIssue(projectKey: string) {
  const client = useQueryClient();
  const key = ["issues", projectKey];
  return useMutation({
    mutationFn: ({ issue, patch, aboveId, belowId, order }: IssueMove) =>
      order ? api("POST", `/issues/${issue.id}/move`, { ...patch, aboveId, belowId }) : api("PATCH", `/issues/${issue.id}`, patch),
    onMutate: async ({ issue, patch, order }) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<IssueCard[]>(key);
      client.setQueryData<IssueCard[]>(key, (old) => {
        if (!old) return old;
        const next = old.map((i) => (i.id === issue.id ? { ...i, ...patch } : i));
        if (!order) return next;
        // Reordena só as posições ocupadas pela lista afetada.
        const byId = new Map(next.map((i) => [i.id, i]));
        const inList = new Set(order);
        const queue = order.map((id) => byId.get(id)!);
        return next.map((i) => (inList.has(i.id) ? queue.shift()! : i));
      });
      return { previous };
    },
    onError: (e, _v, context) => {
      client.setQueryData(key, context?.previous);
      toast.error(e.message);
    },
    onSettled: () => client.invalidateQueries(),
  });
}
