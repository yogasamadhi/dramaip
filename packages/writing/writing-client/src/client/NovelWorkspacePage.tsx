import { useEffect, useRef, useState } from "react";
import type { Context } from "@deepseek-ai/cordis";
import { Button } from "@dramaip/infra-ui-primitives";
import type {
  PropsLocale,
  PropsRenderSlots,
  PropsRuntime,
} from "@dramaip/infra-ui-slots";
import type {
  LegacyNovelSection,
  LegacyNovelWorkspace,
  LegacyOutlineMode,
  LegacyProjectMode,
} from "@dramaip/workspace-studio-client/client/contract";
import type {} from "@dramaip/system-system/remote";
import type {} from "@dramaip/workspace-workspace/remote";
import { RouteLink } from "./WritingHomePage.tsx";
import "./Writing.css";

/** The sections, in the order the header offers them. */
const NAV_SECTIONS: readonly LegacyNovelSection[] = [
  "plan",
  "chapters",
  "outlines",
  "library",
  "more",
];
/** The parts of 资料, in the order its tabs offer them. */
const LIBRARY_SECTIONS: readonly LegacyNovelSection[] = [
  "characters",
  "settings",
  "story-bible",
];
/** Every section an address may name; old deep links keep working. */
const SECTIONS: readonly LegacyNovelSection[] = [
  ...NAV_SECTIONS,
  ...LIBRARY_SECTIONS,
];

/** The section a body is laid out for: 资料 opens on its first part. */
const shownSection = (section: LegacyNovelSection): LegacyNovelSection =>
  section === "library" ? "characters" : section;
const OUTLINE_MODES: readonly LegacyOutlineMode[] = ["book", "chapter", "arc"];

/** What the import and export menu exports, in its order. */
const EXPORTS = [
  "markdown",
  "novel-txt",
  "novel-docx",
  "submission-markdown",
  "submission-json",
  "json",
  "script",
  "storyboard",
  "delivery",
] as const;
type ExportFormat = (typeof EXPORTS)[number];
/** Script and video material: not offered for a novel-only project. */
const DOWNSTREAM_EXPORTS: ReadonlySet<ExportFormat> = new Set([
  "script",
  "storyboard",
  "delivery",
]);
/** Exports made through the checked manuscript dialog, by its format. */
const MANUSCRIPT_EXPORTS: Partial<
  Record<ExportFormat, "markdown" | "json" | "txt" | "docx">
> = {
  "novel-txt": "txt",
  "novel-docx": "docx",
  "submission-markdown": "markdown",
  "submission-json": "json",
};

/** Full component props of the `/projects/:projectId` page. */
export type NovelWorkspacePageProps = PropsRuntime<"studio.route"> &
  PropsRenderSlots<
    "writing.section" | "writing.banner" | "writing.manuscript"
  > &
  PropsLocale<"writing"> & {
    workspace: Context["remote"]["workspace"];
    system: Context["remote"]["system"];
  };

const pick = <T extends string>(
  values: readonly T[],
  value: string | null,
): T | undefined => values.find((item) => item === value);

/**
 * The novel workspace: reads the project and chapter the address names,
 * offers its sections, its import and export menu and its mode guide, and
 * lays out the chosen section's `writing.section` entry.
 */
export function NovelWorkspacePage(props: NovelWorkspacePageProps) {
  const { t, navigate } = props;
  const { params } = props.useRoute();
  const novel = props.useNovelWorkspace(params.projectId ?? "");
  if (novel.status !== "ready" || novel.project === undefined)
    return novel.status === "failed" ? (
      <section className="dr-writing-card">
        <p role="alert">
          {t("workspace.failed", { message: novel.error ?? "" })}
        </p>
        <RouteLink navigate={navigate} to="/write" className="dr-writing-link">
          {t("workspace.failed.back")}
        </RouteLink>
      </section>
    ) : (
      <p role="status" className="dr-writing-muted">
        {t("workspace.loading")}
      </p>
    );
  return <NovelWorkspace {...props} novel={novel} project={novel.project} />;
}

function NovelWorkspace(
  props: NovelWorkspacePageProps & {
    novel: LegacyNovelWorkspace;
    project: NonNullable<LegacyNovelWorkspace["project"]>;
  },
) {
  const { t, navigate, renderSlot, workspace, system, novel, project } = props;
  const { search } = props.useRoute();
  const query = new URLSearchParams(search);
  const requestedSection = pick(SECTIONS, query.get("section"));
  const requestedOutline = pick(OUTLINE_MODES, query.get("outlineMode"));
  const manuscriptId = query.get("manuscriptId");
  const [writingFocus, setWritingFocus] = useState(false);
  const focusToggle = useRef<HTMLButtonElement>(null);
  const [chosen, setSection] = useState<LegacyNovelSection>(
    requestedSection ?? "chapters",
  );
  const section = shownSection(chosen);
  const inLibrary = LIBRARY_SECTIONS.includes(section);
  const focused = writingFocus && section === "chapters";
  useEffect(() => {
    if (!focused) return;
    const leave = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        document.querySelector(
          '[role="dialog"][data-state="open"], dialog[open]',
        )
      )
        return;
      event.preventDefault();
      setWritingFocus(false);
      focusToggle.current?.focus();
    };
    window.addEventListener("keydown", leave);
    return () => window.removeEventListener("keydown", leave);
  }, [focused]);
  const [outlineMode, setOutlineMode] = useState(requestedOutline ?? "book");
  useEffect(() => {
    if (requestedSection) setSection(requestedSection);
  }, [requestedSection]);
  useEffect(() => {
    if (requestedOutline) setOutlineMode(requestedOutline);
  }, [requestedOutline]);
  const [manuscript, setManuscript] = useState<
    "markdown" | "json" | "txt" | "docx"
  >();
  useEffect(() => {
    if (manuscriptId) setManuscript("markdown");
  }, [manuscriptId]);
  const [exporting, setExporting] = useState<ExportFormat>();
  const [exportNotice, setExportNotice] = useState<{
    tone: "success" | "danger";
    text: string;
  }>();
  const open = (next: LegacyNovelSection, mode?: LegacyOutlineMode) => {
    if (mode) setOutlineMode(mode);
    setSection(next);
    if (inLibrary !== LIBRARY_SECTIONS.includes(shownSection(next))) {
      query.set("section", next);
      navigate(`/projects/${encodeURIComponent(project.id)}?${query}`);
    }
  };
  const exportProject = async (format: ExportFormat) => {
    const manuscriptFormat = MANUSCRIPT_EXPORTS[format];
    if (manuscriptFormat) {
      setManuscript(manuscriptFormat);
      return;
    }
    // The manuscript dialog makes these; the project export never does.
    if (format === "novel-txt" || format === "novel-docx") return;
    setExporting(format);
    setExportNotice(undefined);
    const document = await workspace.exportsProject(project.id, format);
    const saved = document.ok
      ? await system.saveTextFile({
          suggestedName: document.value.fileName,
          content: document.value.content,
        })
      : document;
    setExporting(undefined);
    setExportNotice(
      saved.ok
        ? {
            tone: "success",
            text: t(saved.value.saved ? "io.saved" : "io.cancelled"),
          }
        : { tone: "danger", text: saved.error.message },
    );
  };
  const owner = { record: novel.record, outlineMode, open };
  const tools = `/projects/${project.id}/tools`;
  return (
    <div className="dr-writing-workspace" data-writing-focus={focused || undefined}>
      {manuscript &&
        renderSlot(
          "writing.manuscript",
          {
            projectId: project.id,
            format: manuscript,
            previewId: manuscriptId ?? undefined,
            onSaved: () =>
              setExportNotice({
                tone: "success",
                text: t("io.manuscript.saved"),
              }),
            onClose: () => {
              setManuscript(undefined);
              if (manuscriptId) {
                const next = new URLSearchParams(search);
                next.delete("manuscriptId");
                navigate(`/projects/${project.id}?${next}`);
              }
            },
          },
          { entryKey: "dialog" },
        )}
      <header className={`dr-writing-bar app-drag-region`}>
        <Button
          variant="ghost"
          size="sm"
          className="dr-writing-barButton"
          onClick={() => navigate("/write")}
        >
          {t("workspace.back")}
        </Button>
        <div className="dr-writing-barTitle">
          <h1 className="dr-writing-projectName">{project.title}</h1>
          <p className="dr-writing-barMeta">
            {t("workspace.chapters", { count: novel.chapterCount })}
          </p>
        </div>
        <nav aria-label={t("workspace.nav")} className="dr-writing-sections">
          {NAV_SECTIONS.map((value) => {
            const on = section === value || (value === "library" && inLibrary);
            return (
              <button
                key={value}
                type="button"
                aria-current={on ? "page" : undefined}
                className={on ? "dr-writing-sectionOn" : "dr-writing-section"}
                onClick={() => open(value)}
              >
                {t(`section.${value}`)}
              </button>
            );
          })}
        </nav>
        <RouteLink navigate={navigate} to={tools} className="dr-writing-toolsLink">
          {t("workspace.tools")}
        </RouteLink>
        {section === "chapters" && (
          <Button
            ref={focusToggle}
            variant="secondary"
            size="sm"
            aria-pressed={focused}
            onClick={() => setWritingFocus((value) => !value)}
            className="dr-writing-focusToggle"
          >
            {focused ? "退出聚焦" : "聚焦写作"}
          </Button>
        )}
        <IoMenu
          t={t}
          novelOnly={project.mode === "series_longform"}
          exporting={exporting}
          onImport={() => navigate(`${tools}/import`)}
          onTools={() => navigate(tools)}
          onExport={(format) => void exportProject(format)}
        />
      </header>
      {(novel.error !== undefined || exportNotice) && (
        <div className="dr-writing-notices">
          {novel.error !== undefined && (
            <p role="alert" className="dr-writing-danger">
              {novel.error}
            </p>
          )}
          {exportNotice && (
            <p
              role={exportNotice.tone === "danger" ? "alert" : "status"}
              className={
                exportNotice.tone === "danger" ? "dr-writing-danger" : "dr-writing-success"
              }
            >
              {exportNotice.text}
            </p>
          )}
        </div>
      )}
      {!focused && (
        <ModeGuide t={t} navigate={navigate} mode={project.mode} to={tools} />
      )}
      {!focused && renderSlot("writing.banner", owner)}
      {section === "chapters" ? (
        <div className="dr-writing-chaptersBody">
          {renderSlot("writing.section", owner, { entryKey: section })}
        </div>
      ) : (
        <div className="dr-writing-sectionBody">
          <div className="dr-writing-sectionInner">
            {inLibrary && (
              <nav aria-label={t("library.nav")} className="dr-writing-libraryTabs">
                {LIBRARY_SECTIONS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-current={section === value ? "page" : undefined}
                    className={
                      section === value ? "dr-writing-libraryTabOn" : "dr-writing-libraryTab"
                    }
                    onClick={() => open(value)}
                  >
                    {t(`section.${value}`)}
                  </button>
                ))}
              </nav>
            )}
            {renderSlot("writing.section", owner, { entryKey: section })}
          </div>
        </div>
      )}
    </div>
  );
}

/** The import and export menu of the workspace header. */
function IoMenu(props: {
  t: NovelWorkspacePageProps["t"];
  /** A novel-only project is not offered script or video material. */
  novelOnly: boolean;
  exporting: ExportFormat | undefined;
  onImport(): void;
  onTools(): void;
  onExport(format: ExportFormat): void;
}) {
  const { t } = props;
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !root.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  return (
    <div ref={root} className="dr-writing-menuRoot">
      <Button
        variant="outline"
        size="sm"
        className="dr-writing-barButtonRaised"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {t("io.menu")}
      </Button>
      {open && (
        <div role="menu" aria-label={t("io.menu")} className="dr-writing-menu">
          <button
            type="button"
            role="menuitem"
            className="dr-writing-menuItem"
            onClick={choose(props.onImport)}
          >
            {t("io.import")}
          </button>
          <button
            type="button"
            role="menuitem"
            className="dr-writing-menuItem"
            onClick={choose(props.onTools)}
          >
            {t("io.tools")}
          </button>
          {EXPORTS.filter(
            (format) => !props.novelOnly || !DOWNSTREAM_EXPORTS.has(format),
          ).map((format) => (
            <button
              key={format}
              type="button"
              role="menuitem"
              className="dr-writing-menuItem"
              disabled={props.exporting !== undefined}
              onClick={choose(() => props.onExport(format))}
            >
              {props.exporting === format
                ? t("io.exporting")
                : t(`io.${format}`)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const GUIDE_DISMISSED_KEY = "dramaip-mode-guide-dismissed-v1";

function dismissedGuides(): string[] {
  try {
    const value = JSON.parse(
      window.localStorage.getItem(GUIDE_DISMISSED_KEY) ?? "[]",
    ) as unknown;
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

/** The per-mode workspace guide; once the author closes it, it stays closed. */
function ModeGuide(props: {
  t: NovelWorkspacePageProps["t"];
  navigate: (path: string) => void;
  mode: LegacyProjectMode;
  to: string;
}) {
  const { t, mode } = props;
  const [dismissed, setDismissed] = useState(() =>
    dismissedGuides().includes(mode),
  );
  if (dismissed) return null;
  return (
    <section className="dr-writing-guide">
      <div className="dr-writing-guideInner">
        <div className="dr-writing-guideText">
          <p className="dr-writing-guideTitle">{t(`guide.${mode}.title`)}</p>
          <p className="dr-writing-guideDetail">{t(`guide.${mode}.detail`)}</p>
        </div>
        <RouteLink navigate={props.navigate} to={props.to} className="dr-writing-link">
          {t(`guide.${mode}.action`)}
        </RouteLink>
        <Button
          variant="ghost"
          size="sm"
          className="dr-writing-guideClose"
          aria-label={t("guide.close")}
          onClick={() => {
            setDismissed(true);
            try {
              window.localStorage.setItem(
                GUIDE_DISMISSED_KEY,
                JSON.stringify([...dismissedGuides(), mode]),
              );
            } catch {
              // Storage is a convenience; the guide still closes for this view.
            }
          }}
        >
          <span aria-hidden="true" className="dr-writing-close" />
        </Button>
      </div>
    </section>
  );
}
