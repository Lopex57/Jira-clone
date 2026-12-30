"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button, Field, Modal } from "@/components/ui/kit";
import { useAction, useIssues, useProject, useProjects } from "@/hooks/queries";
import { useIssueParam } from "@/hooks/use-issue-param";
import { api } from "@/lib/api";
import { PRIORITIES, PRIORITY_LABEL, TYPE_LABEL } from "@/lib/labels";
import { can } from "@/lib/permissions";
import { useUi } from "@/store/ui";
import { CheckList, LabelInput } from "./fields";
import { RichEditor } from "./rich-editor";

const schema = z.object({
  title: z.string().trim().min(1, "Escreva um título para a tarefa.").max(255),
  type: z.enum(["EPIC", "STORY", "TASK", "BUG"]), description: z.string(), statusId: z.string(), priority: z.enum(PRIORITIES), assigneeId: z.string(), epicId: z.string(), sprintId: z.string(),
  storyPoints: z.string().regex(/^\d{0,3}([.,]\d)?$/, "Use um número de 0 a 999."), startDate: z.string(), dueDate: z.string(), versionId: z.string(), labels: z.array(z.string()), componentIds: z.array(z.string()),
}).refine((v) => !v.startDate || !v.dueDate || v.startDate <= v.dueDate, { path: ["dueDate"], message: "O vencimento precisa ser depois do início." });
type Values = z.infer<typeof schema>;

export function CreateIssue() {
  const { createIssue: defaults, set } = useUi();
  const { key } = useParams<{ key?: string }>();
  const { open: openIssue } = useIssueParam();
  const { data: projects } = useProjects();
  const usable = projects?.filter((p) => !p.archived && can(p.role, "issue.create"));
  const [chosen, setChosen] = useState(defaults?.projectKey ?? key?.toUpperCase());
  const projectKey = usable?.some((p) => p.key === chosen) ? chosen : usable?.[0]?.key;
  const { data: project } = useProject(projectKey);
  const { data: issues } = useIssues(projectKey);
  const { register, control, handleSubmit, watch, reset, getValues, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: "", type: defaults?.type ?? "TASK", description: "", statusId: defaults?.statusId ?? "", priority: "MEDIUM", assigneeId: "", epicId: defaults?.epicId ?? "", sprintId: defaults?.sprintId ?? "", storyPoints: "", startDate: "", dueDate: defaults?.dueDate ?? "", versionId: "", labels: [], componentIds: [] },
  });
  const [another, setAnother] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const close = () => set({ createIssue: null });
  const type = watch("type");
  const create = useAction(
    (v: Values) => {
      const { statusId, storyPoints, ...rest } = v;
      const nullable = Object.fromEntries(Object.entries(rest).map(([k, x]) => [k, x === "" && k !== "description" ? null : x]));
      return api<{ key: string }>("POST", `/projects/${projectKey}/issues`, { ...nullable, ...(type === "EPIC" && { epicId: null, sprintId: null }), ...(statusId && { statusId }), storyPoints: storyPoints ? Number(storyPoints.replace(",", ".")) : null });
    },
    {
      onSuccess: ({ key: created }) => {
        toast.success(`${created} criada`, { action: { label: "Abrir", onClick: () => openIssue(created) } });
        if (!another) return close();
        reset({ ...getValues(), title: "", description: "" });
        setEditorKey((k) => k + 1);
      },
    },
  );
  if (usable && !usable.length) return <Modal open title="Criar tarefa" onClose={close} size="sm"><p>Você ainda não pode criar tarefas em nenhum projeto. Crie um projeto ou peça acesso a um administrador.</p></Modal>;
  const select = (name: keyof Values, label: string, options: [string, string][], empty?: string) => (
    <Field label={label}>{(p) => <select {...p} {...register(name)} className="field">{empty !== undefined && <option value="">{empty}</option>}{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}</Field>
  );
  return (
    <Modal open title="Criar tarefa" onClose={close} size="lg" footer={<>
      <label className="mr-auto flex items-center gap-2"><input type="checkbox" className="accent-plum" checked={another} onChange={(e) => setAnother(e.target.checked)} />Criar outra em seguida</label>
      <Button onClick={close}>Cancelar</Button><Button type="submit" form="criar-tarefa" variant="primary" loading={create.isPending} disabled={!project}>Criar tarefa</Button></>}>
      <form id="criar-tarefa" noValidate onSubmit={handleSubmit((v) => create.mutate(v))} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Projeto">{(p) => <select {...p} className="field" value={projectKey ?? ""} onChange={(e) => { setChosen(e.target.value); reset({ ...getValues(), statusId: "", assigneeId: "", epicId: "", sprintId: "", versionId: "", componentIds: [] }); }}>{usable?.map((x) => <option key={x.key} value={x.key}>{x.name} ({x.key})</option>)}</select>}</Field>
          {select("type", "Tipo", (["TASK", "STORY", "BUG", "EPIC"] as const).map((t) => [t, TYPE_LABEL[t]]))}
        </div>
        <Field label="Título" error={errors.title?.message}>{(p) => <input {...p} {...register("title")} autoFocus className="field" />}</Field>
        <div><p className="mb-1 text-[13px] font-medium">Descrição</p><Controller key={editorKey} control={control} name="description" render={({ field }) => <RichEditor label="Descrição" value={field.value} onChange={field.onChange} />} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          {select("statusId", "Status", project?.statuses.slice(1).map((s) => [s.id, s.name]) ?? [], project?.statuses[0]?.name ?? "")}
          {select("priority", "Prioridade", PRIORITIES.map((x) => [x, PRIORITY_LABEL[x]]))}
          {select("assigneeId", "Responsável", project?.people.map((x) => [x.id, x.name]) ?? [], "Sem responsável")}
          {type !== "EPIC" && select("epicId", "Epic", issues?.filter((i) => i.type === "EPIC").map((i) => [i.id, `${i.key} ${i.title}`]) ?? [], "Nenhuma")}
          {type !== "EPIC" && project?.type === "SCRUM" && select("sprintId", "Sprint", project.sprints.filter((s) => s.state !== "COMPLETED").map((s) => [s.id, s.name]), "Backlog")}
          <Field label="Story points" error={errors.storyPoints?.message}>{(p) => <input {...p} {...register("storyPoints")} inputMode="decimal" className="field" />}</Field>
          <Field label="Início">{(p) => <input {...p} {...register("startDate")} type="date" className="field" />}</Field>
          <Field label="Vencimento" error={errors.dueDate?.message}>{(p) => <input {...p} {...register("dueDate")} type="date" className="field" />}</Field>
          {select("versionId", "Versão", project?.versions.map((v) => [v.id, v.name]) ?? [], "Nenhuma")}
          <Field label="Labels">{(p) => <Controller control={control} name="labels" render={({ field }) => <LabelInput id={p.id} value={field.value} onChange={field.onChange} suggestions={project?.labels ?? []} />} />}</Field>
        </div>
        {!!project?.components.length && <fieldset><legend className="mb-1 text-[13px] font-medium">Componentes</legend><Controller control={control} name="componentIds" render={({ field }) => <CheckList options={project.components} value={field.value} onChange={field.onChange} empty="" />} /></fieldset>}
      </form>
    </Modal>
  );
}
