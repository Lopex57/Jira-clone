"use client";
import { ProjectPage } from "@/components/layout/page";
import { Catalog } from "@/components/project/catalog";
export default function Page() {
  return <ProjectPage title="Componentes">{(p) => <Catalog project={p} kind="components" />}</ProjectPage>;
}
