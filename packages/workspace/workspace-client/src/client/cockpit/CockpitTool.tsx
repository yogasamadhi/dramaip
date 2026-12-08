import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import type { ToolProps } from "../tools/PersonalTheaterTool.tsx";
import { messageOf, value } from "../tools/remote.ts";
import "./Cockpit.css";
import {
  deriveProjectCockpit,
  usesAdaptationWorkflow,
  usesNovelWorkflow,
} from "./derive.ts";
import {
  loadAdaptationCockpitEvidence,
  loadDirectScriptCockpitEvidence,
  loadNovelCockpitEvidence,
} from "./evidence.ts";
import { PipelineStepper } from "./PipelineStepper.tsx";
import { isDirectScriptProject } from "./types.ts";

/** The last answer of a read and the failure of the latest one, if any. */
type Polled<T> = { data?: T | undefined; error?: unknown };

/**
 * Read `load` while `key` is set, again every `every` ms after the previous
 * read settles. A failure keeps the last answer and is cleared by the next
 * success; a new key starts over.
 */
function usePolled<T>(
  key: string | undefined,
  load: () => Promise<T>,
  every?: number,
): Polled<T> {
  const [state, setState] = useState<Polled<T>>({});
  const loader = useRef(load);
  loader.current = load;
  useEffect(() => {
    setState({});
    if (key === undefined) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = () =>
      loader
        .current()
        .then(
          (data) => live && setState({ data }),
          (error: unknown) =>
            live && setState((current) => ({ data: current.data, error })),
        )
        .finally(() => {
          if (live && every) timer = setTimeout(() => void run(), every);
        });
    void run();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [key, every]);
  return state;
}

/**
 * The project cockpit: the project's stage, its result gates, the one
 * recommended next step, real coverage and blockers, derived from the saved
 * project, its production graph, tasks and the evidence its workflow
 * verifies, which are read again every few seconds while it is open; a
 * missing piece of evidence is never shown as done.
 */
export function CockpitTool(props: ToolProps) {
  const { projectId, t } = props;
  const { workspace, writing, production, automation } = props;
  const base = usePolled(projectId, () =>
    Promise.all([
      value(workspace.projectsGet(projectId)),
      value(writing.chaptersList(projectId)),
    ]),
  );
  const graph = usePolled(projectId, () => value(production.graph(projectId)));
  const tasks = usePolled(
    projectId,
    () => value(automation.tasksList()),
    15_000,
  );
  const plans = usePolled(projectId, () =>
    value(automation.pilotPlansList(projectId)),
  );
  const [project, chapters] = base.data ?? [];
  const novelOnly = Boolean(
    project && graph.data && usesNovelWorkflow(project, graph.data),
  );
  const adaptationOnly = Boolean(
    project && graph.data && usesAdaptationWorkflow(project, graph.data),
  );
  const directOnly = Boolean(project && isDirectScriptProject(project));
  const novel = usePolled(
    novelOnly ? projectId : undefined,
    () => loadNovelCockpitEvidence(props, projectId),
    5000,
  );
  const adaptation = usePolled(
    adaptationOnly ? projectId : undefined,
    () => loadAdaptationCockpitEvidence(props, projectId),
    5000,
  );
  const direct = usePolled(
    directOnly ? projectId : undefined,
    () => loadDirectScriptCockpitEvidence(props, projectId),
    5000,
  );
  const activePilot = plans.data?.find((plan) => plan.status !== "canceled");
  const pilotEpisodes = activePilot?.episodeIds.join(",") ?? "";
  const progress = usePolled(
    project && graph.data && !novelOnly && !adaptationOnly && !directOnly
      ? `${projectId}:${pilotEpisodes}`
      : undefined,
    () =>
      value(
        production.projectsProgress(
          projectId,
          pilotEpisodes ? { episodeIds: pilotEpisodes } : undefined,
        ),
      ),
  );
  const failure = base.error ?? graph.error ?? tasks.error;
  if (failure)
    return (
      <p className="dr-cockpit-failed">
        {t("cockpit.failed", { message: messageOf(failure) })}
      </p>
    );
  if (!project || !chapters || !graph.data)
    return (
      <section aria-label={t("cockpit.label")} className="dr-cockpit-waiting">
        {t("cockpit.waiting")}
      </section>
    );
  const cockpit = deriveProjectCockpit({
    project,
    chapters,
    graph: graph.data,
    tasks: tasks.data ?? [],
    novel: novel.error ? undefined : novel.data,
    adaptation: adaptation.error ? undefined : adaptation.data,
    direct: direct.error ? undefined : direct.data,
  });
  const context = new URLSearchParams({ projectId }).toString();
  const zones = [
    { key: "create", to: `/projects/${projectId}` },
    { key: "adapt", to: `/adapt?${context}` },
    { key: "produce", to: `/produce?${context}` },
    { key: "review", to: `/review?${context}` },
  ] as const;
  const nav = (
    <nav aria-label={t("cockpit.zones")} className="dr-cockpit-zones">
      {zones.map((zone) => (
        <a key={zone.key} className="dr-cockpit-zone" href={`#${zone.to}`}>
          <p className="dr-cockpit-strong">{t(`cockpit.zone.${zone.key}`)}</p>
          <p className={clsx("dr-cockpit-muted", "dr-cockpit-small")}>
            {t(`cockpit.zone.${zone.key}.detail`)}
          </p>
        </a>
      ))}
    </nav>
  );
  const plain = !novelOnly && !adaptationOnly && !directOnly;
  const shown = plain ? progress.data : undefined;
  const percent = shown ? Math.round(shown.completion * 100) : 0;
  const evidenceFailure = (
    enabled: boolean,
    failed: unknown,
    key: "novel" | "adaptation" | "direct",
  ) =>
    enabled &&
    failed !== undefined && (
      <p role="status" className="dr-cockpit-notice">
        {t(`cockpit.evidence.${key}`, { message: messageOf(failed) })}
      </p>
    );
  return (
    <section aria-label={t("cockpit.label")} className="dr-cockpit-cockpit">
      <header className="dr-cockpit-heading">
        <div>
          <h1>{t("cockpit.novel.title")}</h1>
          <p className="dr-cockpit-muted">{t("cockpit.novel.description")}</p>
        </div>
        <a
          className="dr-cockpit-outline"
          href={`#/projects/${encodeURIComponent(projectId)}/tools`}
        >
          {t("cockpit.novel.tools")}
        </a>
      </header>
      <article aria-label={t("cockpit.next")} className="dr-cockpit-hero">
        <p className="dr-cockpit-heroLabel">{t("cockpit.novel.local")} {cockpit.statusLabel}</p>
        <h2>{project.title}</h2>
        <p>{cockpit.recentResult}</p>
        {!!chapters.length && <small>{chapters.length} {t("cockpit.novel.chapters")}</small>}
        <div className="dr-cockpit-heroActions">
          <a className="dr-cockpit-primary" href={`#${cockpit.primaryAction.to}`}>
            {cockpit.primaryAction.label} →
          </a>
          {!directOnly && (
            <a
              className="dr-cockpit-heroLink"
              href={`#/projects/${encodeURIComponent(projectId)}?section=library`}
            >
              {t("cockpit.novel.openArchive")}
            </a>
          )}
        </div>
      </article>
      <div className="dr-cockpit-mainColumns">
        <section className="dr-cockpit-card">
          <h2>{t("cockpit.novel.workflow")}</h2>
          {novelOnly ? (
            <nav className="dr-cockpit-zones" aria-label={t("cockpit.zones")}>
              <a
                className="dr-cockpit-zone"
                href={`#/projects/${encodeURIComponent(projectId)}?section=chapters`}
              >
                <strong>{t("cockpit.novel.writing")}</strong>
                <p className="dr-cockpit-muted">{t("cockpit.novel.writingDetail")}</p>
              </a>
              <a
                className="dr-cockpit-zone"
                href={`#/projects/${encodeURIComponent(projectId)}?section=outlines`}
              >
                <strong>{t("cockpit.novel.outline")}</strong>
                <p className="dr-cockpit-muted">{t("cockpit.novel.outlineDetail")}</p>
              </a>
            </nav>
          ) : (
            nav
          )}
        </section>
        <section className="dr-cockpit-card">
          <h2>{t("cockpit.novel.pending")}</h2>
          {cockpit.blockers.length ? (
            <ul className="dr-cockpit-attention">
              {cockpit.blockers.map((blocker) => (
                <li key={blocker}>{blocker}</li>
              ))}
            </ul>
          ) : (
            <p className="dr-cockpit-muted">{t("cockpit.novel.clear")}</p>
          )}
          <a className="dr-cockpit-outline" href="#/pending">
            {t("cockpit.novel.viewPending")}
          </a>
        </section>
      </div>
      {evidenceFailure(novelOnly, novel.error, "novel")}
      {evidenceFailure(adaptationOnly, adaptation.error, "adaptation")}
      {evidenceFailure(directOnly, direct.error, "direct")}
      {cockpit.gates && (
        <PipelineStepper
          label={t(
            novelOnly
              ? "cockpit.gates.novel"
              : directOnly
                ? "cockpit.gates.direct"
                : "cockpit.gates.adaptation",
          )}
          steps={cockpit.gates}
          linkLabel={t(
            novelOnly ? "cockpit.gates.link.novel" : "cockpit.gates.link",
          )}
        />
      )}
      <div className="dr-cockpit-columns">
        <article className="dr-cockpit-card">
          <p className="dr-cockpit-strong">{cockpit.primaryAction.label}</p>
          <p className="dr-cockpit-muted">{cockpit.primaryAction.description}</p>
        </article>
        <div className="dr-cockpit-card">
          <div className="dr-cockpit-between">
            <p className={clsx("dr-cockpit-muted", "dr-cockpit-small")}>
              {t("cockpit.coverage")}
            </p>
            {shown && (
              <span className={clsx("dr-cockpit-muted", "dr-cockpit-small", "dr-cockpit-numeric")}>
                {shown.scope.kind === "episodes"
                  ? t("cockpit.scope.episodes", {
                      count: shown.scope.episodeIds.length,
                      percent,
                    })
                  : t("cockpit.scope.project", { percent })}
              </span>
            )}
          </div>
          {shown && (
            <div className="dr-cockpit-track">
              <div className="dr-cockpit-fill" style={{ width: `${percent}%` }} />
            </div>
          )}
          <dl className="dr-cockpit-coverage">
            {cockpit.coverage.map((item) => (
              <div key={item.label} className="dr-cockpit-cell">
                <dt className={clsx("dr-cockpit-muted", "dr-cockpit-small")}>{item.label}</dt>
                <dd className="dr-cockpit-strong">
                  {item.required === undefined
                    ? item.current
                    : t("cockpit.coverage.ratio", {
                        current: item.current,
                        required: item.required,
                      })}
                </dd>
              </div>
            ))}
          </dl>
          {cockpit.blockers.length > 0 && (
            <div className="dr-cockpit-blockers">
              <p className="dr-cockpit-strong">{t("cockpit.blockers")}</p>
              <ul>
                {cockpit.blockers.map((blocker) => (
                  <li key={blocker}>{blocker}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
      {!novelOnly && project.mode !== "creator_channel" && (
        <details className="dr-cockpit-details">
          <summary>{t("cockpit.pilot")}</summary>
          <p className="dr-cockpit-muted">{t("cockpit.pilot.note")}</p>
          <a
            className="dr-cockpit-outline"
            href={`#/projects/${projectId}/tools/pilot`}
          >
            {t("cockpit.pilot.open")}
          </a>
        </details>
      )}
    </section>
  );
}
