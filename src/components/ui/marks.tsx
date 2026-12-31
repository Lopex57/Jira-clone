import { Bookmark, Bug, Compass, Cpu, CornerDownRight, FlaskConical, Globe, Layers, Leaf, Megaphone, Milestone, Rocket, ScrollText, ShoppingBag, SquareCheck, type LucideIcon } from "lucide-react";
import { CATEGORY_COLOR, CATEGORY_LABEL, PRIORITIES, PRIORITY_LABEL, TYPE_LABEL, type CategoryName, type IssueTypeName, type PriorityName } from "@/lib/labels";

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

const CHIP = { TODO: "bg-ground text-ink", DOING: "bg-tint text-ink", DONE: "bg-ion text-on-ion" };
export const StatusChip = ({ name, category }: { name: string; category: CategoryName }) => <span className={`inline-block max-w-40 truncate rounded-full px-2.5 py-0.5 text-[13px] font-semibold align-middle ${CHIP[category]}`}>{name}</span>;

export const PROJECT_ICONS: Record<string, LucideIcon> = { layers: Layers, rocket: Rocket, cpu: Cpu, globe: Globe, bag: ShoppingBag, flask: FlaskConical, leaf: Leaf, megaphone: Megaphone, compass: Compass, bookmark: Bookmark };
export function ProjectIcon({ icon, color, size = 24 }: { icon: string; color: string; size?: number }) {
  const Icon = PROJECT_ICONS[icon] ?? Layers;
  return <span aria-hidden className="inline-grid shrink-0 place-items-center text-white" style={{ background: color, width: size, height: size, borderRadius: size * 0.3 }}><Icon size={size * 0.6} /></span>;
}

/** Trama do sprint: um fio por tarefa, na cor da situação dela. */
export function Weave({ threads, height = 14 }: { threads: CategoryName[]; height?: number }) {
  const order = { DONE: 0, DOING: 1, TODO: 2 };
  const count = (c: CategoryName) => threads.filter((t) => t === c).length;
  const text = `${count("DONE")} concluídas, ${count("DOING")} em andamento, ${count("TODO")} a fazer`;
  if (!threads.length) return <div style={{ height }} className="w-full rounded-sm border border-dashed" title="Sem tarefas" />;
  return (
    <div role="img" aria-label={text} title={text} className="flex w-full gap-[2px]" style={{ height }}>
      {[...threads].sort((a, b) => order[a] - order[b]).map((c, i) => (
        <span key={i} className="min-w-[2px] flex-1 rounded-[1px]" style={{ background: CATEGORY_COLOR[c], marginBlock: i % 2 ? 2 : 0 }} />
      ))}
    </div>
  );
}
export const categoryText = (c: CategoryName) => CATEGORY_LABEL[c];
