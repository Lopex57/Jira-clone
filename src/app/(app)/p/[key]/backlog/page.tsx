"use client";
import { ProjectPage } from "@/components/layout/page";
import { Backlog } from "@/components/planning/backlog";
export default function Page() {
  return <ProjectPage title="Backlog">{(p) => <Backlog project={p} />}</ProjectPage>;
}
