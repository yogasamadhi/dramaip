import { copyText } from "../../copy";
import { useEffect, useRef, useState } from "react";
import { clsx } from "clsx";
import { BareButton, Button, Textarea } from "@dramaip/infra-ui-primitives";
import type { CreationWorkflow } from "@dramaip/contracts/creation";
import type {
  Chapter,
  DomainEntity,
  Project,
} from "@dramaip/contracts/product";
import { useStudio, message as errorText } from "../../studio-shared";
import { AiSettingsLink } from "../../studio-session";
import { CREATION_STAGE_LABELS } from "../creation-workbench";
import {
  ACTIVE_CREATION_STAGES as ACTIVE,
  ALL_PLANNING_STEPS,
  CHAPTER_PLAN_STEP,
  PLANNING_STEPS,
  SETUP_ORDER,
  fieldText,
  importedExcerpt,
  nextPlanningStep,
  planningInstruction,
  planningProgress,
  readPlanningMessages,
  savePlanningMessages,
  type PlanningMessage,
  type PlanningStep,
  type PlanningStepKey,
} from "./novel-planning";
import { useImportedChapterMemory } from "./imported-memory";
import "./NovelPlanningGuide.css";

/** The items of an AI draft as titled field lists. */
export function DraftItems(props: {
  output: NonNullable<CreationWorkflow["output"]>;
  setup?: boolean;
}) {
  return (
    <div className="dr-novel-planning-guide-items">
      {props.output.items.map((entry) => {
        const fields = Object.entries(entry.data).filter(
          ([key, value]) =>
            fieldText(value).trim() &&
            !["sourceWorkflowId", "大纲层级"].includes(key),
        );
        if (props.setup)
          fields.sort(
            ([a], [b]) =>
              (SETUP_ORDER.indexOf(a) + 1 || 99) -
              (SETUP_ORDER.indexOf(b) + 1 || 99),
          );
        return (
          <article key={entry.ref} className="dr-novel-planning-guide-item">
            <h4 className="dr-novel-planning-guide-itemTitle">{entry.title}</h4>
            <dl className="dr-novel-planning-guide-fields">
              {fields.map(([key, value]) => (
                <div key={key} className="dr-novel-planning-guide-field">
                  <dt className="dr-novel-planning-guide-fieldName">{key}</dt>
                  <dd className="dr-novel-planning-guide-fieldValue">{fieldText(value)}</dd>
                </div>
              ))}
            </dl>
          </article>
        );
      })}
    </div>
  );
}

/**
 * The novel's planning conversation: the author says what the story is, and
 * the AI drafts the story setup, the main characters and the book outline in
 * turn. Each draft is saved only when the author adopts it; replying to a
 * draft asks for a revised one. Everything stays editable on its own tab.
 */
export function NovelPlanningGuide(props: {
  project: Project;
  onOpen(section: "chapters" | PlanningStep["section"]): void;
  onProjectChanged(): Promise<void>;
}) {
  const client = useStudio();
  const projectId = props.project.id;
  const [messages, setMessages] = useState<PlanningMessage[]>(() =>
    readPlanningMessages(projectId),
  );
  const [workflows, setWorkflows] = useState<Record<string, CreationWorkflow>>(
    {},
  );
  const [characters, setCharacters] = useState<DomainEntity[]>();
  const [outlines, setOutlines] = useState<DomainEntity[]>();
  // Chapters that already hold text (an imported book) are the source the
  // planning drafts are extracted from.
  const [imported, setImported] = useState<Chapter[]>([]);
  const [chosen, setChosen] = useState<PlanningStepKey>();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const logRef = useRef<HTMLDivElement>(null);

  const loadMaterials = async () => {
    const [characterItems, outlineItems, chapterItems] = await Promise.all([
      client.resources.list("characters", projectId),
      client.resources.list("outlines", projectId),
      client.chapters.list(projectId).catch(() => []),
    ]);
    setCharacters(characterItems);
    setOutlines(outlineItems);
    setImported(chapterItems.filter((chapter) => chapter.content.trim()));
  };
  useEffect(() => {
    void loadMaterials().catch((cause) => setNotice(errorText(cause)));
  }, [client, projectId]);
  useEffect(() => savePlanningMessages(projectId, messages), [messages]);
  // Once the author asks to break an imported book down, its chapters also
  // get their story memory recorded in the background, a few at a time.
  const [memoryRequested, setMemoryRequested] = useState(false);
  useImportedChapterMemory(client, projectId, imported, memoryRequested);

  // Read every draft the conversation refers to, and follow running ones.
  const ids = messages
    .map((item) => item.workflowId)
    .filter((id): id is string => Boolean(id));
  const pending = ids.filter((id) => {
    const value = workflows[id];
    return !value || ACTIVE.has(value.stage);
  });
  useEffect(() => {
    if (!pending.length) return;
    let stopped = false;
    const read = async () => {
      const read = await Promise.all(
        pending.map((id) => client.creation.get(id).catch(() => undefined)),
      );
      if (stopped) return;
      setWorkflows((current) => {
        const next = { ...current };
        for (const value of read) if (value) next[value.id] = value;
        return next;
      });
    };
    void read();
    const timer = window.setInterval(() => void read(), 1500);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [client, pending.join(",")]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [messages.length, Object.keys(workflows).length]);

  const loaded = characters !== undefined && outlines !== undefined;
  const done = planningProgress({
    project: props.project,
    characters: characters ?? [],
    outlines: outlines ?? [],
  });
  const next = nextPlanningStep(done);
  const step =
    ALL_PLANNING_STEPS.find((item) => item.key === chosen) ?? next ?? undefined;
  const stepMessages = (key: PlanningStepKey) =>
    messages.filter((item) => item.step === key);
  const lastDraft = (key: PlanningStepKey) => {
    const id = stepMessages(key)
      .map((item) => item.workflowId)
      .filter(Boolean)
      .at(-1);
    return id ? workflows[id] : undefined;
  };
  const running = ids.some((id) => {
    const value = workflows[id];
    return !value || ACTIVE.has(value.stage);
  });

  const say = (line: Omit<PlanningMessage, "id">) =>
    setMessages((current) => [
      ...current,
      { ...line, id: crypto.randomUUID() },
    ]);

  /** Ask the AI for a draft of `target`, optionally revising the last one. */
  const draft = async (target: PlanningStep, feedback?: string) => {
    setBusy(true);
    setNotice(undefined);
    try {
      const previous = lastDraft(target.key);
      const revising =
        previous?.output && previous.stage !== "applied" ? previous : undefined;
      const authorLines = [
        ...stepMessages(target.key)
          .filter((item) => item.role === "author")
          .map((item) => item.text),
        ...(feedback && !revising ? [feedback] : []),
      ];
      const settings = await client.agentEngines.getProjectSettings(projectId);
      const workflow = await client.creation.start(
        {
          projectId,
          operation: target.operation,
          instruction: planningInstruction({
            step: target,
            authorLines,
            ...(revising
              ? { previous: revising.output, feedback: feedback ?? "" }
              : {}),
            ...(imported.length ? { source: importedExcerpt(imported) } : {}),
          }),
          sourceIds: [],
          engineKind: settings.defaultEngineKind,
          ...(settings.defaultModel
            ? { model: { ...settings.defaultModel } }
            : {}),
        },
        crypto.randomUUID(),
      );
      // An unadopted earlier draft is replaced, so it does not wait for review.
      if (revising?.previewId && revising.stage === "awaiting-review")
        void client.changePreviews
          .discard(revising.previewId, crypto.randomUUID())
          .catch(() => undefined);
      setWorkflows((current) => ({ ...current, [workflow.id]: workflow }));
      say({
        role: "ai",
        step: target.key,
        text: revising
          ? `好的，按你的意见修改${target.label}。`
          : `正在整理${target.label}…`,
        workflowId: workflow.id,
      });
    } catch (cause) {
      setNotice(errorText(cause));
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    const line = text.trim();
    if (!line || !step || busy || running) return;
    setText("");
    say({ role: "author", step: step.key, text: line });
    await draft(step, line);
  };

  const adopt = async (target: PlanningStep, workflow: CreationWorkflow) => {
    if (!workflow.previewId) return;
    setBusy(true);
    setNotice(undefined);
    try {
      await client.changePreviews.commit(
        workflow.previewId,
        crypto.randomUUID(),
      );
      setWorkflows((current) => ({
        ...current,
        [workflow.id]: { ...workflow, stage: "applied" },
      }));
      await Promise.all([props.onProjectChanged(), loadMaterials()]);
      setChosen(undefined);
      const at = PLANNING_STEPS.findIndex((item) => item.key === target.key);
      const after = at < 0 ? undefined : PLANNING_STEPS[at + 1];
      say({
        role: "ai",
        step: target.key,
        text: `${target.label}已保存，可以随时在「${
          target.section === "settings"
            ? "设定"
            : target.section === "characters"
              ? "人物"
              : "大纲"
        }」里修改。`,
      });
      if (after && !done[after.key] && !lastDraft(after.key))
        say({ role: "ai", step: after.key, text: after.ask });
    } catch (cause) {
      setNotice(errorText(cause));
    } finally {
      setBusy(false);
    }
  };

  const retry = async (workflow: CreationWorkflow) => {
    setBusy(true);
    setNotice(undefined);
    try {
      const value = await client.creation.action(
        workflow.id,
        "retry",
        crypto.randomUUID(),
      );
      setWorkflows((current) => ({ ...current, [value.id]: value }));
      setMessages((current) =>
        current.map((item) =>
          item.workflowId === workflow.id
            ? { ...item, workflowId: value.id }
            : item,
        ),
      );
    } catch (cause) {
      setNotice(errorText(cause));
    } finally {
      setBusy(false);
    }
  };

  /** Drafts every unfinished planning step from the imported chapters. */
  const breakdown = async () => {
    setMemoryRequested(true);
    for (const target of PLANNING_STEPS)
      if (!done[target.key] && !lastDraft(target.key)) await draft(target);
  };

  const latestDraftId = (key: PlanningStepKey) =>
    stepMessages(key)
      .map((item) => item.workflowId)
      .filter(Boolean)
      .at(-1);

  const renderDraft = (item: PlanningMessage) => {
    const target = ALL_PLANNING_STEPS.find((value) => value.key === item.step)!;
    const workflow = item.workflowId ? workflows[item.workflowId] : undefined;
    if (!workflow)
      return (
        <p role="status" className="dr-novel-planning-guide-muted">
          {copyText("app/features/novel/NovelPlanningGuide.1")}
        </p>
      );
    const latest = latestDraftId(item.step) === workflow.id;
    if (ACTIVE.has(workflow.stage))
      return (
        <p role="status" className="dr-novel-planning-guide-muted">
          {CREATION_STAGE_LABELS[workflow.stage]}…
        </p>
      );
    const output = workflow.output;
    const warnings = workflow.issues.filter(
      (issue) => issue.severity !== "error",
    );
    return (
      <div className="dr-novel-planning-guide-draft">
        {output && <DraftItems output={output} setup={item.step === "setup"} />}
        {warnings.length > 0 && (
          <ul className="dr-novel-planning-guide-warnings" aria-label={copyText("app/features/novel/NovelPlanningGuide.2")}>
            {warnings.map((issue, index) => (
              <li key={index}>{issue.message}</li>
            ))}
          </ul>
        )}
        {workflow.stage === "applied" && (
          <p className="dr-novel-planning-guide-adopted">{copyText("app/features/novel/NovelPlanningGuide.3")}</p>
        )}
        {(workflow.stage === "discarded" || workflow.stage === "canceled") && (
          <p className="dr-novel-planning-guide-muted">{copyText("app/features/novel/NovelPlanningGuide.4")}</p>
        )}
        {(workflow.stage === "failed" || workflow.stage === "interrupted") && (
          <div className="dr-novel-planning-guide-failed">
            <p role="alert">
              {workflow.error ?? "AI 没能完成这一版，请重试或换个说法。"}
            </p>
            {latest && (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => void retry(workflow)}
              >
                {copyText("app/features/novel/NovelPlanningGuide.5")}
              </Button>
            )}
          </div>
        )}
        {latest && workflow.stage === "awaiting-review" && (
          <div className="dr-novel-planning-guide-actions">
            <Button
              size="sm"
              disabled={busy || running}
              onClick={() => void adopt(target, workflow)}
            >
              {copyText("app/features/studio-widgets.12")}{target.label}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy || running}
              onClick={() => void draft(target)}
            >
              {copyText("app/features/novel/NovelPlanningGuide.6")}
            </Button>
            <span className="dr-novel-planning-guide-hint">
              {copyText("app/features/novel/NovelPlanningGuide.7")}
            </span>
          </div>
        )}
      </div>
    );
  };

  const allDone = loaded && !next;
  // The conversation opens on the step it starts from: a project whose
  // setup was written by hand starts at the characters.
  const opening = ALL_PLANNING_STEPS.find(
    (item) => item.key === (messages[0]?.step ?? next?.key),
  );
  return (
    <section className="dr-novel-planning-guide-root" aria-label={copyText("app/features/novel/NovelPlanningGuide.8")}>
      <header className="dr-novel-planning-guide-header">
        <div>
          <h2 className="dr-novel-planning-guide-title">{copyText("app/features/novel/NovelPlanningGuide.9")}</h2>
          <p className="dr-novel-planning-guide-subtitle">
            {copyText("app/features/novel/NovelPlanningGuide.10")}
          </p>
        </div>
        <BareButton
          className="dr-novel-planning-guide-skip"
          onClick={() => props.onOpen("chapters")}
        >
          {allDone ? "去写正文" : "跳过，直接写正文"}
        </BareButton>
      </header>
      <ol className="dr-novel-planning-guide-steps" aria-label={copyText("app/features/novel/NovelPlanningGuide.11")}>
        {PLANNING_STEPS.map((item, index) => (
          <li key={item.key}>
            <BareButton
              className={clsx(
                "dr-novel-planning-guide-step",
                done[item.key] && "dr-novel-planning-guide-stepDone",
                step?.key === item.key && "dr-novel-planning-guide-stepCurrent",
              )}
              aria-current={step?.key === item.key ? "step" : undefined}
              disabled={busy || running}
              onClick={() => setChosen(item.key)}
            >
              <span className="dr-novel-planning-guide-stepIndex" aria-hidden="true">
                {done[item.key] ? "✓" : index + 1}
              </span>
              <span>
                {item.label}
                <span className="dr-novel-planning-guide-stepState">
                  {done[item.key] ? "已完成" : loaded ? "未完成" : ""}
                </span>
              </span>
            </BareButton>
          </li>
        ))}
      </ol>
      <div ref={logRef} className="dr-novel-planning-guide-log" role="log" aria-label={copyText("app/features/novel/NovelPlanningGuide.12")}>
        {loaded && opening && (
          <div className="dr-novel-planning-guide-ai">
            <p className="dr-novel-planning-guide-bubble">
              {opening.key === "setup" || messages.length
                ? opening.ask
                : `已有的资料我都会参考。${opening.ask.slice(opening.ask.indexOf("。") + 1)}`}
            </p>
          </div>
        )}
        {loaded && imported.length > 0 && !allDone && !messages.length && (
          <div className="dr-novel-planning-guide-ai">
            <p className="dr-novel-planning-guide-bubble">
              {`已导入 ${imported.length} 章正文。AI 可以直接从原文整理出故事设定、主要人物和全书大纲，你逐项确认后保存。`}
            </p>
            <div className="dr-novel-planning-guide-actions">
              <Button
                size="sm"
                disabled={busy || running}
                onClick={() => void breakdown()}
              >
                {`从已导入的 ${imported.length} 章整理设定、人物和大纲`}
              </Button>
            </div>
          </div>
        )}
        {messages.map((item) => (
          <div
            key={item.id}
            className={item.role === "author" ? "dr-novel-planning-guide-author" : "dr-novel-planning-guide-ai"}
          >
            <p className="dr-novel-planning-guide-bubble">{item.text}</p>
            {item.workflowId && renderDraft(item)}
          </div>
        ))}
        {chosen && done[chosen] && (
          <div className="dr-novel-planning-guide-ai">
            <p className="dr-novel-planning-guide-bubble">
              {`想重新做${step?.label}吗？说说要怎么改，或者直接点「${step?.action}」。新的一版采用后会加到现有资料里，旧的可以在对应页面删除。`}
            </p>
          </div>
        )}
        {allDone && !chosen && (
          <div className="dr-novel-planning-guide-ai">
            <p className="dr-novel-planning-guide-bubble">
              {done["chapter-plan"]
                ? "构思完成！设定、人物、大纲和章节大纲都已保存，写每一章时 AI 会按对应的章节大纲来写。现在可以开始写第一章了。"
                : "构思完成！设定、人物和大纲都已保存，后面写每一章时 AI 都会参考它们。现在可以开始写第一章了，也可以先把前 10 章的章节大纲排出来。"}
            </p>
            <div className="dr-novel-planning-guide-actions">
              <Button size="sm" onClick={() => props.onOpen("chapters")}>
                {copyText("app/features/novel/NovelPlanningGuide.13")}
              </Button>
              {!done["chapter-plan"] && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy || running}
                  onClick={() => {
                    setChosen(CHAPTER_PLAN_STEP.key);
                    say({
                      role: "ai",
                      step: CHAPTER_PLAN_STEP.key,
                      text: CHAPTER_PLAN_STEP.ask,
                    });
                    void draft(CHAPTER_PLAN_STEP);
                  }}
                >
                  {copyText("app/features/novel/NovelPlanningGuide.14")}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
      {notice && (
        <div className="dr-novel-planning-guide-notice" role="alert">
          <p>{notice}</p>
          <AiSettingsLink
            actionId="novel-planning"
            projectId={projectId}
            returnTo={`/projects/${encodeURIComponent(projectId)}?section=plan`}
            className="dr-novel-planning-guide-link"
          >
            {copyText("app/features/novel/NovelProjectSections.35")}
          </AiSettingsLink>
        </div>
      )}
      {step && (
        <div className="dr-novel-planning-guide-composer">
          <Textarea
            aria-label={copyText("app/features/novel/NovelPlanningGuide.15")}
            className="dr-novel-planning-guide-input"
            value={text}
            rows={3}
            disabled={busy}
            placeholder={
              step.key === "setup"
                ? "例如：现代都市，一个被裁员的程序员意外继承了一家快倒闭的旧书店……"
                : `对${step.label}有什么要求？也可以不填，直接点「${step.action}」。`
            }
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                (event.metaKey || event.ctrlKey) &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                void send();
              }
            }}
          />
          <div className="dr-novel-planning-guide-composerActions">
            <span className="dr-novel-planning-guide-hint">{copyText("app/features/novel/NovelPlanningGuide.16")}</span>
            {step.key !== "setup" && !text.trim() ? (
              <Button
                disabled={busy || running || !loaded}
                onClick={() => void draft(step)}
              >
                {busy ? "正在开始…" : step.action}
              </Button>
            ) : (
              <Button
                disabled={busy || running || !text.trim()}
                onClick={() => void send()}
              >
                {busy ? "正在开始…" : "发送"}
              </Button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
