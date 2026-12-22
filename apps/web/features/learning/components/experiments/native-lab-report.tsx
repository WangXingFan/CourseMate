"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { MathFormula } from "@/features/learning/components/shared/math-formula";
import { LAB_FLOWS, labMeasurementAt, labMissingWork, labTaskComplete } from "@/features/learning/model/virtual-lab-flow";
import { labMeasurementText, labParameterText } from "@/features/learning/model/virtual-lab-native";
import { LAB_PREDICTION_FORMULAS } from "@/features/learning/model/virtual-lab-presentation";
import { labReportFigures, labReportTrials, labReportScene } from "@/features/learning/model/virtual-lab-report";
import { readBlackBoxTrial } from "@/features/learning/model/virtual-lab-black-box";
import { readDiagnosisTrial } from "@/features/learning/model/virtual-lab-response-diagnosis";
import { readEcgObservation } from "@/features/learning/model/virtual-lab-ecg";
import type { LabReportOptions } from "@/features/learning/types/lab-report";
import type { LabTrial, VirtualLabEngine } from "@/public/vendor/signal-lab/core.mjs";
import { NativeLabLegacy } from "./native-lab-legacy";
import { NativeLabPlot } from "./native-lab-plot";
import { NativeLabTrials } from "./native-lab-records";

// Read saved measurements, not a recomputed result or the full serialized scene.
const readingPaths = ["support", "supportStart", "supportEnd", "peakTime", "peak", "width", "height", "numericalArea", "maxDifference", "initial", "limit", "decompositionError", "integral", "error", "termCount", "highestFrequency", "maximum", "firstZero", "zeroFrequency", "mainLobeWidth", "phaseAtQuarter", "sampleRate", "sampleDifference", "reconstructionError", "aliasing", "aliasFrequency", "aliasedAmplitude", "initialValue", "measureTime", "yAtTime", "t90", "theoreticalPeak", "numericalError", "passed", "stable"];

function ReportMeasurements({ trial }: { trial: LabTrial }) {
  const t = useTranslations("learning.virtualLab.report");
  const observation = trial.measurements.observation;
  const observed = observation && typeof observation === "object" && !Array.isArray(observation) ? observation : null;
  return <>
    {readingPaths.filter((path) => trial.measurements[path] !== undefined && (path !== "t90" || trial.measurements.exerciseStep === "ninety")).map((path) => <span key={path} className="native-lab-report-reading">{t(`readings.${path}`)}：{labMeasurementText(trial.measurements[path])}</span>)}
    {[0, 1].map((index) => {
      const ratio = labMeasurementAt(trial.measurements, `components.${index}.ratio`);
      if (ratio === null) return null;
      return <span key={index} className="native-lab-report-reading">{labMeasurementText(labMeasurementAt(trial.measurements, `components.${index}.frequency`))} Hz · {t("amplitudeRatio")} {labMeasurementText(ratio)} · {t("theory")} {labMeasurementText(labMeasurementAt(trial.measurements, `components.${index}.theoryRatio`))}</span>;
    })}
    {observed && <span className="native-lab-report-reading">{t("observed")}：{labMeasurementText(observed.value)}{observed.reading === "measureTime" && " s"}{observed.predictedValue !== undefined && <> · {t("predicted")}：{labMeasurementText(observed.predictedValue)}</>}</span>}
  </>;
}

function ReportFigures({ engine, taskID, trials }: { engine: VirtualLabEngine; taskID: string; trials: LabTrial[] }) {
  const t = useTranslations("learning.virtualLab.report");
  const b = useTranslations("learning.virtualLab.blackBox");
  const d = useTranslations("learning.virtualLab.responseDiagnosis");
  const e = useTranslations("learning.virtualLab.ecg");
  return trials.map((trial, index) => {
    const test = taskID === "L1-2" ? readBlackBoxTrial(trial) : null;
    const diagnosis = taskID === "L1-3" ? readDiagnosisTrial(trial) : null;
    const ecg = taskID === "L1-4" ? readEcgObservation(trial) : null;
    const scene = labReportScene(engine, taskID, trial);
    return <div key={`${trial.time}-${index}`} data-report-figures>
      <div className="native-lab-report-figure-lead"><h3>{t("figureSet", { number: index + 1 })} · {new Date(trial.time).toLocaleString()}</h3>
      <p>{ecg ? e("answerRecord", { station: e(`stations.${ecg.station}.title`), answer: e(`stations.${ecg.station}.options.${ecg.answer}`) }) : test ? `${b("box", { id: test.box.id })} · ${b(`probes.${test.probe}`)}` : labParameterText(engine, taskID, trial.params)}</p></div>
      {scene.plots.map((plot) => <figure key={plot.key} className="native-lab-report-figure"><figcaption>{taskID} · {diagnosis ? plot.key === "response-comparison" ? d("originalChart") : `${d("verificationChart")} · ${d(`tests.${diagnosis.answers.test}`)}` : plot.title}</figcaption><NativeLabPlot engine={engine} taskID={taskID} plot={plot} cursor={plot.marker} printing yRange={ecg ? ecg.station === "noise" ? [-0.24, 0.24] : [-0.4, 1.2] : diagnosis ? [-0.15, 3.15] : test ? [-0.5, 4.5] : undefined} yTicks={diagnosis ? [0, 1, 2, 3] : test ? [0, 1, 2, 3, 4] : undefined} /></figure>)}
    </div>;
  });
}

function ReportCover({ engine, options, grade, submittedTasks }: { engine: VirtualLabEngine; options: LabReportOptions; grade: number | null; submittedTasks: number }) {
  const student = engine.records.data.student;
  const [year, month, day] = options.date.split("-");
  // Typography, field order and merged cells follow 实验报告1模板.docx.
  return <section className="native-lab-report-cover" aria-label="实验报告封面">
    <p className="native-lab-cover-school">广东东软学院</p>
    <h1>学生实验报告</h1>
    <div className="native-lab-cover-course">
      <p>实验课程名称：信号与系统</p>
      <p>实验项目名称：{options.project}</p>
      <p>实验类型：{options.experimentType}</p>
      <p>指导教师：{options.teacher}</p>
    </div>
    <p className="native-lab-cover-date">实验日期：{year} 年 {month} 月 {day} 日</p>
    <table aria-label="学生实验信息"><colgroup><col style={{ width: "23.2%" }} /><col style={{ width: "23.2%" }} /><col style={{ width: "23.2%" }} /><col style={{ width: "30.4%" }} /></colgroup><tbody>
      <tr><th scope="row">学生姓名</th><td>{student.name}</td><th scope="row">学　号</th><td>{student.number}</td></tr>
      <tr><th scope="row">班　级</th><td>{options.classroom || "—"}</td><th scope="row">专业名称</th><td>{options.major}</td></tr>
      <tr><th scope="row">实验组<br />其他成员</th><td colSpan={3}>无</td></tr>
      <tr><th scope="row">实验地点</th><td colSpan={3}>{options.location}</td></tr>
      <tr><th scope="row">实验成绩<br />（教师签名）</th><td colSpan={3} data-report-grade>{grade == null ? "—" : <>{grade.toFixed(2)} / 100{submittedTasks < 4 && <>（已提交 {submittedTasks} / 4 项任务）</>}</>}</td></tr>
    </tbody></table>
  </section>;
}

export function NativeLabReport({ engine, courseID, options, onClose, grade = null, submittedTasks = 0, comment = "", teacherEdited = false }: { engine: VirtualLabEngine; courseID: string; options: LabReportOptions; grade?: number | null; submittedTasks?: number; onClose: (value: null) => void; comment?: string; teacherEdited?: boolean }) {
  useEffect(() => {
    const title = document.title;
    document.title = engine.records.filename("", `实验${courseID.slice(1)}`);
    document.body.dataset.labReport = "true";
    const finish = () => onClose(null);
    window.addEventListener("afterprint", finish);
    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      void Promise.all([document.fonts.ready, ...Array.from(document.querySelectorAll<HTMLImageElement>("#print-report img"), (image) => image.decode().catch(() => {}))]).then(() => { if (!cancelled) window.print(); });
    });
    return () => { cancelled = true; cancelAnimationFrame(frame); document.title = title; delete document.body.dataset.labReport; window.removeEventListener("afterprint", finish); };
  }, [engine, courseID, onClose]);
  return createPortal(<NativeLabReportContent engine={engine} courseID={courseID} options={options} grade={grade} submittedTasks={submittedTasks} comment={comment} teacherEdited={teacherEdited} printing />, document.body);
}

export function NativeLabReportContent({ engine, courseID, options, grade = null, submittedTasks = 0, comment = "", teacherEdited = false, printing = false }: {
  engine: VirtualLabEngine; courseID: string; options: LabReportOptions; grade?: number | null; submittedTasks?: number; comment?: string; teacherEdited?: boolean; printing?: boolean;
}) {
  const f = useTranslations("learning.virtualLab.flow");
  const n = useTranslations("learning.virtualLab.native");
  const t = useTranslations("learning.virtualLab.report");
  const course = engine.courses.find((item) => item.id === courseID);
  if (!course) return null;
  return <article id={printing ? "print-report" : undefined} className={printing ? "native-lab-print" : "native-lab-report-preview"}>
    <ReportCover engine={engine} options={options} grade={grade} submittedTasks={submittedTasks} />
    <section className="native-lab-report-intro"><h1>{options.project}</h1>
      <h2>{t("objectives")}</h2><ol>{course.objectives.map((objective) => <li key={objective}>{objective}</li>)}</ol>
      <h2>{t("environment")}</h2><p>{t("environmentValue", { version: engine.version })}</p>
      <h2>{t("contents")}</h2><ol>{engine.courseIds(courseID).map((id) => <li key={id}>{engine.tasks[id].title} · {labTaskComplete(id, engine.records.data.tasks[id]) ? n("confirmed") : n("notConfirmed")}</li>)}</ol>
    </section>
    {engine.courseIds(courseID).map((id) => {
      const task = engine.tasks[id], record = engine.records.data.tasks[id];
      const trials = labReportTrials(id, record), figures = labReportFigures(trials);
      const result = record.python.result;
      return <section key={id} className="native-lab-report-task">
        <h2>{id} {task.title}</h2><h3>{t("principles")}</h3><p>{task.goal}</p><p>{f(`tasks.${id}.given`)}</p>
        {LAB_PREDICTION_FORMULAS[id].map((formula) => <div key={formula}><MathFormula>{formula}</MathFormula></div>)}
        <h3>{n("prediction")}</h3><p>{record.prediction || t("unfilled")}</p>
        {!!record.revisions.length && <><h3>{t("latestRevision")}</h3><p>{record.revisions.at(-1)?.text}</p></>}
        {record.predictionDraft.trim() && record.predictionDraft.trim() !== (record.revisions.at(-1)?.text ?? record.prediction) && <><h3>{n("draft")}</h3><p>{record.predictionDraft}</p></>}
        {(record.derivation || LAB_FLOWS[id].derivation) && <><h3>{n("derivation")}</h3><p>{record.derivation || t("unfilled")}</p></>}
        <h3>{t("results")}</h3><p>{t("selection", { saved: record.trials.length, shown: trials.length, figures: figures.length })}</p>
        {trials.some((trial) => id === "L1-2" ? readBlackBoxTrial(trial) : id === "L1-3" ? readDiagnosisTrial(trial) : id === "L1-4" ? readEcgObservation(trial) : false) ? <NativeLabTrials engine={engine} taskID={id} trials={trials} report /> : trials.length ? <table className="native-lab-report-results"><thead><tr><th>{t("procedure")}</th><th>{t("measurements")}</th></tr></thead><tbody>{trials.map((trial, index) => {
          const step = typeof trial.measurements.exerciseStep === "string" ? trial.measurements.exerciseStep : "";
          const stepMessage = `tasks.${id}.steps.${step}`;
          return <tr key={`${trial.time}-${index}`}><td><strong>{index + 1}. {step && f.has(stepMessage) ? f(stepMessage) : n("trialNumber", { number: index + 1 })}</strong><p>{labParameterText(engine, id, trial.params)}</p>{task.answers?.some((answer) => trial.answers[answer.key]) && <p>{task.answers.filter((answer) => trial.answers[answer.key]).map((answer) => `${answer.label}=${trial.answers[answer.key]}`).join("；")}</p>}</td><td><ReportMeasurements trial={trial} /></td></tr>;
        })}</tbody></table> : <p>{n("noTrials")}</p>}
        <h3>{n("analysis")}</h3><p>{record.analysis || t("unfilled")}</p>
        <p>{n("selfCheck")}：{labTaskComplete(id, record) ? n("confirmed") : labMissingWork(id, record).map((key) => f(key)).join("；") || n("notConfirmed")}</p>
        <ReportFigures engine={engine} taskID={id} trials={figures} />
        {result && <section data-python-report><h3>{t("program")}</h3><p>{new Date(result.time).toLocaleString()} · {labParameterText(engine, id, result.params)}</p><pre>{result.code}</pre>{result.stdout && <><h4>{t("output")}</h4><pre>{result.stdout}</pre></>}{result.stderr && <><h4>{t("runError")}</h4><pre>{result.stderr}</pre></>}{result.plots.map((chunks, index) => <figure key={`${result.time}-${index}`} className="native-lab-report-figure"><figcaption>{t("pythonPlot", { number: index + 1 })}</figcaption><img src={`data:image/png;base64,${chunks.join("")}`} alt={t("pythonPlot", { number: index + 1 })} /></figure>)}</section>}
      </section>;
    })}
    <section className="native-lab-report-conclusion"><h2>{t("problems")}</h2><p>{options.problems || t("unfilled")}</p><h2>{t("summary")}</h2><p>{options.summary || t("unfilled")}</p></section>
    {comment && <section data-report-comment><h2>{t(teacherEdited ? "review.teacher" : "review.ai")}</h2><p>{comment}</p></section>}
    {options.appendix && <section className="native-lab-report-appendix"><h2>{t("appendix")}</h2>{engine.courseIds(courseID).map((id) => <section key={id}><h3>{id} {engine.tasks[id].title}</h3><NativeLabTrials engine={engine} taskID={id} report />{engine.records.data.tasks[id].revisions.map((revision, index) => <div key={`${revision.time}-${index}`}><h4>{n("revision", { number: index + 1 })} · {new Date(revision.time).toLocaleString()}</h4><p>{revision.text}</p></div>)}<ReportFigures engine={engine} taskID={id} trials={engine.records.data.tasks[id].trials} /></section>)}<NativeLabLegacy engine={engine} courseID={courseID} report /></section>}
  </article>;
}
