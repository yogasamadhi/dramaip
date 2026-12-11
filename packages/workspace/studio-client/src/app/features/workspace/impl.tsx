import type {
  DomainEntity,
  Project,
  ProjectDerivationPreview,
  ProjectMode,
  ProjectPackagePreview,
  StoryBibleChangeSet,
} from "@dramaip/contracts/product";
import type { SourceImportPreview } from "@dramaip/contracts/workspace";
import {
  BareButton,
  Button,
  DropdownMenu,
  EmptyState,
  IconButton,
  InlineNotice,
  Input,
  Select,
  Textarea,
  showToast,
  textConfirmDialog,
} from "@dramaip/infra-ui-primitives";
import { confirmDialog } from "../../controls";
import {
  IconRightUpOutlineRegular as ArrowUpRight,
  IconBookOutlineRegular as BookOpenText,
  IconEllipsisOutlineRegular as MoreHorizontal,
  IconPlusOutlineRegular as Plus,
  IconSparkleRegular as Sparkles,
} from "@dramaip/infra-ui-primitives";
import { useQuery, useQueryClient } from "../../query";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "../../router";
import {
  deriveProjectCockpit,
  usesNovelWorkflow,
  usesAdaptationWorkflow,
} from "../../project-cockpit";
import { loadNovelCockpitEvidence } from "../../novel-cockpit-evidence";
import { loadAdaptationCockpitEvidence } from "../../adaptation-cockpit-evidence";
import { loadDirectScriptCockpitEvidence } from "../../direct-script-cockpit-evidence";
import { projectProgressReadiness } from "../../project-progress-readiness";
import { NativeScriptIntakePanel } from "./NativeScriptIntakePanel";
import {
  creationDraftWorthRestoring,
  explicitCreationGoal,
  prepareProjectCreationAttempt,
  projectInputForNativeCreation,
} from "../../project-create-binding";
import type { NativeScriptIntakeBinding } from "../../native-script-intake";
import {
  initializeProjectMaterials,
  scriptWorkspacePath,
  ProjectInitializationError,
} from "../../project-creation-coordinator";
import {
  PROJECT_GENRE_CHOICES,
  PROJECT_GENRE_GROUPS,
} from "../../project-genres";
import {
  positiveInteger,
  isDirectScriptProject,
  PROJECT_QUICK_START_OPTIONS,
  PROJECT_SOURCE_OPTIONS,
  projectQuickStart,
  quickStartProjectTitle,
  type ProjectQuickStartKind,
  projectModeBrief,
  projectModeConfigFromDraft,
  projectInputFromBrief,
  recommendedProjectMode,
  type ProductionBriefDraft,
  type ProjectCreationSource,
} from "../../project-intake";
import {
  buildStoryBibleSidecar,
  type StoryBibleContext,
} from "../../story-bible-sidecar";
import {
  EditableProject,
  RecoveryNotice,
  TASK_STATUS_LABELS,
  WorkspaceIntro,
  message,
  useStudio,
} from "../../studio-shared";
import {
  createCreationDraft,
  useStudioSession,
  type CreationDraftV1,
} from "../../studio-session";
import {
  freezeSourceImportAttempt,
  checkSourceImportRecovery,
  restoredSourceImportDraft,
} from "../../source-import-binding";
import { NovelStoryPresetPicker } from "../novel/NovelStoryPresetPicker";
import {
  applyNovelStoryPresetToBrief,
  novelStoryPreset,
  projectInputFromStoryPreset,
  type NovelStoryPresetId,
} from "../novel/story-presets";
import { recordPayload } from "../studio-widgets";
import "./impl.css";
import { copyText } from "../../copy";
import { clsx } from "clsx";
export function ProjectPackageImportPanel(props: {
  onImported(project: Project): void;
}) {
  const client = useStudio();
  const [fileName, setFileName] = useState<string>();
  const [preview, setPreview] = useState<ProjectPackagePreview>();
  const [title, setTitle] = useState("");
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState<string>();
  const choose = async () => {
    setNotice(undefined);
    const selected = await client.host.pickFiles({
      multiple: false,
      extensions: ["json"],
    });
    const file = selected?.[0];
    if (!file) return;
    setWorking(true);
    try {
      if (preview)
        await client.projectPackages.discard(preview.id).catch(() => undefined);
      const next = await client.projectPackages.preview({
        capabilityToken: file.grantId,
      });
      setFileName(file.displayName);
      setPreview(next);
      setTitle(next.projectTitle);
    } catch (cause) {
      setPreview(undefined);
      setNotice(message(cause));
    } finally {
      setWorking(false);
    }
  };
  const discard = async () => {
    if (preview)
      await client.projectPackages.discard(preview.id).catch(() => undefined);
    setPreview(undefined);
    setFileName(undefined);
    setTitle("");
    setNotice(undefined);
  };
  const commit = async () => {
    if (!preview || !title.trim()) return;
    setWorking(true);
    setNotice(undefined);
    try {
      const result = await client.projectPackages.commit(preview.id, {
        title: title.trim(),
      });
      props.onImported(result.project);
      setNotice(
        `已导入「${result.project.title}」，包含 ${result.chaptersCreated} 个章节和 ${result.resourcesCreated} 项资料。`,
      );
      setPreview(undefined);
      setFileName(undefined);
      setTitle("");
    } catch (cause) {
      setNotice(message(cause));
    } finally {
      setWorking(false);
    }
  };
  return (
    <section className="dr-impl-9342c3-c1 studio-card">
      <div className="dr-impl-9342c3-c2">
        <div>
          <h2 className="dr-impl-9342c3-c3">
            {copyText("app/features/workspace/impl.1")}
          </h2>
          <p className="dr-impl-9342c3-c4">
            {copyText("app/features/workspace/impl.2")}
          </p>
        </div>
        <BareButton
          className="dr-impl-9342c3-c5"
          disabled={working}
          onClick={() => void choose()}
        >
          {working ? "正在读取…" : "选择项目包"}
        </BareButton>
      </div>
      {preview && (
        <div className="dr-impl-9342c3-c6">
          <p className="dr-impl-9342c3-c7">
            {copyText("app/features/workspace/impl.3")}
            {fileName ?? preview.sourceName}
          </p>
          <div className="dr-impl-9342c3-c8">
            <p>
              {copyText("app/features/workspace/impl.4")}
              {preview.projectTitle}
            </p>
            <p>
              {copyText("app/features/workspace/impl.5")}
              {preview.chapterCount}
            </p>
            <p>
              {copyText("app/features/workspace/impl.6")}
              {preview.resourceCount}
            </p>
          </div>
          <label className="dr-impl-9342c3-c9">
            {copyText("app/features/workspace/impl.7")}
            <input
              className="dr-impl-9342c3-c10"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          {preview.warnings.map((warning) => (
            <p key={warning} className="dr-impl-9342c3-c11">
              {copyText("app/features/workspace/impl.8")}
              {warning}
            </p>
          ))}
          <div className="dr-impl-9342c3-c12">
            <BareButton
              className="dr-impl-9342c3-c13"
              disabled={working}
              onClick={() => void discard()}
            >
              {copyText("app/features/workspace/impl.9")}
            </BareButton>
            <BareButton
              className="dr-impl-9342c3-c14"
              disabled={working || !title.trim()}
              onClick={() => void commit()}
            >
              {working ? "正在导入…" : "确认创建新项目"}
            </BareButton>
          </div>
        </div>
      )}
      {notice && <p className="dr-impl-9342c3-c15">{notice}</p>}
    </section>
  );
}

function projectModeLabel(mode: ProjectMode): string {
  return {
    series_longform: copyText("app/features/workspace/impl.160"),
    single_season: copyText("app/features/workspace/impl.161"),
    personal_theater: copyText("app/features/workspace/impl.162"),
    creator_channel: copyText("app/features/workspace/impl.163"),
  }[mode];
}

type PendingSourceImport = {
  importId: string;
  preview: SourceImportPreview;
  expiresAt: string;
  rightsConfirmed: boolean;
};

function ProjectlessSourceImportEditor(props: {
  value?: PendingSourceImport;
  disabled?: boolean;
  onChange(value: PendingSourceImport | undefined): void;
  onSuggestedTitle(title: string): void;
}) {
  const client = useStudio();
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [selectedChapter, setSelectedChapter] = useState(0);
  const choose = async () => {
    setWorking(true);
    setNotice(undefined);
    try {
      const files = await client.host.pickFiles({
        multiple: false,
        extensions: ["txt", "md", "markdown", "docx", "epub", "json"],
      });
      const file = files?.[0];
      if (!file) return;
      if (props.value) await client.sourceImports.discard(props.value.importId);
      const result = await client.sourceImports.preview({
        capabilityToken: file.grantId,
      });
      props.onChange({
        importId: result.importId,
        preview: result.preview,
        expiresAt: result.expiresAt,
        rightsConfirmed: false,
      });
      props.onSuggestedTitle(result.preview.title);
      setSelectedChapter(0);
    } catch (cause) {
      setNotice(message(cause));
    } finally {
      setWorking(false);
    }
  };
  const updateChapter = (
    patch: Partial<
      Pick<SourceImportPreview["chapters"][number], "title" | "content">
    >,
  ) => {
    const current = props.value;
    if (!current || !current.preview.chapters[selectedChapter]) return;
    const chapters = current.preview.chapters.map((chapter, index) => {
      if (index !== selectedChapter) return chapter;
      const content = patch.content ?? chapter.content;
      return {
        ...chapter,
        ...patch,
        content,
        wordCount: [...content.replace(/\s/gu, "")].length,
      };
    });
    props.onChange({
      ...current,
      preview: { ...current.preview, chapters },
    });
  };
  const addChapter = () => {
    const current = props.value;
    if (!current) return;
    const chapters = [
      ...current.preview.chapters,
      {
        key: `manual-${crypto.randomUUID()}`,
        title: `第${current.preview.chapters.length + 1}章`,
        content: "",
        orderIndex: current.preview.chapters.length,
        wordCount: 0,
      },
    ];
    props.onChange({
      ...current,
      preview: { ...current.preview, chapters },
    });
    setSelectedChapter(chapters.length - 1);
  };
  const removeChapter = () => {
    const current = props.value;
    if (!current || current.preview.chapters.length <= 1) return;
    const chapters = current.preview.chapters
      .filter((_, index) => index !== selectedChapter)
      .map((chapter, index) => ({ ...chapter, orderIndex: index }));
    props.onChange({
      ...current,
      preview: { ...current.preview, chapters },
    });
    setSelectedChapter(Math.max(0, selectedChapter - 1));
  };
  const splitChapter = () => {
    const current = props.value;
    const chapter = current?.preview.chapters[selectedChapter];
    if (!current || !chapter?.content.trim()) {
      setNotice(copyText("app/features/workspace/impl.168"));
      return;
    }
    const midpoint = Math.floor(chapter.content.length / 2);
    const followingBreak = chapter.content.indexOf("\n\n", midpoint);
    const precedingBreak = chapter.content.lastIndexOf("\n\n", midpoint);
    const splitAt =
      followingBreak >= 0
        ? followingBreak
        : precedingBreak > 0
          ? precedingBreak
          : midpoint;
    if (splitAt <= 0 || splitAt >= chapter.content.length) {
      setNotice(copyText("app/features/workspace/impl.169"));
      return;
    }
    const before = chapter.content.slice(0, splitAt).trim();
    const after = chapter.content.slice(splitAt).trim();
    const chapters = [...current.preview.chapters];
    chapters.splice(
      selectedChapter,
      1,
      {
        ...chapter,
        content: before,
        wordCount: [...before.replace(/\s/gu, "")].length,
      },
      {
        ...chapter,
        key: `split-${crypto.randomUUID()}`,
        title: `${chapter.title}（续）`,
        content: after,
        wordCount: [...after.replace(/\s/gu, "")].length,
      },
    );
    props.onChange({
      ...current,
      preview: {
        ...current.preview,
        chapters: chapters.map((item, index) => ({
          ...item,
          orderIndex: index,
        })),
      },
    });
    setSelectedChapter(selectedChapter + 1);
    setNotice(undefined);
  };
  const preview = props.value?.preview;
  return (
    <section className="dr-impl-9342c3-c16">
      <div className="dr-impl-9342c3-c17">
        <div>
          <p className="dr-impl-9342c3-c7">
            {copyText("app/features/workspace/impl.10")}
          </p>
          <p className="dr-impl-9342c3-c18">
            {copyText("app/features/workspace/impl.11")}
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          disabled={props.disabled || working}
          onClick={() => void choose()}
        >
          {working ? copyText("app/features/workspace/impl.170") : preview ? copyText("app/features/workspace/impl.171") : copyText("app/features/workspace/impl.172")}
        </Button>
      </div>
      {preview && props.value && (
        <div className="dr-impl-9342c3-c19">
          <div className="dr-impl-9342c3-c20">
            <span className="dr-impl-9342c3-c21">{preview.fileName}</span>
            <span className="dr-impl-9342c3-c22">
              {sourceTypeLabel(preview.sourceType)}
            </span>
            <span className="dr-impl-9342c3-c23">
              {preview.contentKind === "script"
                ? copyText("app/features/workspace/impl.211", {p1: preview.episodes.length, p2: preview.episodes.reduce((sum, episode) => sum + episode.scenes.length, 0)})
                : copyText("app/features/workspace/impl.212", {p1: preview.chapters.length, p2: preview.charCount.toLocaleString("zh-CN")})}
            </span>
          </div>
          {preview.contentKind === "script" ? (
            <div className="dr-impl-9342c3-c24">
              {preview.episodes.map((episode) => (
                <div key={episode.key} className="dr-impl-9342c3-c25">
                  <p className="dr-impl-9342c3-c21">
                    {copyText("app/features/workspace/impl.12")}
                    {episode.episodeNumber}
                    {copyText("app/features/workspace/impl.13")}
                    {episode.title}
                  </p>
                  <p className="dr-impl-9342c3-c18">
                    {episode.scenes.length}
                    {copyText("app/features/workspace/impl.14")}
                    {episode.content.length}{" "}
                    {copyText("app/features/workspace/impl.15")}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="dr-impl-9342c3-c26">
              <div className="dr-impl-9342c3-c27">
                {preview.chapters.map((chapter, index) => (
                  <BareButton
                    key={chapter.key}
                    className={clsx(
                      "dr-impl-9342c3-c28",
                      index === selectedChapter ? "dr-impl-9342c3-k1" : "dr-impl-9342c3-k2",
                    )}
                    onClick={() => setSelectedChapter(index)}
                  >
                    {chapter.title}
                  </BareButton>
                ))}
                <Button
                  className="dr-impl-9342c3-c29"
                  size="sm"
                  variant="secondary"
                  disabled={props.disabled || working}
                  onClick={addChapter}
                >
                  {copyText("app/features/workspace/impl.16")}
                </Button>
              </div>
              {preview.chapters[selectedChapter] && (
                <div className="dr-impl-9342c3-c30">
                  <div className="dr-impl-9342c3-c31">
                    <Input
                      aria-label={copyText("app/features/workspace/impl.17")}
                      disabled={props.disabled || working}
                      value={preview.chapters[selectedChapter].title}
                      onChange={(event) =>
                        updateChapter({ title: event.target.value })
                      }
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={splitChapter}
                      disabled={props.disabled || working}
                    >
                      {copyText("app/features/workspace/impl.18")}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={
                        preview.chapters.length <= 1 ||
                        props.disabled ||
                        working
                      }
                      onClick={removeChapter}
                    >
                      {copyText("app/features/workspace/impl.19")}
                    </Button>
                  </div>
                  <Textarea
                    className="dr-impl-9342c3-c32"
                    aria-label={copyText("app/features/workspace/impl.20")}
                    disabled={props.disabled || working}
                    value={preview.chapters[selectedChapter].content}
                    onChange={(event) =>
                      updateChapter({ content: event.target.value })
                    }
                  />
                </div>
              )}
            </div>
          )}
          <label className="dr-impl-9342c3-c33">
            <input
              className="dr-impl-9342c3-c34"
              type="checkbox"
              checked={props.value.rightsConfirmed}
              disabled={props.disabled || working}
              onChange={(event) =>
                props.onChange({
                  ...props.value!,
                  rightsConfirmed: event.target.checked,
                })
              }
            />
            {copyText("app/features/workspace/impl.21")}
          </label>
          <p className="dr-impl-9342c3-c23">
            {copyText("app/features/workspace/impl.22")}{" "}
            {new Date(props.value.expiresAt).toLocaleTimeString("zh-CN")}
            {copyText("app/features/workspace/impl.23")}
          </p>
        </div>
      )}
      {notice && <InlineNotice tone="danger">{notice}</InlineNotice>}
    </section>
  );
}

function projectModeNextStep(project: Project): string {
  if (project.lifecycleStatus === "initializing") return "正在初始化…";
  switch (project.mode) {
    case "series_longform":
      return "建立母本与第 1 卷 →";
    case "single_season":
      if (isDirectScriptProject(project))
        return project.modeConfig.mode === "single_season" &&
          project.modeConfig.entryPath === "inspiration"
          ? "创作与审阅本集剧本 →"
          : "检查已有剧本 →";
      return "完成季纲与首集 →";
    case "personal_theater":
      return "建立人物肖像授权 →";
    case "creator_channel":
      return "创建账号定位与首个选题 →";
  }
}

type ProjectStartOption = {
  source: ProjectCreationSource;
  title: string;
  description: string;
  outcome: string;
  recommended?: boolean;
};

function projectStartOptions(mode: ProjectMode): readonly ProjectStartOption[] {
  if (mode === "series_longform")
    return [
      {
        source: "inspiration",
        title: "从灵感开始",
        description: "先建立长篇小说和第一章，再逐步完善人物、卷纲与故事记忆。",
        outcome: "创建后进入母本写作",
        recommended: true,
      },
      {
        source: "source-import",
        title: "导入小说母本",
        description: "导入你拥有权利的小说或 IP，确认预览后再写入项目。",
        outcome: "创建后进入原著导入预览",
      },
    ];
  if (mode === "single_season")
    return [
      {
        source: "inspiration",
        title: "从创意开始",
        description: "从一个精简故事开始，建立故事、人物、季纲和第一集。",
        outcome: "创建后进入单季故事规划",
        recommended: true,
      },
      {
        source: "source-import",
        title: "导入小说 / IP",
        description: "导入已授权小说或 IP，预览确认后开始单季改编。",
        outcome: "确认预览后才创建项目",
      },
      {
        source: "script",
        title: "使用已有剧本",
        description: "粘贴首集剧本草稿，或预览并导入结构化剧本 JSON。",
        outcome: "创建后进入首集剧本",
      },
    ];
  if (mode === "personal_theater")
    return [
      {
        source: "inspiration",
        title: "从故事模板开始",
        description: "创建一集五分钟的小故事，再添加本人或已授权亲友角色。",
        outcome: "创建后先管理人物与授权",
        recommended: true,
      },
      {
        source: "script",
        title: "自由描述故事",
        description: "直接写下想拍的故事，保存为第一集故事草稿。",
        outcome: "创建后进入人物授权与故事草稿",
      },
    ];
  return [
    {
      source: "inspiration",
      title: "从一个主题开始",
      description: "确定持续主题和账号定位，再建立栏目、选题与资料库。",
      outcome: "创建后进入内容与研究工作台",
      recommended: true,
    },
  ];
}

function projectCreateLabel(mode: ProjectMode): string {
  return {
    series_longform: copyText("app/features/workspace/impl.164"),
    single_season: copyText("app/features/workspace/impl.165"),
    personal_theater: copyText("app/features/workspace/impl.166"),
    creator_channel: copyText("app/features/workspace/impl.167"),
  }[mode];
}

function ProjectHomeContinueCard(props: { project: Project }) {
  const client = useStudio();
  const session = useStudioSession();
  const chapterRead = useQuery({
    queryKey: ["chapters", props.project.id],
    queryFn: () => client.chapters.list(props.project.id),
    staleTime: 0,
    refetchOnMount: "always",
  });
  const graphRead = useQuery({
    queryKey: ["production-graph", props.project.id],
    queryFn: () => client.production.graph(props.project.id),
    staleTime: 0,
    refetchOnMount: "always",
  });
  const taskRead = useQuery({
    queryKey: ["tasks"],
    queryFn: client.tasks.list,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const { data: chapters = [] } = chapterRead;
  const { data: graph } = graphRead;
  const { data: tasks = [] } = taskRead;
  const novelOnly = Boolean(graph && usesNovelWorkflow(props.project, graph));
  const adaptationOnly = Boolean(
    graph && usesAdaptationWorkflow(props.project, graph),
  );
  const directOnly = isDirectScriptProject(props.project);
  const novelEvidence = useQuery({
    queryKey: ["novel-cockpit-evidence", props.project.id],
    queryFn: () => loadNovelCockpitEvidence(client, props.project.id),
    enabled: novelOnly,
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 5000,
  });
  const adaptationEvidence = useQuery({
    queryKey: ["adaptation-cockpit-evidence", props.project.id],
    queryFn: () => loadAdaptationCockpitEvidence(client, props.project.id),
    enabled: adaptationOnly,
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 5000,
  });
  const directEvidence = useQuery({
    queryKey: ["direct-script-cockpit-evidence", props.project.id],
    queryFn: () => loadDirectScriptCockpitEvidence(client, props.project.id),
    enabled: directOnly,
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 5000,
  });
  const readiness = projectProgressReadiness([
    graphRead,
    taskRead,
    ...(!directOnly && !adaptationOnly ? [chapterRead] : []),
    ...(novelOnly ? [novelEvidence] : []),
    ...(adaptationOnly ? [adaptationEvidence] : []),
    ...(directOnly ? [directEvidence] : []),
  ]);
  if (readiness.state === "failed")
    return (
      <section
        aria-label={copyText("app/features/workspace/impl.24")}
        className="dr-impl-9342c3-c35"
      >
        <p className="dr-impl-9342c3-c36">
          {copyText("app/features/workspace/impl.24")}
        </p>
        <h2 className="dr-impl-9342c3-c37">{props.project.title}</h2>
        <p role="alert" className="dr-impl-9342c3-c38">
          {copyText("app/features/workspace/impl.25")}
          {message(readiness.error)}
        </p>
        <p className="dr-impl-9342c3-c39">
          {copyText("app/features/workspace/impl.26")}
        </p>
        <Button asChild className="dr-impl-9342c3-c40" variant="secondary">
          <Link to={`/projects/${encodeURIComponent(props.project.id)}`}>
            {copyText("app/features/workspace/impl.27")}
          </Link>
        </Button>
      </section>
    );
  if (!graph || readiness.state === "loading")
    return (
      <section
        aria-label={copyText("app/features/workspace/impl.24")}
        className="dr-impl-9342c3-c35"
      >
        <p className="dr-impl-9342c3-c36">
          {copyText("app/features/workspace/impl.24")}
        </p>
        <h2 className="dr-impl-9342c3-c37">{props.project.title}</h2>
        <p className="dr-impl-9342c3-c39">
          {copyText("app/features/workspace/impl.28")}
        </p>
      </section>
    );
  const cockpit = deriveProjectCockpit({
    project: props.project,
    chapters,
    graph,
    tasks,
    novel: novelEvidence.error ? undefined : novelEvidence.data,
    adaptation: adaptationEvidence.error ? undefined : adaptationEvidence.data,
    direct: directEvidence.error ? undefined : directEvidence.data,
  });
  const lastRoute = session.lastProjectRoute(props.project.id);
  return (
    <section
      aria-label={copyText("app/features/workspace/impl.24")}
      className={clsx("dr-impl-9342c3-c41", "dr-impl-9342c3-continueCard")}
    >
      <div className="dr-impl-9342c3-c42">
        <div>
          <p className={clsx("dr-impl-9342c3-c36", "dr-impl-9342c3-heroKicker")}>
            <Sparkles aria-hidden="true" className="dr-impl-9342c3-actionIcon" />
            {copyText("app/features/workspace/impl.24")}
          </p>
          <h2 className="dr-impl-9342c3-c43">{props.project.title}</h2>
          <p className="dr-impl-9342c3-c39">
            {cockpit.statusLabel} · {cockpit.recentResult}
          </p>
        </div>
        <span className="dr-impl-9342c3-c44">
          {cockpit.blockers.length ? "需要补充资料" : "可以继续"}
        </span>
      </div>
      {cockpit.blockers.length > 0 && (
        <p className="dr-impl-9342c3-c45">{cockpit.blockers.join("；")}</p>
      )}
      {novelEvidence.error && (
        <p role="status" className="dr-impl-9342c3-c46">
          {copyText("app/features/workspace/impl.29")}
          {message(novelEvidence.error)}
          {copyText("app/features/workspace/impl.30")}
        </p>
      )}
      {adaptationEvidence.error && (
        <p role="status" className="dr-impl-9342c3-c46">
          {copyText("app/features/workspace/impl.31")}
          {message(adaptationEvidence.error)}
          {copyText("app/features/workspace/impl.32")}
        </p>
      )}
      <div className="dr-impl-9342c3-c47">
        <Button asChild variant="primary">
          <Link to={cockpit.primaryAction.to}>
            {cockpit.primaryAction.label}
            <ArrowUpRight aria-hidden="true" className="dr-impl-9342c3-actionIcon" />
          </Link>
        </Button>
        {lastRoute && lastRoute !== cockpit.primaryAction.to && (
          <Button asChild variant="secondary">
            <Link to={lastRoute}>
              {copyText("app/features/workspace/impl.33")}
            </Link>
          </Button>
        )}
      </div>
      <p className="dr-impl-9342c3-c48">{cockpit.primaryAction.description}</p>
    </section>
  );
}

function ProjectHomeTaskSummary(props: { projectId: string }) {
  const client = useStudio();
  const { data } = useQuery({
    queryKey: ["task-worklist-summary", props.projectId],
    queryFn: () =>
      client.tasks.worklist({
        projectId: props.projectId,
        category: "pending-result",
        limit: 3,
      }),
  });
  if (!data || (!data.counts.pendingResult && !data.counts.attention))
    return null;
  return (
    <section className="dr-impl-9342c3-c49">
      <div className="dr-impl-9342c3-c17">
        <div>
          <h2 className="dr-impl-9342c3-c50">
            {copyText("app/features/workspace/impl.35")}
          </h2>
          <p className="dr-impl-9342c3-c4">
            {data.counts.pendingResult}
            {copyText("app/features/workspace/impl.36")}
            {data.counts.attention
              ? ` · ${data.counts.attention} 个任务需要处理`
              : ""}
          </p>
        </div>
        <Button asChild variant="secondary" size="sm">
          <Link to={`/tasks?projectId=${encodeURIComponent(props.projectId)}`}>
            {copyText("app/features/workspace/impl.37")}
          </Link>
        </Button>
      </div>
    </section>
  );
}

export function ProjectHome() {
  const client = useStudio();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const session = useStudioSession();
  // Only a draft with real content (or an unfinished creation) reopens the
  // step-by-step form. A draft that merely recorded clicks is dropped, so
  // 新建项目 always opens on the quick start.
  const [restoredDraft] = useState(() =>
    creationDraftWorthRestoring(session.creationDraft)
      ? session.creationDraft
      : undefined,
  );
  // Judged once, when the page opens: a draft being built in this visit is
  // never dropped, even before anything has been typed.
  const [staleDraftId] = useState(() =>
    session.creationDraft && !creationDraftWorthRestoring(session.creationDraft)
      ? session.creationDraft.draftId
      : undefined,
  );
  const liveDraft =
    staleDraftId && session.creationDraft?.draftId === staleDraftId
      ? undefined
      : session.creationDraft;
  const creationDraftRef = useRef(liveDraft);
  creationDraftRef.current = liveDraft;
  useEffect(() => {
    if (staleDraftId && session.creationDraft?.draftId === staleDraftId)
      session.clearCreationDraft();
    // Run once for the draft found on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staleDraftId]);
  const creationPanelRef = useRef<HTMLElement>(null);
  const openCreation = () => {
    setCreationOpen(true);
    window.setTimeout(
      () =>
        creationPanelRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        }),
      0,
    );
  };
  const [projects, setProjects] = useState<Project[]>(session.projects);
  const [creationOpen, setCreationOpen] = useState(Boolean(restoredDraft));
  const [packageImportOpen, setPackageImportOpen] = useState(false);
  const [creationSource, setCreationSource] = useState<ProjectCreationSource>(
    restoredDraft?.creationSource ?? "inspiration",
  );
  const [projectMode, setProjectMode] = useState<ProjectMode>(
    restoredDraft?.projectMode ?? "series_longform",
  );
  const [storyPresetId, setStoryPresetId] = useState<
    NovelStoryPresetId | undefined
  >(() =>
    novelStoryPreset(restoredDraft?.storyPresetId as NovelStoryPresetId)
      ? (restoredDraft?.storyPresetId as NovelStoryPresetId)
      : undefined,
  );
  const [pendingImport, setPendingImport] = useState<
    PendingSourceImport | undefined
  >(() =>
    restoredSourceImportDraft(
      restoredDraft?.sourceImportAttempt,
      restoredDraft?.pendingSourceImport,
    ),
  );
  const [nativeScriptIntake, setNativeScriptIntake] = useState<
    NativeScriptIntakeBinding | undefined
  >(restoredDraft?.nativeScriptIntake);
  const pendingImportRef = useRef<PendingSourceImport | undefined>(undefined);
  const [creatorTopic, setCreatorTopic] = useState(
    restoredDraft?.creatorTopic ?? "",
  );
  const [brief, setBrief] = useState<ProductionBriefDraft>(
    () =>
      restoredDraft?.brief ??
      projectModeBrief("series_longform", "inspiration"),
  );
  const [scriptContent, setScriptContent] = useState(
    restoredDraft?.scriptDraft ?? "",
  );
  // A recovered draft is not a renewed grant of rights to its pasted content.
  const [scriptRightsConfirmed, setScriptRightsConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creatingDemo, setCreatingDemo] = useState(false);
  const [error, setError] = useState<string>();
  const [showTrash, setShowTrash] = useState(false);
  const [trashedProjects, setTrashedProjects] = useState<Project[]>([]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [activeCreateStep, setActiveCreateStep] = useState<1 | 2 | 3>(
    restoredDraft?.intakeStep ?? (restoredDraft ? 3 : 1),
  );
  // New projects start from one choice; the step-by-step form is kept for
  // file imports and the other templates, and for restoring an unfinished one.
  const [wizardOpen, setWizardOpen] = useState(Boolean(restoredDraft));
  const [quickKind, setQuickKind] = useState<ProjectQuickStartKind>("novel");
  const [quickName, setQuickName] = useState("");
  const [quickTarget, setQuickTarget] = useState<{
    projectMode: ProjectMode;
    creationSource: ProjectCreationSource;
    brief: ProductionBriefDraft;
  }>();
  const startMethodRef = useRef<HTMLDivElement>(null);
  const creationGoalRef = useRef<HTMLElement>(null);
  const projectFormRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    pendingImportRef.current = pendingImport;
  }, [pendingImport]);
  useEffect(
    () => () => {
      const current = pendingImportRef.current;
      if (current && !creationDraftRef.current?.sourceImportAttempt)
        void client.sourceImports
          .discard(current.importId)
          .catch(() => undefined);
    },
    [client],
  );
  const load = () =>
    void client.projects
      .list()
      .then(setProjects)
      .catch((cause) => setError(message(cause)));
  useEffect(load, [client]);
  const loadTrash = () =>
    void client.projects
      .listTrash()
      .then(setTrashedProjects)
      .catch((cause) => setError(message(cause)));
  const discardPendingImport = (current = pendingImport) => {
    setPendingImport(undefined);
    if (current)
      void client.sourceImports
        .discard(current.importId)
        .catch(() => undefined);
  };
  const resetCreationForm = (close = false, nativeCompleted = false) => {
    if (creationDraftRef.current?.sourceImportAttempt) {
      setError(
        "原导入结果尚未核验；保留原预览和动作键，先明确恢复同一次导入，不清空或换稿。",
      );
      return;
    }
    if (
      creationDraftRef.current?.attemptId &&
      !creationDraftRef.current.createdProjectId
    ) {
      setError(
        "原创建结果尚未核验；保留同一创建键，先明确重试核验，不清空或换键创建。",
      );
      return;
    }
    if (nativeScriptIntake && !nativeCompleted) {
      setError(
        "原生文件预览或同次初始化仍需核验；请先在原生面板明确取消未提交预览，或恢复同一次创建，不清除未知结果。",
      );
      return;
    }
    setNativeScriptIntake(undefined);
    setProjectMode("series_longform");
    setCreationSource("inspiration");
    setBrief(projectModeBrief("series_longform", "inspiration"));
    setStoryPresetId(undefined);
    discardPendingImport();
    setCreatorTopic("");
    setScriptContent("");
    setScriptRightsConfirmed(false);
    setShowAdvanced(false);
    setActiveCreateStep(1);
    setQuickName("");
    setQuickTarget(undefined);
    if (close) {
      setCreationOpen(false);
      setWizardOpen(false);
    }
    session.clearCreationDraft();
    creationDraftRef.current = undefined;
  };
  const persistCreationDraft = (
    values: Partial<CreationDraftV1>,
    preserveAttempt = false,
  ) => {
    const base =
      creationDraftRef.current ??
      createCreationDraft("project-home", projectMode, creationSource);
    const next: CreationDraftV1 = {
      ...base,
      projectMode,
      creationSource,
      brief,
      storyPresetId,
      scriptDraft: scriptContent,
      nativeScriptIntake,
      creatorTopic,
      origin: "project-home",
      ...values,
    };
    session.saveCreationDraft(
      next,
      preserveAttempt || Boolean(base.attemptId || base.sourceImportAttempt),
    );
    creationDraftRef.current = next;
  };
  const updatePendingImport = (value: PendingSourceImport | undefined) => {
    if (creationDraftRef.current?.sourceImportAttempt) {
      setError("原导入已冻结；不编辑原输入或更换预览，请先恢复同一次导入。");
      return;
    }
    // Persist private preview text only, never the file grant or absolute path.
    persistCreationDraft({ pendingSourceImport: value });
    setPendingImport(value);
  };
  const selectCreationSource = (source: ProjectCreationSource) => {
    if (creationDraftRef.current?.attemptId) {
      setError(
        "同次创建已绑定原目标与输入；不能通过更换素材重绑，请先核验原创建。",
      );
      return;
    }
    if (nativeScriptIntake) {
      setError(
        "请先核验或明确取消创建前原生预览；不会暗中换稿或遗失创建恢复身份。",
      );
      return;
    }
    // Keep the active recovery form visible if a lost create reply is followed
    // by a successful list read revealing the newly created project.
    setCreationOpen(true);
    discardPendingImport();
    setCreationSource(source);
    const mode = recommendedProjectMode(source);
    setProjectMode(mode);
    setStoryPresetId(undefined);
    const nextBrief = projectModeBrief(mode, source, brief);
    setBrief(nextBrief);
    setScriptContent("");
    setScriptRightsConfirmed(false);
    setActiveCreateStep(2);
    setError(undefined);
    persistCreationDraft({
      creationSource: source,
      projectMode: mode,
      brief: nextBrief,
      storyPresetId: undefined,
      scriptDraft: "",
      intakeStep: 2,
      goalConfirmation: undefined,
    });
    window.setTimeout(
      () =>
        creationGoalRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        }),
      0,
    );
  };
  const selectProjectMode = (mode: ProjectMode) => {
    if (creationDraftRef.current?.attemptId) {
      setError(
        "同次创建已绑定原目标与输入；不能通过更换目标补确认，请先核验原创建。",
      );
      return;
    }
    if (nativeScriptIntake) {
      setError("请先核验或明确取消创建前原生预览；已确认创建的目标不能更换。");
      return;
    }
    setCreationOpen(true);
    discardPendingImport();
    const paths = projectStartOptions(mode);
    const source = paths.some((path) => path.source === creationSource)
      ? creationSource
      : paths[0]!.source;
    setProjectMode(mode);
    setCreationSource(source);
    setStoryPresetId(undefined);
    const nextBrief = projectModeBrief(mode, source, brief);
    setBrief(nextBrief);
    setScriptContent("");
    setScriptRightsConfirmed(false);
    setShowAdvanced(false);
    setError(undefined);
    setCreatorTopic("");
    setActiveCreateStep(3);
    persistCreationDraft({
      projectMode: mode,
      creationSource: source,
      brief: nextBrief,
      storyPresetId: undefined,
      scriptDraft: "",
      creatorTopic: "",
      intakeStep: 3,
      goalConfirmation: explicitCreationGoal(mode, source),
    });
    window.setTimeout(
      () =>
        projectFormRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        }),
      0,
    );
  };
  const modeConfig = projectModeConfigFromDraft(
    projectMode,
    creationSource,
    brief,
    creatorTopic,
  );
  const updateBrief = <Key extends keyof ProductionBriefDraft>(
    key: Key,
    value: ProductionBriefDraft[Key],
  ) => {
    const next = { ...brief, [key]: value };
    setBrief(next);
    persistCreationDraft({ brief: next });
  };
  const clearStoryPreset = (shortDramaType?: string) => {
    setStoryPresetId(undefined);
    const defaults = projectModeBrief(projectMode, creationSource, brief);
    const next = {
      ...brief,
      shortDramaType: shortDramaType ?? defaults.shortDramaType,
      targetAudience: defaults.targetAudience,
      visualStyleDirection: defaults.visualStyleDirection,
    };
    setBrief(next);
    persistCreationDraft({ brief: next, storyPresetId: undefined });
  };
  const createFromBrief = async (
    mode: "inspiration" | "source-file" | "script-draft" | "script-file",
    resumeScriptInitialization = false,
    quick?: {
      projectMode: ProjectMode;
      creationSource: ProjectCreationSource;
      brief: ProductionBriefDraft;
    },
  ) => {
    // The quick start passes its own choices; wizard state may not have
    // re-rendered yet, so never read the closure values in that case.
    const target = quick ?? { projectMode, creationSource, brief };
    const targetConfig = quick
      ? projectModeConfigFromDraft(
          quick.projectMode,
          quick.creationSource,
          quick.brief,
          "",
        )
      : modeConfig;
    const draftFields = quick
      ? {
          projectMode: quick.projectMode,
          creationSource: quick.creationSource,
          brief: quick.brief,
        }
      : {};
    if (nativeScriptIntake) {
      setError("先核验并完成或撤销同一原生文件预览；不会另建项目。");
      return;
    }
    if (!target.creationSource || !target.brief.title.trim() || !targetConfig)
      return;
    if (
      mode === "script-draft" &&
      (!scriptContent.trim() || !scriptRightsConfirmed) &&
      !resumeScriptInitialization
    )
      return;
    if (resumeScriptInitialization && !session.creationDraft?.createdProjectId)
      return;
    const sourceFile = mode === "source-file" || mode === "script-file";
    if (sourceFile && (!pendingImport || !pendingImport.rightsConfirmed))
      return;
    if (
      mode === "script-file" &&
      pendingImport?.preview.contentKind !== "script"
    ) {
      setError(
        "这是小说或大纲文件，请通过“导入小说或大纲”入口确认创作目标；不会把小说正文误存为剧本。",
      );
      return;
    }
    if (
      mode === "source-file" &&
      pendingImport?.preview.contentKind === "script"
    ) {
      setError(
        "这是已有剧本，请从“导入已有剧本”入口开始；不会将其误初始化为小说。",
      );
      return;
    }
    setSaving(true);
    setError(undefined);
    let createdProject: Project | undefined;
    let destination: string | undefined;
    try {
      const storyPreset =
        !quick &&
        mode === "inspiration" &&
        (target.projectMode === "series_longform" ||
          target.projectMode === "single_season")
          ? novelStoryPreset(storyPresetId)
          : undefined;
      const attempt = prepareProjectCreationAttempt(
        creationDraftRef.current,
        storyPreset
          ? projectInputFromStoryPreset(target.brief, storyPreset, targetConfig)
          : projectInputFromBrief(target.brief, targetConfig),
      );
      const { attemptId, frozenProjectInput } = attempt;
      persistCreationDraft(
        { ...draftFields, attemptId, frozenProjectInput },
        true,
      );
      const project = creationDraftRef.current?.createdProjectId
        ? await client.projects.get(creationDraftRef.current.createdProjectId)
        : (await client.projects.create(attempt.input, attemptId)).project;
      createdProject = project;
      persistCreationDraft(
        {
          ...draftFields,
          attemptId,
          frozenProjectInput,
          createdProjectId: project.id,
        },
        true,
      );
      if (sourceFile && pendingImport) {
        try {
          const original = creationDraftRef.current?.sourceImportAttempt;
          const frozen = freezeSourceImportAttempt(
            pendingImport.importId,
            {
              projectId: project.id,
              strategy: "append",
              rightsConfirmed: true,
              destructiveConfirmed: false,
              preview: pendingImport.preview,
            },
            original,
          );
          persistCreationDraft(
            { sourceImportAttempt: frozen, pendingSourceImport: pendingImport },
            true,
          );
          if (original) {
            try {
              const saved = await client.sourceImports.getCommit(
                frozen.importId,
                project.id,
                frozen.requestKey,
              );
              checkSourceImportRecovery(frozen, saved);
            } catch (cause) {
              if (!(
                cause &&
                typeof cause === "object" &&
                "status" in cause &&
                cause.status === 404
              ))
                throw cause;
              // The first request may not have reached the owner; keep its exact input/key.
            }
          }
          await client.sourceImports.commit(
            frozen.importId,
            frozen.input,
            frozen.requestKey,
          );
        } catch (cause) {
          throw new Error(
            `${message(cause)}；项目和原导入请求保留，内容可能已整批写入。请恢复同一次导入，不重复创建或删除项目。`,
          );
        }
      }
      try {
        const initialized = await initializeProjectMaterials(client, {
          project,
          brief: target.brief,
          preset: storyPreset,
          ...(mode === "script-draft"
            ? { scriptDraft: scriptContent, scriptRightsConfirmed }
            : {}),
        });
        if (initialized.scriptContext)
          destination = scriptWorkspacePath(initialized.scriptContext);
        // A novel-to-script project made without a file starts by importing
        // the novel inside the project.
        else if (target.creationSource === "source-import" && !sourceFile)
          destination = `/projects/${encodeURIComponent(project.id)}/tools/import`;
        // A novel started from the quick start is planned with the AI first:
        // setup, characters and outline, then the first chapter.
        else if (quick && target.projectMode === "series_longform")
          destination = `/projects/${encodeURIComponent(project.id)}?section=plan`;
        // An imported novel goes on to the AI breakdown: 构思 for a novel
        // project, the adaptation guide for a novel turned into a script.
        else if (sourceFile && pendingImport?.preview.contentKind === "novel")
          destination =
            target.projectMode === "series_longform"
              ? `/projects/${encodeURIComponent(project.id)}?section=plan`
              : `/adapt?${new URLSearchParams({ projectId: project.id, stage: "adaptations" })}`;
        persistCreationDraft(
          { ...draftFields, initializationSteps: initialized.steps },
          true,
        );
        if (initialized.chapterId)
          window.localStorage.setItem(
            `dramaip-novel-last-chapter:${project.id}`,
            initialized.chapterId,
          );
      } catch (cause) {
        if (cause instanceof ProjectInitializationError)
          persistCreationDraft(
            { ...draftFields, initializationSteps: cause.steps },
            true,
          );
        throw new Error(
          `${message(cause)}；项目和已完成的初始化资料均已保留，可安全继续初始化。`,
        );
      }
      if (sourceFile && creationDraftRef.current?.sourceImportAttempt) {
        persistCreationDraft(
          { sourceImportAttempt: undefined, pendingSourceImport: undefined },
          true,
        );
        setPendingImport(undefined);
      }
      setProjects((items) => [project, ...items]);
      resetCreationForm(true);
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      navigate(destination ?? `/projects/${project.id}`);
    } catch (cause) {
      setError(
        createdProject
          ? `${message(cause)} 当前项目已保留，不会自动永久删除。`
          : message(cause),
      );
      load();
    } finally {
      setSaving(false);
    }
  };
  const quickCreate = async () => {
    const option = projectQuickStart(quickKind);
    const target = {
      projectMode: option.mode as ProjectMode,
      creationSource: option.source as ProjectCreationSource,
      brief: {
        ...projectModeBrief(option.mode, option.source),
        title: quickStartProjectTitle(
          quickKind,
          quickName,
          projects.map((project) => project.title),
        ),
      },
    };
    // Keep the wizard state in step so a recovery retry sees the same target.
    setProjectMode(target.projectMode);
    setCreationSource(target.creationSource);
    setBrief(target.brief);
    setStoryPresetId(undefined);
    setQuickTarget(target);
    persistCreationDraft({
      ...target,
      storyPresetId: undefined,
      scriptDraft: "",
      intakeStep: 3,
      goalConfirmation: explicitCreationGoal(
        target.projectMode,
        target.creationSource,
      ),
    });
    await createFromBrief("inspiration", false, target);
  };
  const createDemo = async () => {
    setCreatingDemo(true);
    setError(undefined);
    try {
      const project = await client.support.createDemoProject();
      setProjects((items) => [project, ...items]);
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
    } catch (cause) {
      setError(message(cause));
    } finally {
      setCreatingDemo(false);
    }
  };
  const removeUnfinishedProject = async () => {
    if (creationDraftRef.current?.sourceImportAttempt) {
      setError(
        "原导入已绑定且内容可能已写入；先核验／恢复，不能把它当空项目移除。",
      );
      return;
    }
    const projectId = session.creationDraft?.createdProjectId;
    if (!projectId) return;
    const project = projects.find((item) => item.id === projectId);
    if (!project) {
      session.clearCreationDraft();
      return;
    }
    try {
      await client.projects.trash(project.id);
      session.clearCreationDraft();
      setProjects((items) => items.filter((item) => item.id !== project.id));
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      setError(undefined);
      showToast({
        message: `未完成项目「${project.title}」已移入回收站。`,
        actionLabel: "撤销",
        onAction: () => restoreProject(project),
      });
    } catch (cause) {
      setError(message(cause));
    }
  };
  // Trash is recoverable, so it acts immediately and offers undo instead of
  // asking for confirmation first.
  const trashProject = async (project: Project) => {
    try {
      await client.projects.trash(project.id);
      setProjects((items) => items.filter((item) => item.id !== project.id));
      if (showTrash) loadTrash();
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      showToast({
        message: `「${project.title}」已移入回收站。`,
        actionLabel: "撤销",
        onAction: () => restoreProject(project),
      });
    } catch (cause) {
      setError(message(cause));
    }
  };
  const restoreProject = async (project: Project) => {
    try {
      const restored = await client.projects.restore(project.id);
      setTrashedProjects((items) =>
        items.filter((item) => item.id !== project.id),
      );
      setProjects((items) => [restored, ...items]);
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
    } catch (cause) {
      setError(message(cause));
    }
  };
  const purgeProject = async (project: Project) => {
    const confirmation = await textConfirmDialog({
      title: "永久删除项目",
      description: `永久删除后无法恢复。请输入项目名称“${project.title}”以确认。`,
      confirmText: project.title,
      inputLabel: "项目名称",
      placeholder: project.title,
      confirmLabel: "永久删除",
      tone: "danger",
    });
    if (confirmation === null) return;
    try {
      await client.projects.purge(project.id, confirmation);
      setTrashedProjects((items) =>
        items.filter((item) => item.id !== project.id),
      );
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
    } catch (cause) {
      setError(message(cause));
    }
  };
  const modeCards = [
    {
      mode: "series_longform" as const,
      title: copyText("app/features/workspace/impl.173"),
      badge: copyText("app/features/workspace/impl.174"),
      description:
        copyText("app/features/workspace/impl.175"),
      next: copyText("app/features/workspace/impl.176"),
      primary: true,
    },
    {
      mode: "single_season" as const,
      title: copyText("app/features/workspace/impl.177"),
      badge: copyText("app/features/workspace/impl.178"),
      description: copyText("app/features/workspace/impl.179"),
      next: copyText("app/features/workspace/impl.180"),
      primary: true,
    },
    {
      mode: "personal_theater" as const,
      title: copyText("app/features/workspace/impl.162"),
      badge: copyText("app/features/workspace/impl.181"),
      description: copyText("app/features/workspace/impl.182"),
      next: copyText("app/features/workspace/impl.183"),
      primary: false,
    },
    {
      mode: "creator_channel" as const,
      title: copyText("app/features/workspace/impl.163"),
      badge: copyText("app/features/workspace/impl.184"),
      description: copyText("app/features/workspace/impl.185"),
      next: copyText("app/features/workspace/impl.186"),
      primary: false,
    },
  ];
  const importReady = Boolean(pendingImport?.rightsConfirmed);
  // A quick-start project has no file to import before creation; retrying it
  // must not take the file-import route.
  const retryQuickTarget =
    quickTarget ??
    (creationSource === "source-import" && !pendingImport
      ? { projectMode, creationSource, brief }
      : undefined);
  const creationErrorNotice = error ? (
    <div className="dr-impl-9342c3-c94">
      <RecoveryNotice
        tone="danger"
        happened={error}
        contentSafety={
          session.creationDraft?.createdProjectId
            ? "项目、已完成的初始化资料和创作草稿均已保留在本机。"
            : "创作草稿已保留，尚未确认成功的项目不会被当作完成项目。"
        }
        nextStep={
          session.creationDraft?.sourceImportAttempt
            ? "先核验并恢复同一次导入；保留原输入和原键，不把可能已有内容的项目当作空项目移除。"
            : session.creationDraft?.createdProjectId
              ? "继续初始化只会读取实际资料并补齐缺失步骤；也可以把确认无内容的项目移入回收站。"
              : "检查当前输入后重试创建。"
        }
        returnTo="成功后进入刚创建的项目工作区。"
        actions={
          session.creationDraft?.createdProjectId ? (
            <>
              <Button
                variant="secondary"
                disabled={saving}
                onClick={() =>
                  void (retryQuickTarget
                    ? createFromBrief("inspiration", false, retryQuickTarget)
                    : createFromBrief(
                        creationSource === "inspiration"
                          ? "inspiration"
                          : creationSource === "source-import"
                            ? "source-file"
                            : pendingImport
                              ? "script-file"
                              : "script-draft",
                        creationSource === "script" && !pendingImport,
                      ))
                }
              >
                {copyText("app/features/workspace/impl.89")}
              </Button>
              <Button
                variant="ghost"
                disabled={
                  saving || Boolean(session.creationDraft?.sourceImportAttempt)
                }
                onClick={() => void removeUnfinishedProject()}
              >
                {copyText("app/features/workspace/impl.90")}
              </Button>
            </>
          ) : undefined
        }
      />
    </div>
  ) : null;
  const scaleSummary =
    modeConfig?.mode === "series_longform"
      ? copyText("app/features/workspace/impl.213", {p1: modeConfig.targetChapterCount})
      : modeConfig?.mode === "single_season"
        ? copyText("app/features/workspace/impl.214", {p1: modeConfig.targetEpisodeCount, p2: brief.episodeDuration})
        : modeConfig?.mode === "personal_theater"
          ? copyText("app/features/workspace/impl.214", {p1: modeConfig.episodeCount, p2: brief.episodeDuration})
          : copyText("app/features/workspace/impl.187");
  return (
    <div className={clsx("dr-impl-9342c3-c51", "dr-impl-9342c3-homePage")}>
      <WorkspaceIntro
        title={copyText("app/features/workspace/impl.152")}
        description={
          projects.length
            ? copyText("app/features/workspace/impl.188")
            : copyText("app/features/workspace/impl.189")
        }
        actions={
          projects.length ? (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setPackageImportOpen((value) => !value)}
              >
                {copyText("app/features/workspace/impl.39")}
              </Button>
              <Button size="sm" variant="primary" onClick={openCreation}>
                <Plus aria-hidden="true" className="dr-impl-9342c3-actionIcon" />
                {copyText("app/features/workspace/impl.40")}
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              disabled={creatingDemo}
              onClick={() => void createDemo()}
            >
              {creatingDemo ? copyText("app/features/workspace/impl.190") : copyText("app/features/workspace/impl.191")}
            </Button>
          )
        }
      />
      {session.activeProject && projects.length ? (
        <ProjectHomeContinueCard project={session.activeProject} />
      ) : null}
      {session.activeProject && projects.length ? (
        <ProjectHomeTaskSummary projectId={session.activeProject.id} />
      ) : null}
      {(creationOpen || !projects.length) && !wizardOpen && (
        <section
          ref={creationPanelRef}
          className="dr-impl-9342c3-c52"
          aria-label={copyText("app/features/workspace/impl.40")}
        >
          <div className="dr-impl-9342c3-c2">
            <div>
              <h2 className="dr-impl-9342c3-c53">
                {copyText("app/features/workspace/impl.40")}
              </h2>
              <p className="dr-impl-9342c3-c4">
                {copyText("app/features/workspace/impl.153")}
              </p>
            </div>
            {projects.length ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCreationOpen(false)}
              >
                {copyText("app/features/workspace/impl.43")}
              </Button>
            ) : null}
          </div>
          <div className="dr-impl-9342c3-c55" role="radiogroup" aria-label={copyText("app/features/workspace/impl.154")}>
            {PROJECT_QUICK_START_OPTIONS.map((option) => (
              <BareButton
                key={option.kind}
                role="radio"
                aria-checked={quickKind === option.kind}
                aria-label={option.title}
                className={clsx(
                  "dr-impl-9342c3-c56 dr-impl-9342c3-group",
                  quickKind === option.kind ? "dr-impl-9342c3-k3" : "dr-impl-9342c3-k4",
                )}
                disabled={saving}
                onClick={() => setQuickKind(option.kind)}
              >
                <p className="dr-impl-9342c3-c58">{option.title}</p>
                <p className="dr-impl-9342c3-c59">{option.description}</p>
              </BareButton>
            ))}
          </div>
          <div className="dr-impl-9342c3-c90">
            <div className="dr-impl-9342c3-c77">
              <label htmlFor="quick-project-title">{copyText("app/features/workspace/impl.155")}</label>
              <Input
                id="quick-project-title"
                placeholder={quickStartProjectTitle(
                  quickKind,
                  "",
                  projects.map((project) => project.title),
                )}
                value={quickName}
                disabled={saving}
                onChange={(event) => setQuickName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !saving) void quickCreate();
                }}
              />
              <span className="dr-impl-9342c3-c23">
                {copyText("app/features/workspace/impl.156")}
              </span>
            </div>
            <div className="dr-impl-9342c3-c93">
              <Button
                variant="primary"
                disabled={saving}
                onClick={() => void quickCreate()}
              >
                {saving ? copyText("app/features/workspace/impl.192") : copyText("app/features/workspace/impl.193")}
              </Button>
            </div>
          </div>
          <p className="dr-impl-9342c3-c80">
            {copyText("app/features/workspace/impl.157")}
            <BareButton
              type="button"
              className="dr-impl-9342c3-c81"
              disabled={saving}
              onClick={() => {
                setError(undefined);
                setWizardOpen(true);
              }}
            >
              {copyText("app/features/workspace/impl.158")}
            </BareButton>
          </p>
          {creationErrorNotice}
        </section>
      )}
      {(creationOpen || !projects.length) && wizardOpen && (
        <section ref={creationPanelRef} className="dr-impl-9342c3-c52">
          <div className="dr-impl-9342c3-c2">
            <div>
              <h2 className="dr-impl-9342c3-c53">
                {copyText("app/features/workspace/impl.41")}
              </h2>
              <p className="dr-impl-9342c3-c4">
                {copyText("app/features/workspace/impl.42")}
              </p>
            </div>
            <div className="dr-impl-9342c3-c93">
              <Button
                variant="ghost"
                size="sm"
                disabled={
                  saving ||
                  Boolean(
                    session.creationDraft?.attemptId ||
                    session.creationDraft?.sourceImportAttempt ||
                    nativeScriptIntake,
                  )
                }
                onClick={() => {
                  resetCreationForm();
                  setWizardOpen(false);
                }}
              >
                {copyText("app/features/workspace/impl.159")}
              </Button>
              {projects.length ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCreationOpen(false)}
                >
                  {copyText("app/features/workspace/impl.43")}
                </Button>
              ) : null}
            </div>
          </div>
          {activeCreateStep === 1 ? (
            <div ref={startMethodRef} className="dr-impl-9342c3-c54">
              <h3 className="dr-impl-9342c3-c3">
                {copyText("app/features/workspace/impl.44")}
              </h3>
              <p className="dr-impl-9342c3-c18">
                {copyText("app/features/workspace/impl.45")}
              </p>
              <div className="dr-impl-9342c3-c55">
                {PROJECT_SOURCE_OPTIONS.map((path) => (
                  <BareButton
                    key={path.source}
                    aria-label={path.title}
                    className={clsx(
                      "dr-impl-9342c3-c56 dr-impl-9342c3-group",
                      "recommended" in path && path.recommended
                        ? "dr-impl-9342c3-k3"
                        : "dr-impl-9342c3-k4",
                    )}
                    onClick={() => selectCreationSource(path.source)}
                  >
                    {"recommended" in path && path.recommended ? (
                      <span className="dr-impl-9342c3-c57">
                        {copyText("app/features/workspace/impl.46")}
                      </span>
                    ) : null}
                    <p className="dr-impl-9342c3-c58">{path.title}</p>
                    <p className="dr-impl-9342c3-c59">{path.description}</p>
                    <p className="dr-impl-9342c3-c60">{path.outcome} →</p>
                  </BareButton>
                ))}
              </div>
            </div>
          ) : (
            <div className="dr-impl-9342c3-c61">
              <div>
                <p className="dr-impl-9342c3-c23">
                  {copyText("app/features/workspace/impl.47")}
                </p>
                <p className="dr-impl-9342c3-c50">
                  {
                    PROJECT_SOURCE_OPTIONS.find(
                      (item) => item.source === creationSource,
                    )?.title
                  }
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                disabled={Boolean(session.creationDraft?.attemptId)}
                onClick={() => {
                  setActiveCreateStep(1);
                  persistCreationDraft({ intakeStep: 1 });
                }}
              >
                {copyText("app/features/workspace/impl.48")}
              </Button>
            </div>
          )}
          {activeCreateStep === 2 && (
            <section
              ref={creationGoalRef}
              className="dr-impl-9342c3-c62"
              aria-label={copyText("app/features/workspace/impl.49")}
            >
              <h3 className="dr-impl-9342c3-c3">
                {copyText("app/features/workspace/impl.50")}
              </h3>
              <p className="dr-impl-9342c3-c18">
                {copyText("app/features/workspace/impl.51")}
              </p>
              <p className="dr-impl-9342c3-c63">
                {copyText("app/features/workspace/impl.52")}
              </p>
              <div className="dr-impl-9342c3-c64">
                {modeCards
                  .filter(
                    (item) =>
                      item.primary &&
                      (creationSource !== "script" ||
                        item.mode === "single_season"),
                  )
                  .map((item) => (
                    <BareButton
                      key={item.mode}
                      aria-label={item.title}
                      className="dr-impl-9342c3-c65 dr-impl-9342c3-group"
                      onClick={() => selectProjectMode(item.mode)}
                    >
                      <span className="dr-impl-9342c3-c57">
                        {item.mode === projectMode ? copyText("app/features/workspace/impl.194") : ""}
                        {item.badge}
                      </span>
                      <p className="dr-impl-9342c3-c58">{item.title}</p>
                      <p className="dr-impl-9342c3-c59">{item.description}</p>
                      <p className="dr-impl-9342c3-c60">{item.next} →</p>
                    </BareButton>
                  ))}
              </div>
              <details className="dr-impl-9342c3-c66">
                <summary className="dr-impl-9342c3-c67">
                  {copyText("app/features/workspace/impl.53")}
                </summary>
                <p className="dr-impl-9342c3-c68">
                  {copyText("app/features/workspace/impl.54")}
                </p>
                <div className="dr-impl-9342c3-c69">
                  {modeCards
                    .filter((item) => !item.primary)
                    .map((item) => (
                      <BareButton
                        key={item.mode}
                        className="dr-impl-9342c3-c70"
                        onClick={() => selectProjectMode(item.mode)}
                      >
                        <span className="dr-impl-9342c3-c21">{item.title}</span>
                        <span className="dr-impl-9342c3-c71">{item.description}</span>
                      </BareButton>
                    ))}
                </div>
              </details>
            </section>
          )}
          {activeCreateStep === 3 && (
            <div className="dr-impl-9342c3-c72">
              <div>
                <p className="dr-impl-9342c3-c23">
                  {copyText("app/features/workspace/impl.55")}
                </p>
                <p className="dr-impl-9342c3-c50">
                  {modeCards.find((item) => item.mode === projectMode)?.title}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                disabled={Boolean(session.creationDraft?.attemptId)}
                onClick={() => {
                  setActiveCreateStep(2);
                  persistCreationDraft({ intakeStep: 2 });
                }}
              >
                {copyText("app/features/workspace/impl.56")}
              </Button>
            </div>
          )}
          {activeCreateStep === 3 && creationSource && (
            <div ref={projectFormRef} className="dr-impl-9342c3-c62">
              {session.creationDraft?.attemptId && (
                <p role="status" className="dr-impl-9342c3-c73">
                  {session.creationDraft.frozenProjectInput
                    ? `同次创建已冻结原请求：${session.creationDraft.frozenProjectInput.title}；重试使用原输入与创建键，当前表单修改不会重绑原项目。`
                    : "旧创建键未保存原请求，目标确认仍未知；只按原键核验，不补确认或自动换键。"}
                </p>
              )}
              {session.creationDraft?.sourceImportAttempt && (
                <p role="status" className="dr-impl-9342c3-c73">
                  {copyText("app/features/workspace/impl.57")}
                </p>
              )}
              <div className="dr-impl-9342c3-c74">
                <span className="dr-impl-9342c3-c75">
                  {projectMode === "creator_channel" ? "2" : "3"}
                </span>
                <div>
                  <h3 className="dr-impl-9342c3-c3">
                    {copyText("app/features/workspace/impl.58")}
                  </h3>
                  <p className="dr-impl-9342c3-c23">
                    {copyText("app/features/workspace/impl.59")}
                  </p>
                </div>
              </div>
              <div className="dr-impl-9342c3-c76">
                <div className="dr-impl-9342c3-c77">
                  <label htmlFor="new-project-title">
                    {copyText("app/features/workspace/impl.60")}
                    <span className="dr-impl-9342c3-c78">
                      {copyText("app/features/workspace/impl.61")}
                    </span>
                  </label>
                  <Input
                    id="new-project-title"
                    autoFocus={false}
                    placeholder={copyText("app/features/workspace/impl.149", {
                      p1: projectModeLabel(projectMode),
                    })}
                    value={brief.title}
                    onChange={(event) =>
                      updateBrief("title", event.target.value)
                    }
                  />
                </div>
                {projectMode === "creator_channel" && (
                  <label className="dr-impl-9342c3-c77">
                    <span>
                      {copyText("app/features/workspace/impl.62")}
                      <span className="dr-impl-9342c3-c79">
                        {copyText("app/features/workspace/impl.61")}
                      </span>
                    </span>
                    <Input
                      placeholder={copyText("app/features/workspace/impl.63")}
                      value={creatorTopic}
                      onChange={(event) => {
                        const value = event.target.value;
                        setCreatorTopic(value);
                        persistCreationDraft({ creatorTopic: value });
                      }}
                    />
                  </label>
                )}
                {projectMode === "personal_theater" && (
                  <label className="dr-impl-9342c3-c77">
                    {copyText("app/features/workspace/impl.64")}
                    <Input
                      value={brief.shortDramaType}
                      onChange={(event) => {
                        if (storyPresetId) clearStoryPreset(event.target.value);
                        else updateBrief("shortDramaType", event.target.value);
                      }}
                    />
                  </label>
                )}
                {(projectMode === "series_longform" ||
                  projectMode === "single_season") && (
                  <div className="dr-impl-9342c3-c77">
                    <label htmlFor="new-project-genre">
                      {copyText("app/features/workspace/impl.65")}
                    </label>
                    <Select
                      id="new-project-genre"
                      value={brief.shortDramaType || "__unspecified__"}
                      options={[
                        { value: "__unspecified__", label: copyText("app/features/workspace/impl.195") },
                        ...PROJECT_GENRE_GROUPS.flatMap((group) =>
                          group.genres.map((genre) => ({
                            value: genre,
                            label: genre,
                            group: group.label,
                          })),
                        ),
                        ...(brief.shortDramaType &&
                        !PROJECT_GENRE_CHOICES.some(
                          (genre) => genre === brief.shortDramaType,
                        )
                          ? [
                              {
                                value: brief.shortDramaType,
                                label: brief.shortDramaType,
                                group: copyText("app/features/workspace/impl.196"),
                              },
                            ]
                          : []),
                      ]}
                      onValueChange={(value) => {
                        const nextValue =
                          value === "__unspecified__" ? "" : value;
                        if (storyPresetId) clearStoryPreset(nextValue);
                        else updateBrief("shortDramaType", nextValue);
                      }}
                    />
                  </div>
                )}
              </div>
              <p className="dr-impl-9342c3-c80">
                {copyText("app/features/workspace/impl.66")}
                <Link className="dr-impl-9342c3-c81" to="/inspiration">
                  {copyText("app/features/workspace/impl.67")}
                </Link>
                {copyText("app/features/workspace/impl.68")}
                <BareButton
                  type="button"
                  aria-label={copyText("app/features/workspace/impl.69")}
                  className="dr-impl-9342c3-c81"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent("dramaip:open-assistant-conversation"),
                    )
                  }
                >
                  {copyText("app/features/workspace/impl.70")}
                </BareButton>
                {copyText("app/features/workspace/impl.71")}
              </p>
              {creationSource === "inspiration" &&
                (projectMode === "series_longform" ||
                  projectMode === "single_season") && (
                  <NovelStoryPresetPicker
                    selectedId={storyPresetId}
                    mode={projectMode}
                    compact
                    onSelect={(id) => {
                      const preset = novelStoryPreset(id);
                      if (!preset) return;
                      const nextBrief = applyNovelStoryPresetToBrief(
                        brief,
                        preset,
                      );
                      setStoryPresetId(id);
                      setBrief(nextBrief);
                      persistCreationDraft({
                        storyPresetId: id,
                        brief: nextBrief,
                      });
                    }}
                    onClear={() => clearStoryPreset()}
                  />
                )}
              {creationSource !== "script" && (
                <label className="dr-impl-9342c3-c82">
                  {projectMode === "creator_channel"
                    ? copyText("app/features/workspace/impl.197")
                    : projectMode === "personal_theater"
                      ? copyText("app/features/workspace/impl.198")
                      : copyText("app/features/workspace/impl.199")}
                  <Textarea
                    className="dr-impl-9342c3-c83"
                    placeholder={
                      projectMode === "creator_channel"
                        ? copyText("app/features/workspace/impl.200")
                        : copyText("app/features/workspace/impl.201")
                    }
                    value={brief.idea}
                    onChange={(event) =>
                      updateBrief("idea", event.target.value)
                    }
                  />
                </label>
              )}
              {creationSource === "script" && (
                <>
                  <label className="dr-impl-9342c3-c82">
                    {projectMode === "personal_theater"
                      ? copyText("app/features/workspace/impl.202")
                      : copyText("app/features/workspace/impl.203")}
                    <span className="dr-impl-9342c3-c23">
                      {copyText("app/features/workspace/impl.72")}
                    </span>
                    <Textarea
                      className="dr-impl-9342c3-c32"
                      placeholder={
                        projectMode === "personal_theater"
                          ? copyText("app/features/workspace/impl.204")
                          : copyText("app/features/workspace/impl.205")
                      }
                      value={scriptContent}
                      onChange={(event) => {
                        const value = event.target.value;
                        setScriptContent(value);
                        setScriptRightsConfirmed(false);
                        persistCreationDraft({ scriptDraft: value });
                      }}
                    />
                  </label>
                  <label className="dr-impl-9342c3-c84">
                    <input
                      type="checkbox"
                      checked={scriptRightsConfirmed}
                      onChange={(event) =>
                        setScriptRightsConfirmed(event.target.checked)
                      }
                    />
                    {copyText("app/features/workspace/impl.73")}
                  </label>
                  {projectMode !== "single_season" && (
                    <ProjectlessSourceImportEditor
                      value={pendingImport}
                      disabled={
                        saving ||
                        Boolean(
                          nativeScriptIntake ||
                          session.creationDraft?.sourceImportAttempt,
                        )
                      }
                      onChange={updatePendingImport}
                      onSuggestedTitle={(title) => {
                        if (!brief.title.trim()) updateBrief("title", title);
                      }}
                    />
                  )}
                  {projectMode === "single_season" && (
                    <NativeScriptIntakePanel
                      binding={nativeScriptIntake}
                      disabled={
                        saving ||
                        Boolean(pendingImport) ||
                        Boolean(session.creationDraft?.attemptId)
                      }
                      projectInput={
                        brief.title.trim() && modeConfig
                          ? projectInputForNativeCreation(
                              projectInputFromBrief(brief, modeConfig),
                              session.creationDraft?.goalConfirmation,
                            )
                          : undefined
                      }
                      onBusy={setSaving}
                      onChange={(value) => {
                        // Identity is durable before a preview or commit write; consent is not.
                        persistCreationDraft(
                          { nativeScriptIntake: value },
                          true,
                        );
                        setNativeScriptIntake(value);
                      }}
                      onOpen={(receipt) => {
                        resetCreationForm(true, true);
                        void queryClient.invalidateQueries({
                          queryKey: ["projects"],
                        });
                        navigate(
                          scriptWorkspacePath({
                            projectId: receipt.projectId,
                            adaptationId: receipt.adaptationId,
                            episodeId: receipt.episodeId,
                            scriptId: receipt.scriptId,
                          }),
                        );
                      }}
                    />
                  )}
                  {pendingImport?.preview.contentKind === "novel" && (
                    <p className="dr-impl-9342c3-c85">
                      {copyText("app/features/workspace/impl.74")}
                    </p>
                  )}
                </>
              )}
              {creationSource === "source-import" && (
                <>
                  <ProjectlessSourceImportEditor
                    value={pendingImport}
                    disabled={
                      saving ||
                      Boolean(session.creationDraft?.sourceImportAttempt)
                    }
                    onChange={updatePendingImport}
                    onSuggestedTitle={(title) => {
                      if (!brief.title.trim()) updateBrief("title", title);
                    }}
                  />
                  {pendingImport?.preview.contentKind === "script" && (
                    <p className="dr-impl-9342c3-c85">
                      {copyText("app/features/workspace/impl.75")}
                    </p>
                  )}
                </>
              )}
              <BareButton
                className="dr-impl-9342c3-c86"
                aria-expanded={showAdvanced}
                onClick={() => setShowAdvanced((value) => !value)}
              >
                {showAdvanced ? copyText("app/features/workspace/impl.206") : copyText("app/features/workspace/impl.207")}
              </BareButton>
              {showAdvanced && (
                <div className="dr-impl-9342c3-c87">
                  <label className="dr-impl-9342c3-c88">
                    {copyText("app/features/workspace/impl.76")}
                    <Input
                      value={brief.targetAudience}
                      onChange={(event) =>
                        updateBrief("targetAudience", event.target.value)
                      }
                    />
                  </label>
                  <label className="dr-impl-9342c3-c88">
                    {copyText("app/features/workspace/impl.77")}
                    <Input
                      value={brief.targetPlatform}
                      onChange={(event) =>
                        updateBrief("targetPlatform", event.target.value)
                      }
                    />
                  </label>
                  {projectMode === "series_longform" && (
                    <>
                      <label className="dr-impl-9342c3-c88">
                        {copyText("app/features/workspace/impl.78")}
                        <Input
                          inputMode="numeric"
                          value={brief.targetChapterCount}
                          onChange={(event) =>
                            updateBrief(
                              "targetChapterCount",
                              event.target.value,
                            )
                          }
                        />
                        {!positiveInteger(brief.targetChapterCount) && (
                          <span className="dr-impl-9342c3-c89">
                            {copyText("app/features/workspace/impl.79")}
                          </span>
                        )}
                      </label>
                      <label className="dr-impl-9342c3-c88">
                        {copyText("app/features/workspace/impl.80")}
                        <Input
                          inputMode="numeric"
                          value={brief.targetSeasonCount}
                          onChange={(event) =>
                            updateBrief("targetSeasonCount", event.target.value)
                          }
                        />
                        {!positiveInteger(brief.targetSeasonCount) && (
                          <span className="dr-impl-9342c3-c89">
                            {copyText("app/features/workspace/impl.79")}
                          </span>
                        )}
                      </label>
                      <label className="dr-impl-9342c3-c88">
                        {copyText("app/features/workspace/impl.81")}
                        <Input
                          inputMode="numeric"
                          value={brief.targetEpisodesPerSeason}
                          onChange={(event) =>
                            updateBrief(
                              "targetEpisodesPerSeason",
                              event.target.value,
                            )
                          }
                        />
                        {!positiveInteger(brief.targetEpisodesPerSeason) && (
                          <span className="dr-impl-9342c3-c89">
                            {copyText("app/features/workspace/impl.79")}
                          </span>
                        )}
                      </label>
                    </>
                  )}
                  {(projectMode === "single_season" ||
                    projectMode === "personal_theater") && (
                    <>
                      <label className="dr-impl-9342c3-c88">
                        {copyText("app/features/workspace/impl.82")}
                        <Input
                          value={brief.episodeDuration}
                          onChange={(event) =>
                            updateBrief("episodeDuration", event.target.value)
                          }
                        />
                        {projectMode === "personal_theater" &&
                          !/^\s*[1-9]\d*(?:\s*分钟)?\s*$/u.test(
                            brief.episodeDuration,
                          ) && (
                            <span className="dr-impl-9342c3-c89">
                              {copyText("app/features/workspace/impl.83")}
                            </span>
                          )}
                      </label>
                      <label className="dr-impl-9342c3-c88">
                        {copyText("app/features/workspace/impl.84")}
                        <Input
                          inputMode="numeric"
                          value={brief.targetEpisodeCount}
                          onChange={(event) =>
                            updateBrief(
                              "targetEpisodeCount",
                              event.target.value,
                            )
                          }
                        />
                        {!positiveInteger(brief.targetEpisodeCount) && (
                          <span className="dr-impl-9342c3-c89">
                            {copyText("app/features/workspace/impl.79")}
                          </span>
                        )}
                      </label>
                    </>
                  )}
                  <label className="dr-impl-9342c3-c88">
                    {copyText("app/features/workspace/impl.85")}
                    <Input
                      value={brief.aspectRatio}
                      onChange={(event) =>
                        updateBrief("aspectRatio", event.target.value)
                      }
                    />
                  </label>
                  <label className="dr-impl-9342c3-c88">
                    {copyText("app/features/workspace/impl.86")}
                    <Input
                      value={brief.visualStyleDirection}
                      onChange={(event) =>
                        updateBrief("visualStyleDirection", event.target.value)
                      }
                    />
                  </label>
                </div>
              )}
              <div className="dr-impl-9342c3-c90">
                <div>
                  <p className="dr-impl-9342c3-c91">
                    {copyText("app/features/workspace/impl.87")}
                  </p>
                  <p className="dr-impl-9342c3-c92">
                    {brief.title.trim() || copyText("app/features/workspace/impl.208")} ·{" "}
                    {projectModeLabel(projectMode)} ·{" "}
                    {
                      projectStartOptions(projectMode).find(
                        (item) => item.source === creationSource,
                      )?.title
                    }
                  </p>
                  <p className="dr-impl-9342c3-c18">
                    {storyPresetId
                      ? `${novelStoryPreset(storyPresetId)?.label}预设 · `
                      : ""}
                    {scaleSummary}
                  </p>
                </div>
                <div className="dr-impl-9342c3-c93">
                  <Button
                    variant="ghost"
                    disabled={saving}
                    onClick={() => resetCreationForm()}
                  >
                    {copyText("app/features/workspace/impl.88")}
                  </Button>
                  {creationSource === "inspiration" && (
                    <Button
                      variant="primary"
                      disabled={saving || !brief.title.trim() || !modeConfig}
                      onClick={() => void createFromBrief("inspiration")}
                    >
                      {saving ? copyText("app/features/workspace/impl.192") : projectCreateLabel(projectMode)}
                    </Button>
                  )}
                  {creationSource === "source-import" && (
                    <Button
                      variant="primary"
                      disabled={
                        saving ||
                        !brief.title.trim() ||
                        !modeConfig ||
                        !importReady ||
                        pendingImport?.preview.contentKind === "script"
                      }
                      onClick={() => void createFromBrief("source-file")}
                    >
                      {saving
                        ? copyText("app/features/workspace/impl.192")
                        : copyText("app/features/workspace/impl.210", {p1: projectCreateLabel(projectMode)})}
                    </Button>
                  )}
                  {creationSource === "script" && (
                    <>
                      {pendingImport && (
                        <Button
                          variant="secondary"
                          disabled={
                            saving ||
                            !brief.title.trim() ||
                            !modeConfig ||
                            !importReady ||
                            pendingImport.preview.contentKind !== "script"
                          }
                          onClick={() => void createFromBrief("script-file")}
                        >
                          {saving
                            ? copyText("app/features/workspace/impl.209")
                            : copyText("app/features/workspace/impl.210", {p1: projectCreateLabel(projectMode)})}
                        </Button>
                      )}
                      <Button
                        variant="primary"
                        disabled={
                          saving ||
                          Boolean(nativeScriptIntake) ||
                          !brief.title.trim() ||
                          !modeConfig ||
                          !scriptContent.trim() ||
                          !scriptRightsConfirmed
                        }
                        onClick={() => void createFromBrief("script-draft")}
                      >
                        {saving ? copyText("app/features/workspace/impl.192") : projectCreateLabel(projectMode)}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
          {creationErrorNotice}
        </section>
      )}
      {packageImportOpen ? (
        <ProjectPackageImportPanel
          onImported={async (project) => {
            setProjects((items) => [project, ...items]);
            await queryClient.invalidateQueries({ queryKey: ["projects"] });
            navigate(`/projects/${project.id}`);
          }}
        />
      ) : null}
      {projects.length ? (
        <section>
          <div className="dr-impl-9342c3-c95">
            <h2 className="dr-impl-9342c3-c96">
              {copyText("app/features/workspace/impl.91")}
            </h2>
            <div className="dr-impl-9342c3-c74">
              <span className="dr-impl-9342c3-c97">
                {projects.length}
                {copyText("app/features/workspace/impl.92")}
              </span>
              <BareButton
                className="dr-impl-9342c3-c98"
                onClick={() => {
                  setShowTrash((value) => !value);
                  if (!showTrash) loadTrash();
                }}
              >
                {showTrash ? "收起回收站" : "查看回收站"}
              </BareButton>
            </div>
          </div>
          <div
            className={clsx(
              "dr-impl-9342c3-c99",
              projects.length === 1 ? "dr-impl-9342c3-k5" : "dr-impl-9342c3-k6",
            )}
          >
            {projects.map((project, index) => (
              <article
                key={project.id}
                className={clsx(
                  "dr-impl-9342c3-c100 dr-impl-9342c3-group studio-card studio-card-interactive",
                  "dr-impl-9342c3-projectCard",
                  projects.length === 1 ? "dr-impl-9342c3-k7" : "",
                )}
              >
                <span className="dr-impl-9342c3-c101">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <Link to={`/projects/${project.id}`} className="dr-impl-9342c3-c102">
                  <div className="dr-impl-9342c3-projectCover" aria-hidden="true">
                    <BookOpenText />
                  </div>
                  <div className="dr-impl-9342c3-c103">
                    <span className="dr-impl-9342c3-c104">
                      {projectModeLabel(project.mode)}
                    </span>
                    {project.id === session.activeProjectId && (
                      <span className="dr-impl-9342c3-c105">
                        {copyText("app/features/workspace/impl.93")}
                      </span>
                    )}
                  </div>
                  <p className="dr-impl-9342c3-c106">{project.title}</p>
                  <p className="dr-impl-9342c3-c107">
                    {project.synopsis || "尚未填写项目简介"}
                  </p>
                  <p className="dr-impl-9342c3-c108">{projectModeNextStep(project)}</p>
                  <p className="dr-impl-9342c3-c68">
                    {copyText("app/features/workspace/impl.94")}
                    {new Date(project.updatedAt).toLocaleString("zh-CN")}
                  </p>
                </Link>
                <DropdownMenu>
                  <DropdownMenu.Trigger asChild>
                    <IconButton
                      aria-label={copyText("app/features/workspace/impl.150", {
                        p1: project.title,
                      })}
                      variant="ghost"
                      size="sm"
                      className="dr-impl-9342c3-c109"
                    >
                      <MoreHorizontal
                        aria-hidden="true"
                        className="dr-impl-9342c3-c110"
                      />
                    </IconButton>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Content align="end">
                    <DropdownMenu.Item
                      onSelect={() => void trashProject(project)}
                    >
                      {copyText("app/features/workspace/impl.95")}
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu>
              </article>
            ))}
            {!projects.length && (
              <EmptyState
                className="dr-impl-9342c3-c111"
                title={copyText("app/features/workspace/impl.96")}
                description="从灵感、原著或已有剧本开始搭建故事世界。"
                action={
                  <Button
                    variant="secondary"
                    disabled={creatingDemo}
                    onClick={() => void createDemo()}
                  >
                    {creatingDemo ? "正在创建示例…" : "先看看示例"}
                  </Button>
                }
              />
            )}
          </div>
          {showTrash && (
            <section className="dr-impl-9342c3-c112">
              <h3 className="dr-impl-9342c3-c21">
                {copyText("app/features/workspace/impl.97")}
              </h3>
              <p className="dr-impl-9342c3-c4">
                {copyText("app/features/workspace/impl.98")}
              </p>
              <div className="dr-impl-9342c3-c113">
                {trashedProjects.map((project) => (
                  <div key={project.id} className="dr-impl-9342c3-c114">
                    <div>
                      <p className="dr-impl-9342c3-c21">{project.title}</p>
                      <p className="dr-impl-9342c3-c23">
                        {projectModeLabel(project.mode)}
                      </p>
                    </div>
                    <div className="dr-impl-9342c3-c31">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void restoreProject(project)}
                      >
                        {copyText("app/features/workspace/impl.99")}
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => void purgeProject(project)}
                      >
                        {copyText("app/features/workspace/impl.100")}
                      </Button>
                    </div>
                  </div>
                ))}
                {!trashedProjects.length && (
                  <p className="dr-impl-9342c3-c97">
                    {copyText("app/features/workspace/impl.101")}
                  </p>
                )}
              </div>
            </section>
          )}
        </section>
      ) : null}
    </div>
  );
}

export function ProjectSettingsEditor(props: {
  project: Project;
  onSave(input: EditableProject): Promise<void>;
}) {
  const makeDraft = (project: Project): Record<string, string> => ({
    title: project.title,
    shortDramaType: project.shortDramaType ?? "未分类",
    targetAudience: project.targetAudience ?? "",
    targetWordCount: project.targetWordCount?.toString() ?? "",
    targetEpisodeCount: project.targetEpisodeCount?.toString() ?? "",
    coreHook: project.coreHook ?? "",
    emotionalCore: project.emotionalCore ?? "",
    coreSellingPoint: project.coreSellingPoint ?? "",
    synopsis: project.synopsis,
    styleGuide: project.styleGuide ?? "",
    visualStyleDirection: project.visualStyleDirection ?? "",
    genreOpportunity: project.genreOpportunity ?? "",
    productionBrief: project.productionBrief ?? "",
  });
  const [draft, setDraft] = useState(() => makeDraft(props.project));
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft(makeDraft(props.project)), [props.project]);
  const set = (key: string, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const number = (value: string): number | undefined => {
    const parsed = Number(value);
    return value.trim() && Number.isInteger(parsed) && parsed >= 0
      ? parsed
      : undefined;
  };
  const submit = async () => {
    if (!draft.title.trim() || !draft.shortDramaType.trim()) return;
    setSaving(true);
    try {
      await props.onSave({
        title: draft.title.trim(),
        shortDramaType: draft.shortDramaType.trim(),
        targetAudience: draft.targetAudience,
        targetWordCount: number(draft.targetWordCount),
        targetEpisodeCount: number(draft.targetEpisodeCount),
        coreHook: draft.coreHook,
        emotionalCore: draft.emotionalCore,
        coreSellingPoint: draft.coreSellingPoint,
        synopsis: draft.synopsis,
        styleGuide: draft.styleGuide,
        visualStyleDirection: draft.visualStyleDirection,
        genreOpportunity: draft.genreOpportunity,
        productionBrief: draft.productionBrief,
      });
    } finally {
      setSaving(false);
    }
  };
  const fields = [
    ["targetAudience", "目标受众", "例如：18—35 岁女性观众"],
    ["coreHook", "核心钩子", "一句话说明最吸引人的设定"],
    ["emotionalCore", "情感内核", "人物和故事真正关心的主题"],
    ["coreSellingPoint", "核心卖点", "面向观众的差异化亮点"],
    ["styleGuide", "文风指南", "叙事语气、台词或禁忌"],
    ["visualStyleDirection", "视觉风格方向", "美术、镜头和色彩方向"],
    ["genreOpportunity", "题材机会", "市场洞察与机会判断"],
  ] as const;
  return (
    <section className="dr-impl-9342c3-c115">
      <div className="dr-impl-9342c3-c116">
        <div>
          <h2 className="dr-impl-9342c3-c3">
            {copyText("app/features/workspace/impl.102")}
          </h2>
          <p className="dr-impl-9342c3-c4">
            {copyText("app/features/workspace/impl.103")}
          </p>
        </div>
        <BareButton
          className="dr-impl-9342c3-c117"
          disabled={
            saving || !draft.title.trim() || !draft.shortDramaType.trim()
          }
          onClick={() => void submit()}
        >
          {saving ? "保存中…" : "保存项目设定"}
        </BareButton>
      </div>
      <div className="dr-impl-9342c3-c118">
        <label className="dr-impl-9342c3-c88">
          {copyText("app/features/workspace/impl.104")}
          <input
            className="dr-impl-9342c3-c119"
            value={draft.title}
            onChange={(event) => set("title", event.target.value)}
          />
        </label>
        <label className="dr-impl-9342c3-c88">
          {copyText("app/features/workspace/impl.105")}
          <input
            className="dr-impl-9342c3-c119"
            value={draft.shortDramaType}
            onChange={(event) => set("shortDramaType", event.target.value)}
          />
        </label>
        <label className="dr-impl-9342c3-c88">
          {copyText("app/features/workspace/impl.106")}
          <input
            className="dr-impl-9342c3-c119"
            inputMode="numeric"
            value={draft.targetWordCount}
            onChange={(event) => set("targetWordCount", event.target.value)}
          />
        </label>
        <label className="dr-impl-9342c3-c88">
          {copyText("app/features/workspace/impl.107")}
          <input
            className="dr-impl-9342c3-c119"
            inputMode="numeric"
            value={draft.targetEpisodeCount}
            onChange={(event) => set("targetEpisodeCount", event.target.value)}
          />
        </label>
        {fields.map(([key, label, placeholder]) => (
          <label key={key} className="dr-impl-9342c3-c88">
            {label}
            <input
              className="dr-impl-9342c3-c119"
              placeholder={placeholder}
              value={draft[key]}
              onChange={(event) => set(key, event.target.value)}
            />
          </label>
        ))}
      </div>
      <label className="dr-impl-9342c3-c82">
        {copyText("app/features/workspace/impl.108")}
        <textarea
          className="dr-impl-9342c3-c120"
          value={draft.synopsis}
          onChange={(event) => set("synopsis", event.target.value)}
        />
      </label>
      <label className="dr-impl-9342c3-c82">
        {copyText("app/features/workspace/impl.109")}
        <textarea
          className="dr-impl-9342c3-c120"
          value={draft.productionBrief}
          onChange={(event) => set("productionBrief", event.target.value)}
        />
      </label>
      <ProjectDerivationPanel project={props.project} />
    </section>
  );
}

const DERIVATION_TARGET: Partial<Record<ProjectMode, ProjectMode>> = {
  series_longform: "single_season",
  single_season: "series_longform",
  personal_theater: "single_season",
  creator_channel: "personal_theater",
};

function ProjectDerivationPanel(props: { project: Project }) {
  const client = useStudio();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const session = useStudioSession();
  const targetMode = DERIVATION_TARGET[props.project.mode];
  const [title, setTitle] = useState("");
  const [seasonId, setSeasonId] = useState("");
  const [preview, setPreview] = useState<ProjectDerivationPreview>();
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState<string>();
  const { data: seasons } = useQuery({
    queryKey: ["seasons", props.project.id, "derivation"],
    queryFn: () => client.seasons.list(props.project.id),
    enabled: props.project.mode === "series_longform",
  });

  useEffect(() => {
    setTitle("");
    setSeasonId("");
    setPreview(undefined);
    setNotice(undefined);
  }, [props.project.id]);

  if (!targetMode) return null;
  const needsSeason = props.project.mode === "series_longform";
  const canPreview = !needsSeason || Boolean(seasonId);
  const createPreview = async () => {
    if (!canPreview) return;
    setWorking(true);
    setNotice(undefined);
    try {
      const value = await client.projects.previewDerivation(props.project.id, {
        targetMode,
        ...(title.trim() ? { title: title.trim() } : {}),
        ...(seasonId ? { seasonId } : {}),
      });
      setPreview(value);
    } catch (cause) {
      setNotice(message(cause));
    } finally {
      setWorking(false);
    }
  };
  const commit = async () => {
    if (!preview?.supported) return;
    setWorking(true);
    setNotice(undefined);
    try {
      const result = await client.projects.commitDerivation(
        props.project.id,
        preview.id,
      );
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      session.selectProject(result.project.id);
      navigate(`/projects/${result.project.id}`);
    } catch (cause) {
      setNotice(message(cause));
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="dr-impl-9342c3-c121">
      <p className="dr-impl-9342c3-c122 studio-eyebrow">
        {copyText("app/features/workspace/impl.110")}
      </p>
      <div className="dr-impl-9342c3-c123">
        <div>
          <h3 className="dr-impl-9342c3-c3">
            {copyText("app/features/workspace/impl.111")}
            {projectModeLabel(targetMode)}
          </h3>
          <p className="dr-impl-9342c3-c124">
            {copyText("app/features/workspace/impl.112")}
          </p>
        </div>
        {props.project.derivedFromProjectId ? (
          <span className="dr-impl-9342c3-c125">
            {copyText("app/features/workspace/impl.113")}
          </span>
        ) : null}
      </div>
      <div className="dr-impl-9342c3-c118">
        {needsSeason ? (
          <label className="dr-impl-9342c3-c88">
            {copyText("app/features/workspace/impl.114")}
            <Select
              aria-label={copyText("app/features/workspace/impl.114")}
              placeholder={copyText("app/features/workspace/impl.115")}
              value={seasonId}
              options={(seasons?.items ?? []).map((season) => ({
                value: season.id,
                label: season.title,
              }))}
              onValueChange={(value) => {
                setSeasonId(value);
                setPreview(undefined);
              }}
            />
            {seasons && seasons.items.length === 0 ? (
              <span className="dr-impl-9342c3-c23">
                {copyText("app/features/workspace/impl.116")}
              </span>
            ) : null}
          </label>
        ) : null}
        <label className="dr-impl-9342c3-c88">
          {copyText("app/features/workspace/impl.117")}
          <Input
            placeholder={copyText("app/features/workspace/impl.151", {
              p1: props.project.title,
              p2: projectModeLabel(targetMode),
            })}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setPreview(undefined);
            }}
          />
        </label>
      </div>
      {preview ? (
        <div className="dr-impl-9342c3-c126">
          <p className="dr-impl-9342c3-c7">
            {copyText("app/features/workspace/impl.118")}
            {preview.title}
          </p>
          <p className="dr-impl-9342c3-c127">
            {copyText("app/features/workspace/impl.119")}
            {projectModeLabel(preview.targetMode)}
            {copyText("app/features/workspace/impl.120")}
            {new Date(preview.expiresAt).toLocaleTimeString("zh-CN", {
              hour: "2-digit",
              minute: "2-digit",
            })}
            {copyText("app/features/workspace/impl.121")}
          </p>
          {preview.reason ? (
            <InlineNotice tone="warning" className="dr-impl-9342c3-c94">
              {preview.reason}
            </InlineNotice>
          ) : null}
        </div>
      ) : null}
      {notice ? (
        <InlineNotice tone="danger" className="dr-impl-9342c3-c94">
          {notice}
        </InlineNotice>
      ) : null}
      <div className="dr-impl-9342c3-c47">
        <Button
          variant="secondary"
          disabled={working || !canPreview}
          onClick={() => void createPreview()}
        >
          {working && !preview ? "正在生成预览…" : "预览派生项目"}
        </Button>
        {preview?.supported ? (
          <Button disabled={working} onClick={() => void commit()}>
            {working ? "正在创建…" : "确认创建派生项目"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function ProjectActivityPanel(props: { projectId: string }) {
  const client = useStudio();
  const { data: tasks = [] } = useQuery({
    queryKey: ["project-activity", props.projectId],
    queryFn: client.tasks.list,
    refetchInterval: 15_000,
  });
  const recent = tasks
    .filter((task) => task.projectId === props.projectId)
    .slice(0, 5);
  return (
    <section className="dr-impl-9342c3-c128">
      <div className="dr-impl-9342c3-c129">
        <div>
          <h2 className="dr-impl-9342c3-c3">
            {copyText("app/features/workspace/impl.122")}
          </h2>
          <p className="dr-impl-9342c3-c4">
            {copyText("app/features/workspace/impl.123")}
          </p>
        </div>
        <Link className="dr-impl-9342c3-c130" to="/tasks">
          {copyText("app/features/workspace/impl.124")}
        </Link>
      </div>
      <div className="dr-impl-9342c3-c131">
        {recent.map((task) => (
          <article key={task.id} className="dr-impl-9342c3-c132">
            <p className="dr-impl-9342c3-c133">{task.title}</p>
            <p className="dr-impl-9342c3-c18">
              {task.kind === "quality-check" ||
              task.kind === "creative_diagnostics"
                ? "历史记录 · 质量未认证"
                : (TASK_STATUS_LABELS[task.status] ?? "未知状态")}
            </p>
          </article>
        ))}
        {!recent.length && (
          <p className="dr-impl-9342c3-c97">
            {copyText("app/features/workspace/impl.125")}
          </p>
        )}
      </div>
    </section>
  );
}

export function ContentVersionPanel(props: {
  projectId: string;
  onRestored(): void;
}) {
  const client = useStudio();
  const queryClient = useQueryClient();
  const { data: versions = [], error } = useQuery({
    queryKey: ["content-versions", props.projectId],
    queryFn: () => client.contentVersions.list(props.projectId),
  });
  const [notice, setNotice] = useState<string>();
  const restore = async (item: DomainEntity) => {
    const payload = recordPayload(item.payload);
    const kind = String(payload["目标类型"] ?? "内容");
    // Restoring first saves the current content as a checkpoint, so it is
    // reversible and needs no confirmation.
    try {
      await client.contentVersions.restore(item.id);
      setNotice(`已恢复检查点；恢复前的${kind}已另存为新的检查点。`);
      props.onRestored();
      await queryClient.invalidateQueries({
        queryKey: ["content-versions", props.projectId],
      });
    } catch (cause) {
      setNotice(message(cause));
    }
  };
  if (!versions.length && !error) return null;
  return (
    <section className="dr-impl-9342c3-c128">
      <div>
        <h2 className="dr-impl-9342c3-c3">
          {copyText("app/features/workspace/impl.126")}
        </h2>
        <p className="dr-impl-9342c3-c4">
          {copyText("app/features/workspace/impl.127")}
        </p>
      </div>
      {error && <p className="dr-impl-9342c3-c134">{message(error)}</p>}
      {notice && <p className="dr-impl-9342c3-c135">{notice}</p>}
      <div className="dr-impl-9342c3-c136">
        {versions.slice(0, 8).map((item) => {
          const payload = recordPayload(item.payload);
          return (
            <article key={item.id} className="dr-impl-9342c3-c137">
              <div>
                <p className="dr-impl-9342c3-c21">{item.title}</p>
                <p className="dr-impl-9342c3-c18">
                  {String(payload["目标类型"] ?? "内容")} ·{" "}
                  {String(payload["来源"] ?? "自动保存")}
                </p>
              </div>
              <BareButton
                className="dr-impl-9342c3-c138"
                onClick={() => void restore(item)}
              >
                {copyText("app/features/workspace/impl.128")}
              </BareButton>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function sourceTypeLabel(
  type: SourceImportPreview["sourceType"],
): string {
  const labels: Record<SourceImportPreview["sourceType"], string> = {
    txt: "文本",
    markdown: "Markdown 文档",
    docx: "Word 文档",
    epub: "电子书",
    "script-json": "结构化剧本",
    draft: "草稿文本",
  };
  return labels[type];
}

export const STORY_BIBLE_SIDECAR_DOMAINS = [
  "characters",
  "character-states",
  "story-bible",
  "outlines",
  "story-events",
  "foreshadowings",
  "visual-assets",
  "visual-settings",
  "assets",
  "chapter-memories",
] as const;

export function StoryBibleSidecar(props: {
  projectId: string;
  context: StoryBibleContext;
  embedded?: boolean;
}) {
  const client = useStudio();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [wide, setWide] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [selectedFields, setSelectedFields] = useState<
    Record<string, string[]>
  >({});
  const { data: records = [], error: recordsError } = useQuery({
    queryKey: ["story-bible-sidecar-records", props.projectId],
    queryFn: async () =>
      (
        await Promise.all(
          STORY_BIBLE_SIDECAR_DOMAINS.map((domain) =>
            client.resources.list(domain, props.projectId),
          ),
        )
      ).flat(),
  });
  const { data: changeSets = [] } = useQuery({
    queryKey: ["story-bible-change-sets", props.projectId],
    queryFn: () => client.storyBible.list(props.projectId),
  });
  const { data: staleMarks = [] } = useQuery({
    queryKey: ["story-bible-stale", props.projectId],
    queryFn: () => client.storyBible.stale(props.projectId),
  });
  const { data: preferences = [] } = useQuery({
    queryKey: ["story-bible-sidecar-preferences", props.projectId],
    queryFn: () =>
      client.resources.list("story-bible-sidecar-preferences", props.projectId),
  });
  const preference = preferences[0];
  const preferencePayload = preference ? recordPayload(preference.payload) : {};
  const pinned = Array.isArray(preferencePayload["固定标识"])
    ? preferencePayload["固定标识"].filter(
        (value): value is string => typeof value === "string",
      )
    : [];
  useEffect(() => {
    if (!preference) return;
    setCollapsed(preferencePayload["已折叠"] === true);
    setWide(preferencePayload["宽度"] === "宽");
  }, [preference?.id, preference?.version]);
  const model = buildStoryBibleSidecar({
    context: props.context,
    records,
    changeSets,
    staleMarks,
  });
  const storyBiblePath = `/create?projectId=${encodeURIComponent(props.projectId)}${
    props.context.kind === "chapter"
      ? `&chapterId=${encodeURIComponent(props.context.id)}`
      : ""
  }`;
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["story-bible-sidecar-records", props.projectId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["story-bible-change-sets", props.projectId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["story-bible-stale", props.projectId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["story-bible-sidecar-preferences", props.projectId],
      }),
    ]);
  };
  const savePreference = async (patch: Record<string, unknown>) => {
    const payload = { ...preferencePayload, ...patch };
    if (preference)
      await client.resources.update(
        "story-bible-sidecar-preferences",
        preference.id,
        {
          title: preference.title,
          payload,
          version: preference.version,
        },
      );
    else
      await client.resources.create("story-bible-sidecar-preferences", {
        projectId: props.projectId,
        title: "Story Bible 侧栏偏好",
        payload,
      });
    await refresh();
  };
  const updateCollapsed = async (next: boolean) => {
    setCollapsed(next);
    try {
      await savePreference({ 已折叠: next, 宽度: wide ? "宽" : "常规" });
    } catch (cause) {
      setCollapsed(!next);
      setNotice(message(cause));
    }
  };
  const updateWide = async (next: boolean) => {
    setWide(next);
    try {
      await savePreference({ 已折叠: collapsed, 宽度: next ? "宽" : "常规" });
    } catch (cause) {
      setWide(!next);
      setNotice(message(cause));
    }
  };
  const togglePin = async (id: string) => {
    const next = pinned.includes(id)
      ? pinned.filter((item) => item !== id)
      : [...pinned, id];
    try {
      await savePreference({
        固定标识: next,
        已折叠: collapsed,
        宽度: wide ? "宽" : "常规",
      });
    } catch (cause) {
      setNotice(message(cause));
    }
  };
  const queue = async () => {
    if (props.context.kind !== "chapter") return;
    try {
      await client.storyBible.queue({
        projectId: props.projectId,
        chapterId: props.context.id,
      });
      setNotice("已生成待确认变更草案，请先核对字段差异。");
      await refresh();
    } catch (cause) {
      setNotice(message(cause));
    }
  };
  const apply = async (item: StoryBibleChangeSet) => {
    const fields =
      selectedFields[item.id] ?? item.preview.fields.map((field) => field.key);
    if (!fields.length) {
      setNotice("请至少选择一个待采用字段。");
      return;
    }
    if (
      !(await confirmDialog(
        "采用后只会写入所选的章节记忆字段，不会修改正文。确定采用吗？",
      ))
    )
      return;
    try {
      await client.storyBible.apply(item.id, { fields });
      setNotice("已采用所选字段，并保留可撤销记录。");
      await refresh();
    } catch (cause) {
      setNotice(message(cause));
      await refresh();
    }
  };
  const undo = async (item: StoryBibleChangeSet) => {
    if (
      !(await confirmDialog(
        "撤销会删除此更新草案创建的章节记忆，不会修改正文。确定撤销吗？",
      ))
    )
      return;
    try {
      await client.storyBible.undo(item.id);
      setNotice("已撤销此更新草案创建的资料。");
      await refresh();
    } catch (cause) {
      setNotice(message(cause));
    }
  };
  const setStatus = async (item: StoryBibleChangeSet, status: "discarded") => {
    try {
      await client.storyBible.setStatus(item.id, status);
      setNotice("已丢弃该变更草案。");
      await refresh();
    } catch (cause) {
      setNotice(message(cause));
    }
  };
  const toggleField = (item: StoryBibleChangeSet, key: string) => {
    const current =
      selectedFields[item.id] ?? item.preview.fields.map((field) => field.key);
    setSelectedFields((previous) => ({
      ...previous,
      [item.id]: current.includes(key)
        ? current.filter((field) => field !== key)
        : [...current, key],
    }));
  };
  const visible = model.items
    .filter((item) =>
      `${item.group} ${item.title} ${item.text}`
        .toLocaleLowerCase("zh-CN")
        .includes(query.trim().toLocaleLowerCase("zh-CN")),
    )
    .sort(
      (left, right) =>
        Number(pinned.includes(right.id)) - Number(pinned.includes(left.id)),
    );
  const isCollapsed = props.embedded ? false : collapsed;
  return (
    <aside
      className={
        props.embedded
          ? "dr-impl-9342c3-c139"
          : `dr-impl-9342c3-c140 ${collapsed ? "dr-impl-9342c3-k8" : wide ? "dr-impl-9342c3-k9" : "dr-impl-9342c3-k10"}`
      }
      aria-label={copyText("app/features/workspace/impl.129")}
    >
      <div className="dr-impl-9342c3-c141">
        {!isCollapsed && (
          <div>
            <p className="dr-impl-9342c3-c23">
              {copyText("app/features/workspace/impl.130")}
              {props.context.kind === "chapter" ? "章节" : "剧本"}
              {copyText("app/features/workspace/impl.131")}
            </p>
            <h2 className="dr-impl-9342c3-c50">
              {copyText("app/features/workspace/impl.132")}
            </h2>
          </div>
        )}
        {!props.embedded && (
          <div className="dr-impl-9342c3-c142">
            {!isCollapsed && (
              <BareButton
                className="dr-impl-9342c3-c143"
                onClick={() => void updateWide(!wide)}
              >
                {wide ? "窄" : "宽"}
              </BareButton>
            )}
            <BareButton
              className="dr-impl-9342c3-c143"
              aria-expanded={!isCollapsed}
              onClick={() => void updateCollapsed(!collapsed)}
            >
              {isCollapsed ? "展开" : "折叠"}
            </BareButton>
          </div>
        )}
      </div>
      {!isCollapsed && (
        <>
          <input
            className="dr-impl-9342c3-c144"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={copyText("app/features/workspace/impl.133")}
            aria-label={copyText("app/features/workspace/impl.134")}
          />
          <div className="dr-impl-9342c3-c145">
            <Link className="dr-impl-9342c3-c146" to={storyBiblePath}>
              {copyText("app/features/workspace/impl.135")}
            </Link>
            {props.context.kind === "chapter" && (
              <BareButton className="dr-impl-9342c3-c146" onClick={() => void queue()}>
                {copyText("app/features/workspace/impl.136")}
              </BareButton>
            )}
          </div>
          {notice && (
            <p className="dr-impl-9342c3-c147" role="status">
              {notice}
            </p>
          )}
          {recordsError && (
            <p className="dr-impl-9342c3-c148" role="alert">
              {copyText("app/features/workspace/impl.137")}
            </p>
          )}
          {model.staleMarks.length > 0 && (
            <p className="dr-impl-9342c3-c148">
              {copyText("app/features/workspace/impl.138")}
              {model.staleMarks.map((mark) => mark.reason).join("；")}
            </p>
          )}
          <div
            className={clsx("dr-impl-9342c3-c149", props.embedded ? "" : "dr-impl-9342c3-k11")}
            aria-live="polite"
          >
            {visible.map((item) => (
              <article key={item.id} className="dr-impl-9342c3-c150">
                <div className="dr-impl-9342c3-c141">
                  <div>
                    <p className="dr-impl-9342c3-c151">
                      {item.group} · {sidecarStateLabel(item.state)}
                    </p>
                    <p className="dr-impl-9342c3-c152">{item.title}</p>
                  </div>
                  <BareButton
                    className="dr-impl-9342c3-c146"
                    onClick={() => void togglePin(item.id)}
                  >
                    {pinned.includes(item.id) ? "取消固定" : "固定"}
                  </BareButton>
                </div>
                <p className="dr-impl-9342c3-c153">{item.text}</p>
                <p className="dr-impl-9342c3-c154">
                  {copyText("app/features/workspace/impl.139")}
                  {item.sourceId.slice(0, 8)}
                  {item.sourceVersion !== undefined
                    ? ` · v${item.sourceVersion}`
                    : ""}{" "}
                  ·{" "}
                  <Link className="dr-impl-9342c3-c146" to={storyBiblePath}>
                    {copyText("app/features/workspace/impl.140")}
                  </Link>
                </p>
              </article>
            ))}
            {!visible.length && (
              <p className="dr-impl-9342c3-c155">
                {copyText("app/features/workspace/impl.141")}
              </p>
            )}
          </div>
          {model.relevantChangeSets.length > 0 && (
            <div className="dr-impl-9342c3-c136">
              <p className="dr-impl-9342c3-c156">
                {copyText("app/features/workspace/impl.142")}
              </p>
              {model.relevantChangeSets.map((item) => (
                <div key={item.id} className="dr-impl-9342c3-c150">
                  <p>{item.summary}</p>
                  <p className="dr-impl-9342c3-c157">
                    {copyText("app/features/workspace/impl.143")}
                    {item.sourceVersion} ·{" "}
                    {sidecarStateLabel(
                      item.status === "draft"
                        ? "suggested"
                        : item.status === "applied"
                          ? "confirmed"
                          : item.status === "stale"
                            ? "stale"
                            : "authoritative",
                    )}
                  </p>
                  {item.conflictNotes.length > 0 && (
                    <p className="dr-impl-9342c3-c158">
                      {copyText("app/features/workspace/impl.144")}
                      {item.conflictNotes.join("；")}
                    </p>
                  )}
                  {item.status === "draft" && (
                    <details className="dr-impl-9342c3-c159">
                      <summary className="dr-impl-9342c3-c160">
                        {copyText("app/features/workspace/impl.145")}
                      </summary>
                      <div className="dr-impl-9342c3-c161">
                        {item.preview.fields.map((field) => {
                          const fields =
                            selectedFields[item.id] ??
                            item.preview.fields.map((entry) => entry.key);
                          return (
                            <label key={field.key} className="dr-impl-9342c3-c31">
                              <input
                                type="checkbox"
                                checked={fields.includes(field.key)}
                                onChange={() => toggleField(item, field.key)}
                              />
                              <span>
                                <b>{field.key}</b>：{field.value}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </details>
                  )}
                  {item.status === "draft" && (
                    <div className="dr-impl-9342c3-c162">
                      <BareButton
                        className="dr-impl-9342c3-c146"
                        onClick={() => void apply(item)}
                      >
                        {copyText("app/features/workspace/impl.146")}
                      </BareButton>
                      <BareButton
                        className="dr-impl-9342c3-c163"
                        onClick={() => void setStatus(item, "discarded")}
                      >
                        {copyText("app/features/workspace/impl.147")}
                      </BareButton>
                    </div>
                  )}
                  {["applied", "stale"].includes(item.status) && (
                    <BareButton
                      className="dr-impl-9342c3-c164"
                      onClick={() => void undo(item)}
                    >
                      {copyText("app/features/workspace/impl.148")}
                    </BareButton>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </aside>
  );
}

export function sidecarStateLabel(
  state: ReturnType<typeof buildStoryBibleSidecar>["items"][number]["state"],
) {
  return {
    authoritative: "权威事实",
    confirmed: "人工确认",
    suggested: "AI 建议",
    stale: "来源已变化",
  }[state];
}

export function importWarning(value: string): string {
  return /[A-Za-z]{3,}/.test(value)
    ? "导入内容存在需要人工复核的格式或结构问题。"
    : value;
}
