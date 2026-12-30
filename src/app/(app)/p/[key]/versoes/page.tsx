"use client";
import { ProjectPage } from "@/components/layout/page";
import { Catalog } from "@/components/project/catalog";
export default function Page() {
  return <ProjectPage title="Versões">{(p) => <Catalog project={p} kind="versions" />}</ProjectPage>;
}
