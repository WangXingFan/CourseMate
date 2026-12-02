"use client";

import { useTeachingGraph, useTeachingMutations } from "../hooks/use-teaching-workflows";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Plus, Save } from "lucide-react";
import { useTeachingGraphFiles } from "../hooks/use-teaching-graph-files";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuthSession } from "@/shared/auth/auth-session-context";
import type { CourseGraph, GraphNode } from "@/shared/api/teaching";
import { createSecureUUID } from "@/shared/lib/secure-id";

import { TeachingReadouts, TeachingStatus } from "./teaching-shared";

export function CourseGraphPage() {
  const { user, accessToken } = useAuthSession();
  const t = useTranslations("teaching");
  const model = useTeachingGraph(accessToken);
  const [kind, setKind] = useState("knowledge");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const [editing, setEditing] = useState<GraphNode>();
  const [relation, setRelation] = useState("related");
  const [target, setTarget] = useState("");
  const action = useTeachingMutations(accessToken);
  const files = useTeachingGraphFiles();
  const graph = model.data?.graph;
  const teacher = user && ["teacher", "admin", "superadmin"].includes(user.role);
  const node = graph?.nodes.find((item) => item.id === selected) ?? graph?.nodes.find((item) => item.kind === kind);
  const linked = graph?.edges.filter((edge) => edge.from === node?.id || edge.to === node?.id) ?? [];
  async function saveGraph(next: CourseGraph) {
    await action.saveGraph(next, () => { setEditing(undefined); model.refresh(); });
  }
  return <main className="h-full min-h-0 overflow-y-auto bg-background">
    <div className="mx-auto max-w-6xl space-y-6 px-5 py-8 md:px-8">
      <Link href="/learn/knowledge" className="inline-flex items-center gap-2 text-sm"><ArrowLeft className="size-4" />{t("back")}</Link>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-8"><h1 className="font-display text-3xl font-normal md:text-4xl">{t("graph")}</h1>{teacher && <Button variant="outline" onClick={() => setEditing({ id: createSecureUUID(), kind, title: "", description: "", chapter: "", lessonId: "", resources: [] })}><Plus className="size-4" />{t("newNode")}</Button>}</header>

      <TeachingStatus loading={model.loading} error={model.error || action.error || files.error} />
      {graph && <>
        {teacher && <div className="flex flex-wrap items-end gap-4"><Button variant="outline" onClick={() => files.download(graph)}>{t("graphExport")}</Button><label className="grid gap-2 text-sm">{t("graphImport")}<Input type="file" accept=".json,application/json" disabled={files.busy || action.busy} onChange={(e) => { const file = e.target.files?.[0]; if (file) void files.preview(file); e.target.value = ""; }} /></label></div>}
        {teacher && files.pending && <section className="space-y-4 border-y border-border py-5"><p className="text-sm">{t("graphReplaceNote")}</p><TeachingReadouts values={["knowledge", "problem", "ability", "ethics"].map((value) => ({ label: t(value), value: files.pending?.nodes.filter((n) => n.kind === value).length ?? 0 }))} /><div className="flex gap-3"><Button disabled={action.busy} onClick={() => { if (files.pending) void action.saveGraph({ ...files.pending, version: graph.version }, () => { files.clear(); model.refresh(); }); }}>{t("graphReplace")}</Button><Button variant="outline" onClick={files.clear}>{t("cancel")}</Button></div></section>}

        <TeachingReadouts values={["knowledge", "problem", "ability", "ethics"].map((value) => ({ label: t(value), value: graph.nodes.filter((n) => n.kind === value).length }))} />
        <div className="flex flex-wrap gap-3">{["knowledge", "problem", "ability", "ethics"].map((value) => <Button key={value} variant={kind === value ? "default" : "outline"} onClick={() => { setKind(value); setSelected(""); }}>{t(value)}</Button>)}<Input className="max-w-sm" aria-label={t("nodeSearch")} placeholder={t("nodeSearch")} value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="grid gap-8 lg:grid-cols-[19rem_1fr]">
          <nav aria-label={t("graph")} className="max-h-[65vh] overflow-y-auto border-t border-border">{graph.nodes.filter((item) => item.kind === kind && (item.title + item.description).includes(search)).map((item) => <button type="button" key={item.id} onClick={() => setSelected(item.id)} aria-current={item.id === node?.id ? "true" : undefined} className={`flex w-full items-center justify-between gap-3 border-b border-border p-4 text-left text-sm ${item.id === node?.id ? "bg-accent shadow-[inset_2px_0_0_var(--primary)]" : ""}`}>{item.title}<ArrowRight className="size-4 shrink-0" /></button>)}</nav>
          {node && <section key={node.id} className="space-y-6">
            <div className="flex items-start justify-between gap-4"><h2 className="font-display text-2xl">{node.title}</h2>{teacher && <Button variant="ghost" onClick={() => setEditing(structuredClone(node))}>{t("edit")}</Button>}</div>
            {node.description && <p className="whitespace-pre-wrap text-base leading-8">{node.description}</p>}
            <div className="flex min-h-32 flex-wrap items-center gap-3 border-y border-border py-6">
              {linked.filter((e) => e.to === node.id && e.kind === "prerequisite").map((edge) => <button type="button" key={edge.from} className="flex items-center gap-2 rounded-md border border-border p-3 text-sm hover:bg-accent" onClick={() => setSelected(edge.from)}>{graph.nodes.find((n) => n.id === edge.from)?.title}<ArrowRight className="size-4" /></button>)}
              <span className="border-l-2 border-primary bg-accent p-4 font-display text-xl">{node.title}</span>
              {linked.filter((e) => !(e.to === node.id && e.kind === "prerequisite")).map((edge) => { const other = edge.from === node.id ? edge.to : edge.from; return <button type="button" key={edge.from + edge.to} className="flex items-center gap-2 rounded-md border border-border p-3 text-sm hover:bg-accent" onClick={() => setSelected(other)}><ArrowRight className="size-4" />{graph.nodes.find((n) => n.id === other)?.title}<span className="text-muted-foreground">{t(edge.kind)}</span></button>; })}
            </div>
            <div className="divide-y divide-border">{node.resources.map((item, index) => <a key={item.url + index} href={item.url} className="block py-4 hover:text-primary"><span className="text-base">{item.title}</span><p className="mt-2 text-sm text-muted-foreground">{t("source")}　{item.source}</p></a>)}</div>
            {teacher && <details><summary className="cursor-pointer py-3 text-sm">{t("relation")}</summary><div className="flex flex-wrap gap-3">
              <select aria-label={t("relation")} className="h-9 max-w-full rounded-md border border-input bg-background px-3" value={relation} onChange={(e) => setRelation(e.target.value)}><option value="related">{t("related")}</option><option value="prerequisite">{t("prerequisite")}</option></select>
              <select aria-label={t("to")} className="h-9 max-w-full rounded-md border border-input bg-background px-3" value={target} onChange={(e) => setTarget(e.target.value)}><option value="">{t("to")}</option>{graph.nodes.filter((n) => n.id !== node.id).map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}</select>
              <Button disabled={action.busy || !target} onClick={() => void saveGraph({ ...graph, edges: [...graph.edges, { from: node.id, to: target, kind: relation }] })}>{t("add")}</Button>
            </div>{linked.map((edge) => <div key={edge.from + edge.to + edge.kind} className="flex items-center justify-between gap-3 py-2 text-sm"><span>{graph.nodes.find((n) => n.id === edge.from)?.title} → {graph.nodes.find((n) => n.id === edge.to)?.title}</span><Button variant="ghost" disabled={action.busy} onClick={() => void saveGraph({ ...graph, edges: graph.edges.filter((e) => e !== edge) })}>{t("remove")}</Button></div>)}</details>}
          </section>}
        </div>
      </>}
      <Dialog open={!!editing} onOpenChange={(open) => { if (!open) setEditing(undefined); }}><DialogContent className="max-h-[85vh] overflow-y-auto" aria-describedby={undefined}><DialogHeader><DialogTitle>{t("edit")}</DialogTitle></DialogHeader>{editing && graph && <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const nodes = graph.nodes.filter((n) => n.id !== editing.id); void saveGraph({ ...graph, nodes: [...nodes, editing] }); }}>
        <label className="grid gap-2 text-sm">{t("kind")}<select className="h-9 rounded-md border border-input bg-background px-3" value={editing.kind} onChange={(e) => setEditing({ ...editing, kind: e.target.value })}>{["knowledge", "problem", "ability", "ethics"].map((value) => <option key={value} value={value}>{t(value)}</option>)}</select></label>
        {(["title", "lessonId", "chapter"] as const).map((field) => <label key={field} className="grid gap-2 text-sm">{t(field === "lessonId" ? "lesson" : field)}<Input required={field === "title"} value={editing[field]} onChange={(e) => setEditing({ ...editing, [field]: e.target.value })} /></label>)}
        <label htmlFor="graph-description" className="grid gap-2 text-sm">{t("description")}<Textarea id="graph-description" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></label>
        {editing.resources.map((resource, i) => <fieldset key={i} className="space-y-3 border-t border-border pt-4"><legend className="text-sm">{t("resource")} {i + 1}</legend>{(["title", "url", "source"] as const).map((field) => <label key={field} className="grid gap-2 text-sm">{t(field)}<Input required value={resource[field]} onChange={(e) => setEditing({ ...editing, resources: editing.resources.map((r, j) => j === i ? { ...r, [field]: e.target.value } : r) })} /></label>)}<Button type="button" variant="ghost" onClick={() => setEditing({ ...editing, resources: editing.resources.filter((_, j) => i !== j) })}>{t("remove")}</Button></fieldset>)}
        <Button type="button" variant="outline" onClick={() => setEditing({ ...editing, resources: [...editing.resources, { title: "", url: "", source: "" }] })}>{t("add")} {t("resource")}</Button>
        {graph.nodes.some((n) => n.id === editing.id) && <details><summary className="cursor-pointer text-sm">{t("deleteNode")}</summary><Button type="button" variant="destructive" disabled={action.busy} onClick={() => void saveGraph({ ...graph, nodes: graph.nodes.filter((n) => n.id !== editing.id), edges: graph.edges.filter((edge) => edge.from !== editing.id && edge.to !== editing.id) })}>{t("deleteNode")}</Button></details>}
        <TeachingStatus error={action.error} /><Button type="submit" disabled={action.busy}><Save className="size-4" />{t("publish")}</Button>
      </form>}</DialogContent></Dialog>
    </div>
  </main>;
}
