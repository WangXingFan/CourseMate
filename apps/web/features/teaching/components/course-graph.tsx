"use client";

import { ArrowLeft, CircleAlert, Grid2X2, List, Map as MapIcon, MapPin, Network, Plus, Save, Search, Settings2, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useLearningCourse, useLearningMastery, useLearningReading } from "@/features/learning";
import { cn } from "@/lib/utils";
import type { CourseGraph, GraphNode } from "@/shared/api/teaching";
import { useAuthSession } from "@/shared/auth/auth-session-context";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { createSecureUUID } from "@/shared/lib/secure-id";
import { useTeachingGraphFiles } from "../hooks/use-teaching-graph-files";
import { useTeachingGraph, useTeachingMutations } from "../hooks/use-teaching-workflows";
import { chapterProgress, fullCourseGraph, graphKinds, groupChapters, nodeStatus, pointGraph } from "../model/course-map";
import { CourseFullMap } from "./course-full-map";
import { CourseGraphDetails, CourseGraphList, nodeIcons } from "./course-graph-nodes";
import { CourseMap } from "./course-map";
import { CourseNetworkMap } from "./course-network-map";
import { CourseOverview } from "./course-overview";
import { TeachingReadouts, TeachingStatus } from "./teaching-shared";

export function CourseGraphPage() {
  const { user, accessToken } = useAuthSession();
  const t = useTranslations("teaching");
  const m = useTranslations("learning.mastery");
  const model = useTeachingGraph(accessToken);
  const mastery = useLearningMastery();
  const catalog = useLearningCourse();
  const g = useTranslations("learning.goals");
  const reading = useLearningReading();
  const action = useTeachingMutations(accessToken);
  const files = useTeachingGraphFiles();
  const graph = model.data?.graph;
  const teacher = user && ["teacher", "admin", "superadmin"].includes(user.role);
  const mobile = useIsMobile();
  const [mode, setMode] = useState<"network" | "map" | "list" | "full">("network");
  const fullMap = mode === "full";
  const networkMap = mode === "network";
  const completeMap = fullMap || networkMap;
  const showMap = mode === "map";
  const [layers, setLayers] = useState<string[]>([]);
  const [chapter, setChapter] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  const [weakOnly, setWeakOnly] = useState(false);
  const [editing, setEditing] = useState<GraphNode>();
  const [relation, setRelation] = useState("related");
  const [target, setTarget] = useState("");
  const [managing, setManaging] = useState(false);

  const [openSections, setOpenSections] = useState<string[]>([]);
  const course = useMemo(() => graph && (completeMap ? fullCourseGraph : pointGraph)(graph, catalog.data?.lessons ?? [], m("review"), m("practice")), [graph, catalog.data, m, completeMap]);
  const chapters = useMemo(() => groupChapters(course?.nodes ?? []), [course]);
  const networkChapters = useMemo(() => chapters.filter((group) => !chapter || (group.title || t("otherChapter")) === chapter), [chapters, chapter, t]);
  const sections = catalog.data?.lessons.filter((item) => item.points.length).map((item) => item.id) ?? [];
  const allOpen = !!sections.length && sections.every((id) => openSections.includes(id));
  const concepts = useMemo(() => new Map(mastery.data?.concepts.map((item) => [item.id, item])), [mastery.data]);
  const last = reading.data.last && graph?.nodes.find((n) => n.kind === "knowledge" && n.lessonId === reading.data.last);
  // Locate the last lesson without opening a details sheet over the map on arrival.
  const focused = selected ?? (!completeMap && last ? last.id : "");
  const overview = !expanded && !openSections.length && !focused && !chapter && !search.trim() && !weakOnly && !layers.length;
  const { weak } = chapterProgress(graph?.nodes ?? [], concepts);
  const visible = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return chapters.filter((group) => !chapter || (group.title || t("otherChapter")) === chapter)
      .map((group) => ({
        title: group.title,
        nodes: group.nodes.filter((item) => (!layers.length || layers.includes(item.kind)) &&
          (networkMap || !item.id.startsWith("point:") || openSections.includes(item.lessonId) || !!query || weakOnly) &&
          (!weakOnly || (item.kind === "knowledge" && nodeStatus(concepts, item) === "weak")) &&
          `${item.id} ${item.title} ${item.description}`.toLocaleLowerCase().includes(query)),
      })).filter((group) => group.nodes.length);
  }, [chapters, chapter, layers, search, weakOnly, concepts, t, openSections, networkMap]);
  const node = course?.nodes.find((item) => item.id === selected);
  const editable = teacher && node && !node.id.startsWith("point:");
  const linked = graph?.edges.filter((edge) => edge.from === node?.id || edge.to === node?.id) ?? [];

  function resetFilters() {
    setLayers([]);
    setWeakOnly(false);
    setChapter("");
    setSearch("");
  }
  function openChapter(title: string) {
    setChapter(title);
    setExpanded(true);
    selectNode("");
  }
  function showOverview() {
    resetFilters();
    setOpenSections([]);
    setExpanded(false);
    selectNode("");
  }
  function selectNode(id: string) {
    if (fullMap && id && !id.startsWith("point:") && !sections.includes(id)) {
      setMode("map");
      resetFilters();
    }
    if (networkMap && id && course?.nodes.find((item) => item.id === id)?.kind !== "knowledge") {
      setMode("map");
      resetFilters();
    }
    if (!fullMap && id && !visible.some((group) => group.nodes.some((item) => item.id === id))) resetFilters();
    if (id) {
      setExpanded(true);
      const item = course?.nodes.find((entry) => entry.id === id);
      if (item?.kind === "knowledge" && sections.includes(item.lessonId) && !openSections.includes(item.lessonId)) {
        setOpenSections([...openSections, item.lessonId]);
      }
    }
    setSelected(id);
    setTarget("");
  }
  function toggleLayer(kind: string) {
    setWeakOnly(false);
    const next = layers.includes(kind) ? layers.filter((layer) => layer !== kind) : [...layers, kind];
    setLayers(next.length === graphKinds.length ? [] : next);
    selectNode("");
  }
  async function saveGraph(next: CourseGraph) {
    await action.saveGraph(next, () => {
      if (editing) {
        const saved = next.nodes.find((item) => item.id === editing.id);
        if (saved && (search || saved.kind !== node?.kind || saved.chapter !== node?.chapter || saved.lessonId !== node?.lessonId)) resetFilters();
        selectNode(saved?.id ?? "");
        setEditing(undefined);
      }
      model.refresh();
    });
  }
  function publishNode(course: CourseGraph, draft: GraphNode) {
    const nodes = [...course.nodes];
    const index = nodes.findIndex((item) => item.id === draft.id);
    if (index < 0) nodes.push(draft);
    else nodes[index] = draft;
    void saveGraph({ ...course, nodes });
  }

  const view = { chapters: visible, selected: focused, onSelect: selectNode, concepts, last: last ? last.id : "" };
  const details = node && graph && course && (
    <CourseGraphDetails key={node.id} graph={course} node={node} concepts={concepts}
      onSelect={selectNode} onEdit={editable ? () => setEditing(structuredClone(node)) : undefined}>
      {!completeMap && sections.includes(node.id) && !search.trim() && !weakOnly && <Button variant="outline" size="sm" aria-expanded={openSections.includes(node.id)}
        onClick={() => setOpenSections(openSections.includes(node.id) ? openSections.filter((id) => id !== node.id) : [...openSections, node.id])}>
        {g(openSections.includes(node.id) ? "collapse" : "expand")}
      </Button>}
      {editable && <details className="border-t border-border">
        <summary className="cursor-pointer py-3 text-sm">{t("relation")}</summary>
        <div className="grid gap-3">
          <select aria-label={t("relation")} className="h-9 min-w-0 rounded-md border border-input bg-background px-3" value={relation} onChange={(e) => setRelation(e.target.value)}>
            <option value="related">{t("related")}</option><option value="prerequisite">{t("prerequisite")}</option>
          </select>
          <select aria-label={t("to")} className="h-9 min-w-0 rounded-md border border-input bg-background px-3" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">{t("to")}</option>
            {graph.nodes.filter((n) => n.id !== node.id).map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}
          </select>
          <Button disabled={action.busy || !target} onClick={() => void saveGraph({ ...graph, edges: [...graph.edges, { from: node.id, to: target, kind: relation }] })}>{t("add")}</Button>
        </div>
        {linked.map((edge) => <div key={JSON.stringify(edge)} className="flex items-center justify-between gap-3 py-2 text-sm">
          <span>{graph.nodes.find((n) => n.id === edge.from)?.title} → {graph.nodes.find((n) => n.id === edge.to)?.title}</span>
          <Button variant="ghost" disabled={action.busy} onClick={() => void saveGraph({ ...graph, edges: graph.edges.filter((e) => e !== edge) })}>{t("remove")}</Button>
        </div>)}
      </details>}
    </CourseGraphDetails>
  );
  return <main className="h-full min-h-0 overflow-y-auto bg-background">
    <div className="mx-auto flex h-full min-h-fit max-w-[110rem] flex-col px-4 py-5 md:px-8 md:py-6">
      <Link href="/learn/knowledge" className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" strokeWidth={1.6} aria-hidden />{t("back")}
      </Link>
      <header className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4 md:gap-4 md:pb-8">
        <h1 className="font-display text-3xl font-normal tracking-[-0.015em] md:text-4xl">{t("graph")}</h1>
        <div className="flex flex-wrap items-center gap-1.5 md:gap-3">
          {last && <Button variant="outline" size={mobile ? "icon" : "default"} onClick={() => selectNode(last.id)} aria-label={t("graphLast")} title={last.title}>
            <MapPin aria-hidden /><span className="hidden md:block">{t("graphLast")}</span><span className="hidden max-w-44 truncate xl:block">{last.title}</span>
          </Button>}
          {weak > 0 && <Button variant={weakOnly ? "secondary" : "outline"} aria-pressed={weakOnly} aria-label={t("graphWeak", { count: weak })}
            onClick={() => { if (fullMap) setMode("map"); resetFilters(); setWeakOnly(!weakOnly); selectNode(""); }}>
            <CircleAlert className="text-warning" aria-hidden />{mobile ? weak : t("graphWeak", { count: weak })}
          </Button>}
          {teacher && <>
            <Button variant="outline" onClick={() => setEditing({ id: createSecureUUID(), kind: layers[0] ?? "knowledge", title: "", description: "", chapter: "", lessonId: "", resources: [] })}>
              <Plus aria-hidden />{t("newNode")}
            </Button>
            <Button variant="outline" size="icon" title={t("graphManage")} aria-label={t("graphManage")} aria-expanded={managing} onClick={() => setManaging(!managing)}><Settings2 aria-hidden /></Button>
          </>}
          <div className="flex gap-1 rounded-lg border border-border bg-card p-1">
            <Button size={mobile ? "icon-sm" : "sm"} variant={networkMap ? "default" : "ghost"} aria-label={t("graphNetwork")} aria-pressed={networkMap} onClick={() => { setMode("network"); resetFilters(); setSelected(""); }}><Network aria-hidden />{!mobile && t("graphNetwork")}</Button>
            <Button size={mobile ? "icon-sm" : "sm"} variant={fullMap ? "default" : "ghost"} aria-label={t("graphFull")} aria-pressed={fullMap} onClick={() => { setMode("full"); resetFilters(); setSelected(""); }}><Grid2X2 aria-hidden />{!mobile && t("graphFull")}</Button>
            <Button size={mobile ? "icon-sm" : "sm"} variant={showMap ? "default" : "ghost"} aria-label={t("graphMap")} aria-pressed={showMap} onClick={() => setMode("map")}><MapIcon aria-hidden />{!mobile && t("graphMap")}</Button>
            <Button size={mobile ? "icon-sm" : "sm"} variant={mode === "list" ? "default" : "ghost"} aria-label={t("graphList")} aria-pressed={mode === "list"} onClick={() => setMode("list")}><List aria-hidden />{!mobile && t("graphList")}</Button>
          </div>
        </div>
      </header>
      <TeachingStatus loading={model.loading || (!catalog.data && !catalog.error)} error={model.error || catalog.error || action.error || files.error} />
      {graph && <>
        {teacher && managing && <div className="flex flex-wrap items-end gap-4 border-b border-border py-4"><Button variant="outline" onClick={() => files.download(graph)}>{t("graphExport")}</Button><label className="grid min-w-0 gap-2 text-sm">{t("graphImport")}<Input type="file" accept=".json,application/json" disabled={files.busy || action.busy} onChange={(e) => { const file = e.target.files?.[0]; if (file) void files.preview(file); e.target.value = ""; }} /></label></div>}
        {teacher && files.pending && <section className="space-y-4 border-y border-border py-5"><p className="text-sm">{t("graphReplaceNote")}</p><TeachingReadouts values={graphKinds.map((value) => ({ label: t(value), value: files.pending?.nodes.filter((n) => n.kind === value).length ?? 0 }))} /><div className="flex gap-3"><Button disabled={action.busy} onClick={() => { if (files.pending) void action.saveGraph({ ...files.pending, version: graph.version }, () => { files.clear(); resetFilters(); selectNode(""); model.refresh(); }); }}>{t("graphReplace")}</Button><Button variant="outline" onClick={() => files.clear()}>{t("cancel")}</Button></div></section>}

        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          {!completeMap && <div role="group" aria-label={t("graphLayers")} className="flex max-w-full gap-1 overflow-x-auto">
            <Button variant={!layers.length ? "secondary" : "ghost"} size="sm" aria-pressed={!layers.length} className={cn(!layers.length && "bg-accent text-primary")} onClick={() => { setLayers([]); setWeakOnly(false); selectNode(""); }}>{t("all")}</Button>
            {graphKinds.map((kind) => {
              const Icon = nodeIcons[kind];
              return <Button key={kind} size="sm" variant="ghost" aria-label={t(kind)} aria-pressed={layers.includes(kind)} onClick={() => toggleLayer(kind)}
                className={cn("gap-1.5 px-2 has-[>svg]:px-2", layers.includes(kind) && "bg-accent text-primary")}>
                <Icon className="hidden md:block" strokeWidth={1.6} aria-hidden />{t(kind)}
                <span className="font-mono text-xs text-muted-foreground">{graph.nodes.filter((n) => n.kind === kind).length}</span>
              </Button>;
            })}
          </div>}
          {!completeMap && !!sections.length && !search.trim() && !weakOnly && <Button size="sm" variant="outline" aria-pressed={allOpen}
            onClick={() => { setOpenSections(allOpen ? [] : sections); setExpanded(true); setLayers([]); selectNode(""); }}>
            {g(allOpen ? "collapse" : "expand")} · {course?.nodes.filter((item) => item.id.startsWith("point:")).length}
          </Button>}
          <div className="flex w-full min-w-0 flex-1 basis-72 gap-3 md:max-w-md">
            {!fullMap && <select className="h-9 min-w-0 flex-1 truncate rounded-md border border-input/70 bg-card px-2 text-sm" aria-label={m("filterChapter")} value={chapter}
              onChange={(e) => { setChapter(e.target.value); setExpanded(false); selectNode(""); }}>
              <option value="">{m("allChapters")}</option>
              {chapters.map((group) => <option key={group.title}>{group.title || t("otherChapter")}</option>)}
            </select>}
            <label className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" strokeWidth={1.6} aria-hidden />
              <Input type="search" className="bg-card pl-9" aria-label={t("nodeSearch")} placeholder={t("nodeSearch")} value={search}
                onChange={(e) => { setSearch(e.target.value); selectNode(""); }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                  const query = search.trim().toLocaleLowerCase();
                  const points = course?.nodes.filter((n) => n.id.startsWith("point:"));
                  const match = completeMap ? points?.find((n) => `${n.id} ${n.title}`.toLocaleLowerCase().includes(query)) ??
                    points?.find((n) => n.description.toLocaleLowerCase().includes(query)) ?? (networkMap ? visible[0]?.nodes[0] : undefined) : visible[0]?.nodes[0];
                  if (match) selectNode(match.id);
                }} />
            </label>
          </div>
        </div>
        {mastery.error && <div role="alert" className="mb-3 flex items-center gap-3 text-sm text-destructive">{mastery.error}<Button variant="outline" size="sm" onClick={mastery.refresh}>{m("retry")}</Button></div>}
        <div className="flex min-h-[26rem] flex-1 overflow-hidden rounded-lg border border-border bg-card">
          {networkMap ? !catalog.data ? <p role="status" className="m-auto text-sm">{t(catalog.error ? "graphEmpty" : "loading")}</p> :
            <CourseNetworkMap chapters={networkChapters} selected={focused} onSelect={selectNode} concepts={concepts} last={last ? last.id : ""}
              search={search} edges={course?.edges ?? graph.edges} weakOnly={weakOnly} onReset={resetFilters} />
            : fullMap ? !catalog.data ? <p role="status" className="m-auto text-sm">{t(catalog.error ? "graphEmpty" : "loading")}</p> :
            <CourseFullMap chapters={chapters} selected={focused} onSelect={selectNode} concepts={concepts} last={last ? last.id : ""} search={search} edges={course?.edges ?? graph.edges} />
            : !visible.length ? <div className="m-auto space-y-4 text-center">
            <p role="status" className="text-sm">{t("graphEmpty")}</p>
            <Button variant="outline" onClick={resetFilters}>{t("graphReset")}</Button>
          </div> : !showMap ? <CourseGraphList {...view} />
            : overview && visible.length > 1 ? <CourseOverview {...view} onOpen={openChapter} />
            : <CourseMap {...view} edges={course?.edges ?? graph.edges} onOverview={showOverview} filtered={!!(weakOnly || layers.length || search.trim())} />}
          {mobile ? <Sheet open={!!node} onOpenChange={(open) => { if (!open) selectNode(""); }}>
            <SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto p-5" aria-describedby={undefined}>
              <SheetTitle className="sr-only">{node?.title}</SheetTitle>
              {details}
            </SheetContent>
          </Sheet> : node && <aside key={node.id} className="relative w-[19rem] shrink-0 overflow-y-auto border-l border-border p-5 xl:w-80" aria-label={node.title}>
            <Button variant="ghost" size="icon-sm" className="absolute top-3 right-3" aria-label={t("graphClose")} onClick={() => selectNode("")}><X aria-hidden /></Button>
            {details}
          </aside>}
        </div>
      </>}
      <Dialog open={!!editing} onOpenChange={(open) => { if (!open) setEditing(undefined); }}><DialogContent className="max-h-[85vh] overflow-y-auto" aria-describedby={undefined}><DialogHeader><DialogTitle>{t("edit")}</DialogTitle></DialogHeader>{editing && graph && <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); publishNode(graph, editing); }}>
        <label className="grid gap-2 text-sm">{t("kind")}<select className="h-9 rounded-md border border-input bg-background px-3" value={editing.kind} onChange={(e) => setEditing({ ...editing, kind: e.target.value })}>{graphKinds.map((value) => <option key={value} value={value}>{t(value)}</option>)}</select></label>
        {(["title", "lessonId", "chapter"] as const).map((field) => <label key={field} className="grid gap-2 text-sm">{t(field === "lessonId" ? "lesson" : field)}<Input required={field === "title"} value={editing[field]} onChange={(e) => setEditing({ ...editing, [field]: e.target.value })} /></label>)}
        <label htmlFor="graph-description" className="grid gap-2 text-sm">{t("description")}<Textarea id="graph-description" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></label>
        {editing.resources.map((resource, i) => <fieldset key={i} className="space-y-3 border-t border-border pt-4"><legend className="text-sm">{t("resource")} {i + 1}</legend>{(["title", "url", "source"] as const).map((field) => <label key={field} className="grid gap-2 text-sm">{t(field)}<Input required value={resource[field]} onChange={(e) => setEditing({ ...editing, resources: editing.resources.map((r, j) => j === i ? { ...r, [field]: e.target.value } : r) })} /></label>)}<Button type="button" variant="ghost" onClick={() => setEditing({ ...editing, resources: editing.resources.filter((_, j) => i !== j) })}>{t("remove")}</Button></fieldset>)}
        <Button type="button" variant="outline" onClick={() => setEditing({ ...editing, resources: [...editing.resources, { title: "", url: "", source: "" }] })}>{t("add")} {t("resource")}</Button>
        {graph.nodes.some((n) => n.id === editing.id) && <details><summary className="cursor-pointer text-sm">{t("deleteNode")}</summary><Button type="button" variant="destructive" disabled={action.busy} onClick={() => void saveGraph({ ...graph, nodes: graph.nodes.filter((n) => n.id !== editing.id), edges: graph.edges.filter((edge) => edge.from !== editing.id && edge.to !== editing.id) })}>{t("deleteNode")}</Button></details>}
        <TeachingStatus error={action.error} />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => setEditing(undefined)}>{t("cancel")}</Button>
          <Button type="submit" disabled={action.busy}><Save className="size-4" aria-hidden />{t("publish")}</Button>
        </div>
      </form>}</DialogContent></Dialog>
    </div>
  </main>;
}
