import { copyText } from "../../copy";
import { useEffect, useState } from "react";
import { BareButton, Button, Textarea } from "@dramaip/infra-ui-primitives";
import type { CreationWorkflow } from "@dramaip/contracts/creation";
import { useStudio, message as errorText } from "../../studio-shared";
import { AiSettingsLink } from "../../studio-session";
import { CREATION_STAGE_LABELS } from "../creation-workbench";
import { DraftItems } from "./NovelPlanningGuide";
import {
  ACTIVE_CREATION_STAGES,
  storySetupInstruction,
} from "./novel-planning";
import "./NovelPlanningGuide.css";

const STORAGE_PREFIX = "dramaip-story-setup-draft:";

function readDraftId(projectId: string): string | undefined {
  try {
    return window.localStorage.getItem(STORAGE_PREFIX + projectId) ?? undefined;
  } catch {
    return undefined;
  }
}

function saveDraftId(projectId: string, id: string | undefined): void {
  try {
    if (id) window.localStorage.setItem(STORAGE_PREFIX + projectId, id);
    else window.localStorage.removeItem(STORAGE_PREFIX + projectId);
  } catch {
    // The draft also waits in the review queue; this only reopens it here.
  }
}

/**
 * The 设定 tab's AI helper: one request becomes a story setup draft that fills
 * the project's fields once the author adopts it. The fields already written
 * are kept unless the request asks to change them.
 */
export function StorySetupGenerator(props: {
  projectId: string;
  title: string;
  description: string;
  defaultInstruction?: string;
  onCommitted(): void | Promise<void>;
}) {
  const client = useStudio();
  const { projectId } = props;
  const [workflowId, setWorkflowId] = useState(() => readDraftId(projectId));
  const [workflow, setWorkflow] = useState<CreationWorkflow>();
  const [expanded, setExpanded] = useState(Boolean(workflowId));
  const [request, setRequest] = useState(props.defaultInstruction ?? "");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();
  const running = Boolean(
    workflowId && (!workflow || ACTIVE_CREATION_STAGES.has(workflow.stage)),
  );

  useEffect(() => saveDraftId(projectId, workflowId), [projectId, workflowId]);
  useEffect(() => {
    if (!workflowId) return;
    let stopped = false;
    let timer: number | undefined;
    const read = async () => {
      const value = await client.creation
        .get(workflowId)
        .catch(() => undefined);
      if (stopped) return;
      if (!value) {
        setWorkflowId(undefined);
        return;
      }
      setWorkflow(value);
      if (ACTIVE_CREATION_STAGES.has(value.stage))
        timer = window.setTimeout(() => void read(), 1500);
    };
    void read();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [client, workflowId]);

  const generate = async () => {
    setBusy(true);
    setNotice(undefined);
    setError(undefined);
    try {
      const settings = await client.agentEngines.getProjectSettings(projectId);
      const started = await client.creation.start(
        {
          projectId,
          operation: "story-setup",
          instruction: storySetupInstruction(request),
          sourceIds: [],
          engineKind: settings.defaultEngineKind,
          ...(settings.defaultModel
            ? { model: { ...settings.defaultModel } }
            : {}),
        },
        crypto.randomUUID(),
      );
      // A new draft replaces one still waiting for review.
      if (workflow?.previewId && workflow.stage === "awaiting-review")
        void client.changePreviews
          .discard(workflow.previewId, crypto.randomUUID())
          .catch(() => undefined);
      setWorkflow(started);
      setWorkflowId(started.id);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  };

  const adopt = async () => {
    if (!workflow?.previewId) return;
    setBusy(true);
    setNotice(undefined);
    setError(undefined);
    try {
      await client.changePreviews.commit(
        workflow.previewId,
        crypto.randomUUID(),
      );
      setWorkflow(undefined);
      setWorkflowId(undefined);
      setNotice("故事设定已写入下面的项目设定，可以继续手动修改。");
      await props.onCommitted();
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    setBusy(true);
    setNotice(undefined);
    setError(undefined);
    try {
      if (workflow?.previewId && workflow.stage === "awaiting-review")
        await client.changePreviews.discard(
          workflow.previewId,
          crypto.randomUUID(),
        );
      setWorkflow(undefined);
      setWorkflowId(undefined);
      setNotice("已放弃这一版。");
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  };

  const retry = async () => {
    if (!workflow) return;
    setBusy(true);
    setNotice(undefined);
    setError(undefined);
    try {
      const value = await client.creation.action(
        workflow.id,
        "retry",
        crypto.randomUUID(),
      );
      setWorkflow(value);
      setWorkflowId(value.id);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  };

  const failed =
    workflow?.stage === "failed" || workflow?.stage === "interrupted";
  const warnings =
    workflow?.issues.filter((issue) => issue.severity !== "error") ?? [];
  return (
    <section className="dr-novel-planning-guide-draft" aria-label={props.title}>
      <BareButton
        className="dr-novel-planning-guide-step"
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
      >
        <span>
          {props.title}
          <span className="dr-novel-planning-guide-stepState">{props.description}</span>
        </span>
        <span className="dr-novel-planning-guide-hint">{expanded ? "收起" : "开始"}</span>
      </BareButton>
      {expanded && (
        <div className="dr-novel-planning-guide-composer">
          <Textarea
            aria-label={copyText("app/features/novel/StorySetupGenerator.1")}
            className="dr-novel-planning-guide-input"
            value={request}
            rows={3}
            disabled={busy || running}
            placeholder={copyText("app/features/novel/StorySetupGenerator.2")}
            onChange={(event) => setRequest(event.target.value)}
          />
          <div className="dr-novel-planning-guide-composerActions">
            <Button disabled={busy || running} onClick={() => void generate()}>
              {busy && !workflow
                ? "正在开始…"
                : workflow?.stage === "awaiting-review"
                  ? "换一版"
                  : "生成故事设定"}
            </Button>
          </div>
          {workflow && running && (
            <p role="status" className="dr-novel-planning-guide-muted">
              {CREATION_STAGE_LABELS[workflow.stage]}…
            </p>
          )}
          {workflow?.output && workflow.stage === "awaiting-review" && (
            <div className="dr-novel-planning-guide-draft">
              <DraftItems output={workflow.output} setup />
              {warnings.length > 0 && (
                <ul className="dr-novel-planning-guide-warnings" aria-label={copyText("app/features/novel/NovelPlanningGuide.2")}>
                  {warnings.map((issue, index) => (
                    <li key={index}>{issue.message}</li>
                  ))}
                </ul>
              )}
              <div className="dr-novel-planning-guide-actions">
                <Button size="sm" disabled={busy} onClick={() => void adopt()}>
                  {copyText("app/features/novel/StorySetupGenerator.3")}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void discard()}
                >
                  {copyText("app/features/novel/StorySetupGenerator.4")}
                </Button>
                <span className="dr-novel-planning-guide-hint">
                  {copyText("app/features/novel/StorySetupGenerator.5")}
                </span>
              </div>
            </div>
          )}
          {failed && (
            <div className="dr-novel-planning-guide-failed">
              <p role="alert">
                {workflow?.error ?? "AI 没能完成这一版，请重试或换个说法。"}
              </p>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => void retry()}
              >
                {copyText("app/features/novel/NovelPlanningGuide.5")}
              </Button>
            </div>
          )}
          {notice && (
            <p role="status" className="dr-novel-planning-guide-muted">
              {notice}
            </p>
          )}
          {error && (
            <div className="dr-novel-planning-guide-notice" role="alert">
              <p>{error}</p>
              <AiSettingsLink
                actionId="story-setup"
                projectId={projectId}
                returnTo={`/projects/${encodeURIComponent(projectId)}?section=settings`}
                className="dr-novel-planning-guide-link"
              >
                {copyText("app/features/novel/NovelProjectSections.35")}
              </AiSettingsLink>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
