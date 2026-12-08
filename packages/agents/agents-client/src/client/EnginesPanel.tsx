import { useEffect, useState } from "react";
import clsx from "clsx";
import type { TranslateNS } from "@dramaip/infra-ui-slots";
import { Button } from "@dramaip/infra-ui-primitives";
import {
  messageOf,
  value,
  type AgentsRemote,
  type EngineRow,
  type EngineSettings,
  type WorkspaceRemote,
} from "./ai-settings.ts";
import { usePolled } from "./polled.ts";
import "./AiSection.css";

type Translate = TranslateNS<"agents">;

/** Props of the agent engines panel. */
export interface EnginesPanelProps {
  t: Translate;
  agents: AgentsRemote;
  workspace: WorkspaceRemote;
  /** Changes whenever an activation may have changed the engines. */
  revision: number;
  /** Models the saved providers offer, suggested for the defaults. */
  models?: readonly string[];
}

/** The agent engines, their status and global and project defaults. */
export function EnginesPanel(props: EnginesPanelProps) {
  const { t, agents, workspace } = props;
  const engines = usePolled(
    () => value<EngineRow[]>(agents.enginesList()),
    5_000,
    props.revision,
  );
  const [global, setGlobal] = useState<EngineSettings>();
  const [projects, setProjects] = useState<
    readonly { id: string; title: string }[]
  >([]);
  const [projectId, setProjectId] = useState("");
  const [globalModel, setGlobalModel] = useState("");
  const [projectModel, setProjectModel] = useState("");
  const [pending, setPending] = useState<"global" | "project">();
  const [notice, setNotice] = useState<string>();
  const rows = engines.value ?? [];

  useEffect(() => {
    let live = true;
    void value<EngineSettings>(agents.enginesGetGlobalSettings()).then(
      (settings) => {
        if (!live) return;
        setGlobal(settings);
        setGlobalModel(settings.defaultModel?.modelId ?? "");
      },
      () => undefined,
    );
    void workspace.projectsList().then((result) => {
      if (live && result.ok)
        setProjects(
          result.value.map(({ id, title }) => ({ id, title: String(title) })),
        );
    });
    return () => {
      live = false;
    };
  }, [agents, workspace, props.revision]);

  useEffect(() => {
    if (!projectId) return;
    let live = true;
    void value<EngineSettings>(
      agents.enginesGetProjectSettings(projectId),
    ).then(
      (settings) => {
        if (!live) return;
        setProjectModel(settings.defaultModel?.modelId ?? "");
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [agents, projectId]);

  const settingsOf = (model: string) => ({
    defaultEngineKind: "pi" as const,
    ...(model.trim() ? { defaultModel: { modelId: model.trim() } } : {}),
  });

  const run = async (
    step: NonNullable<typeof pending>,
    work: () => Promise<string>,
  ) => {
    setPending(step);
    try {
      setNotice(await work());
    } catch (cause) {
      setNotice(messageOf(cause));
    } finally {
      setPending(undefined);
    }
  };

  const saveGlobal = () =>
    run("global", async () => {
      setGlobal(
        await value<EngineSettings>(
          agents.enginesUpdateGlobalSettings(
            settingsOf(globalModel),
            undefined,
            crypto.randomUUID(),
          ),
        ),
      );
      engines.refresh();
      return t("engines.savedGlobal");
    });

  const saveProject = () =>
    run("project", async () => {
      await value(
        agents.enginesUpdateProjectSettings(
          projectId,
          settingsOf(projectModel),
          undefined,
          crypto.randomUUID(),
        ),
      );
      return t("engines.savedProject");
    });

  const suggestions = props.models?.length ? "engine-model-suggestions" : "";
  return (
    <details className={clsx("dr-ai-section-card", "dr-ai-section-advanced")}>
      <summary>
        <div className="dr-ai-section-head">
          <div>
            <p className="dr-ai-section-eyebrow">{t("engines.step")}</p>
            <h2 className="dr-ai-section-title">{t("engines.title")}</h2>
            <p className="dr-ai-section-small">{t("engines.description")}</p>
          </div>
          {global?.defaultModel?.modelId && (
            <span className="dr-ai-section-badge">
              {t("engines.globalBadge", { name: global.defaultModel.modelId })}
            </span>
          )}
        </div>
      </summary>
      <div aria-label={t("engines.status")} className="dr-ai-section-engineStatus">
        {rows.map((engine) => (
          <article key={engine.kind} className="dr-ai-section-engine">
            <p
              className={engine.status === "available" ? "dr-ai-section-success" : "dr-ai-section-warn"}
            >
              {t(
                engine.status === "available"
                  ? "engines.available"
                  : engine.status === "degraded"
                    ? "engines.degraded"
                    : "engines.unavailable",
              )}
            </p>
            <p className="dr-ai-section-small">{engine.statusMessage}</p>
          </article>
        ))}
      </div>
      {suggestions && (
        <datalist id={suggestions}>
          {props.models?.map((model) => (
            <option key={model} value={model} />
          ))}
        </datalist>
      )}
      <div className="dr-ai-section-gridGlobal">
        <label className="dr-ai-section-field">
          {t("engines.globalModel")}
          <input
            className="dr-ai-section-control"
            list={suggestions || undefined}
            placeholder={t("engines.globalModel.placeholder")}
            value={globalModel}
            onChange={(event) => setGlobalModel(event.target.value)}
          />
        </label>
        <Button
          variant="outline"
          className="dr-ai-section-end"
          disabled={pending === "global"}
          onClick={() => void saveGlobal()}
        >
          {t(pending === "global" ? "ai.saving" : "engines.saveGlobal")}
        </Button>
      </div>
      <div className="dr-ai-section-gridProject">
        <label className="dr-ai-section-field">
          {t("engines.project")}
          <select
            className="dr-ai-section-control"
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
          >
            <option value="">{t("engines.project.none")}</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </select>
        </label>
        <label className="dr-ai-section-field">
          {t("engines.projectModel")}
          <input
            className="dr-ai-section-control"
            list={suggestions || undefined}
            placeholder={t("engines.projectModel.placeholder")}
            value={projectModel}
            onChange={(event) => setProjectModel(event.target.value)}
          />
        </label>
        <Button
          variant="primary"
          className="dr-ai-section-end"
          disabled={!projectId || pending === "project"}
          onClick={() => void saveProject()}
        >
          {t(pending === "project" ? "ai.saving" : "engines.saveProject")}
        </Button>
      </div>
      {notice && <p className="dr-ai-section-notice">{notice}</p>}
    </details>
  );
}
