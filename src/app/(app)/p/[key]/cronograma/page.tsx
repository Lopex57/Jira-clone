"use client";
import { ProjectPage } from "@/components/layout/page";
import { ProjectSwitch } from "@/components/layout/project-switch";
import { Timeline } from "@/components/planning/timeline";
export default function Page() {
  return <ProjectPage title="Cronograma" actions={(p) => <ProjectSwitch current={p.key} />}>{(p) => <Timeline project={p} />}</ProjectPage>;
}
