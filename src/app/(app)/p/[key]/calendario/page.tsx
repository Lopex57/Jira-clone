"use client";
import { ProjectPage } from "@/components/layout/page";
import { ProjectSwitch } from "@/components/layout/project-switch";
import { Calendar } from "@/components/planning/calendar";
export default function Page() {
  return <ProjectPage title="Calendário" actions={(p) => <ProjectSwitch current={p.key} />}>{(p) => <Calendar project={p} />}</ProjectPage>;
}
