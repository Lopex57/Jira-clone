import { Bookmark, Bug, Compass, Cpu, CornerDownRight, FlaskConical, Globe, Layers, Leaf, Megaphone, Milestone, Rocket, ScrollText, ShoppingBag, SquareCheck, type LucideIcon } from "lucide-react";
import clsx from "clsx";
import { CATEGORY_LABEL, PRIORITIES, PRIORITY_LABEL, TYPE_LABEL, type CategoryName, type IssueTypeName, type PriorityName } from "@/lib/labels";

const TYPE_ICON: Record<IssueTypeName, [LucideIcon, string]> = { EPIC: [Milestone, "var(--ion)"], STORY: [ScrollText, "var(--ion)"], TASK: [SquareCheck, "var(--soft)"], BUG: [Bug, "var(--alert)"], SUBTASK: [CornerDownRight, "var(--soft)"] };
export function TypeIcon({ type, size = 16 }: { type: IssueTypeName; size?: number }) {
  const [Icon, color] = TYPE_ICON[type];
  return <span role="img" aria-label={TYPE_LABEL[type]} title={TYPE_LABEL[type]} className="inline-flex shrink-0"><Icon size={size} color={color} strokeWidth={2.2} aria-hidden /></span>;
}

export const PRIORITY_COLOR: Record<PriorityName, string> = { HIGHEST: "var(--alert)", HIGH: "var(--alert)", MEDIUM: "var(--ion)", LOW: "var(--ion)", LOWEST: "var(--edge)" };
/** Cinco degraus: a quantidade preenchida indica a prioridade, sem depender só da cor. */
export function PriorityIcon({ priority }: { priority: PriorityName }) {
  const level = 5 - PRIORITIES.indexOf(priority);
  return (
    <svg width="15" height="14" viewBox="0 0 15 14" role="img" aria-label={`Prioridade ${PRIORITY_LABEL[priority]}`} className="shrink-0">
      <title>{PRIORITY_LABEL[priority]}</title>
      {[1, 2, 3, 4, 5].map((n) => <rect key={n} x={(n - 1) * 3} y={12 - n * 2.2} width="2.2" height={2 + n * 2.2} rx="1.1" fill={n <= level ? PRIORITY_COLOR[priority] : "var(--line)"} />)}
    </svg>
  );
}

/** Forma da situação. REVIEW é a última de duas ou mais colunas em andamento: falta só a confirmação. */
export type Shape = CategoryName | "REVIEW";
type StatusLike = { id: string; category: CategoryName };
export function shapesOf(statuses: StatusLike[]) {
  const doing = statuses.filter((s) => s.category === "DOING");
  return new Map<string, Shape>(statuses.map((s) => [s.id, doing.length > 1 && s === doing.at(-1) ? "REVIEW" : s.category]));
}

/** Pontos: a fazer. Parte cheia: em andamento. Linha inteira com nó aberto: em revisão. Nó cheio: concluído. */
export function StatusLine({ shape, step = 0.5, className }: { shape: Shape; step?: number; className?: string }) {
  const whole = shape === "DONE" || shape === "REVIEW";
  return (
    <span aria-hidden className={clsx("flex h-2.5 items-center", className)}>
      {shape !== "TODO" && <span className="h-[3px] rounded-full bg-ion" style={{ width: whole ? undefined : `${step * 100}%`, flex: whole ? 1 : "none" }} />}
      {whole && <span className={clsx("-ml-0.5 size-2.5 rounded-full border-[2.5px] border-ion", shape === "DONE" && "bg-ion")} />}
      {!whole && <span className={clsx("dots h-1 flex-1", shape === "DOING" && "ml-1.5")} />}
    </span>
  );
}

export const StatusChip = ({ name, category, shape }: { name: string; category: CategoryName; shape?: Shape }) => (
  <span className="inline-flex max-w-full items-center gap-2 align-middle"><StatusLine shape={shape ?? category} className="w-9 shrink-0" /><span className="truncate">{name}</span></span>
);

export const PROJECT_ICONS: Record<string, LucideIcon> = { layers: Layers, rocket: Rocket, cpu: Cpu, globe: Globe, bag: ShoppingBag, flask: FlaskConical, leaf: Leaf, megaphone: Megaphone, compass: Compass, bookmark: Bookmark };
export function ProjectIcon({ icon, color, size = 24 }: { icon: string; color: string; size?: number }) {
  const Icon = PROJECT_ICONS[icon] ?? Layers;
  return <span aria-hidden className="inline-grid shrink-0 place-items-center text-white" style={{ background: color, width: size, height: size, borderRadius: size * 0.3 }}><Icon size={size * 0.6} /></span>;
}

const ORDER: Shape[] = ["DONE", "REVIEW", "DOING", "TODO"];
const CAPSULE: Record<Shape, string> = { DONE: "bg-ion", REVIEW: "border-[2.5px] border-ion", DOING: "bg-tint", TODO: "" };
/** Uma cápsula por tarefa. Com muitas tarefas, uma cápsula por situação, no tamanho da parte que ela ocupa. */
export function Weave({ threads, height = 10 }: { threads: Shape[]; height?: number }) {
  const count = (...c: Shape[]) => threads.filter((t) => c.includes(t)).length;
  const text = `${count("DONE")} concluídas, ${count("DOING", "REVIEW")} em andamento, ${count("TODO")} a fazer`;
  if (!threads.length) return <div style={{ height }} className="dots w-full" title="Sem tarefas" />;
  const items = threads.length > 24 ? ORDER.filter((c) => count(c)).map((c) => [c, count(c)] as const) : ORDER.flatMap((c) => threads.filter((t) => t === c).map(() => [c, 1] as const));
  return (
    <div role="img" aria-label={text} title={text} className="flex w-full gap-1" style={{ height }}>
      {items.map(([c, size], i) => (
        <span key={i} className={clsx("min-w-1 overflow-hidden rounded-full", CAPSULE[c], c === "TODO" && "dots rounded-none")} style={{ flex: `${size} 1 0` }}>
          {c === "DOING" && <span className="block h-full w-1/2 rounded-full bg-ion" />}
        </span>
      ))}
    </div>
  );
}
export const categoryText = (c: CategoryName) => CATEGORY_LABEL[c];
