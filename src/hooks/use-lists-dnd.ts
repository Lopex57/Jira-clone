"use client";
import { closestCorners, KeyboardSensor, MouseSensor, pointerWithin, TouchSensor, useSensor, useSensors, type CollisionDetection, type DragEndEvent, type DragOverEvent, type DragStartEvent } from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useState } from "react";

export type Lists = Record<string, string[]>;

const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  // Entre a lista e um cartão dentro dela, vale o cartão.
  const cards = hits.filter((h) => !String(h.id).startsWith("list:"));
  return cards.length ? cards : hits.length ? hits : closestCorners(args);
};

/** Arrastar entre listas. Usado pelo quadro (colunas) e pelo backlog (sprints). */
export function useListsDnd(lists: Lists, onDrop: (id: string, from: string, to: string, order: string[]) => void) {
  const [draft, setDraft] = useState<Lists | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const current = draft ?? lists;
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] } }),
  );
  const listOf = (id: string, all: Lists) => (id.startsWith("list:") ? id.slice(5) : Object.keys(all).find((k) => all[k].includes(id)));
  const stop = () => (setDraft(null), setActiveId(null));
  return {
    lists: current,
    activeId,
    context: {
      sensors,
      collisionDetection: collision,
      onDragStart: ({ active }: DragStartEvent) => (setActiveId(String(active.id)), setDraft(lists)),
      onDragOver: ({ active, over }: DragOverEvent) => {
        if (!over || !draft) return;
        const id = String(active.id);
        const from = listOf(id, draft);
        const to = listOf(String(over.id), draft);
        if (!from || !to || from === to) return;
        const target = draft[to];
        const overIndex = target.indexOf(String(over.id));
        const below = active.rect.current.translated && active.rect.current.translated.top > over.rect.top + over.rect.height / 2;
        const index = overIndex < 0 ? target.length : overIndex + (below ? 1 : 0);
        setDraft({ ...draft, [from]: draft[from].filter((x) => x !== id), [to]: [...target.slice(0, index), id, ...target.slice(index)] });
      },
      onDragEnd: ({ active, over }: DragEndEvent) => {
        const id = String(active.id);
        const from = listOf(id, lists);
        const to = over && draft && listOf(id, draft);
        if (!from || !to || !draft || !over) return stop();
        const list = draft[to];
        const target = list.indexOf(String(over.id));
        const order = target >= 0 ? arrayMove(list, list.indexOf(id), target) : list;
        setDraft({ ...draft, [to]: order });
        if (from !== to || order.join() !== lists[to].join()) onDrop(id, from, to, order);
        // Espera a atualização otimista entrar antes de soltar o rascunho.
        setTimeout(stop, 0);
      },
      onDragCancel: stop,
    },
  };
}
export const neighbours = (order: string[], id: string) => ({ aboveId: order[order.indexOf(id) - 1] ?? null, belowId: order[order.indexOf(id) + 1] ?? null });

export const announcements = {
  onDragStart: () => "Tarefa selecionada. Use as setas para mover e espaço para soltar.",
  onDragOver: () => "Tarefa em nova posição.",
  onDragEnd: () => "Tarefa solta.",
  onDragCancel: () => "Movimento cancelado.",
};
