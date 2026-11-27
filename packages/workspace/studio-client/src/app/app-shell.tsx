import type { ComponentType } from "react";
import type { IconProps } from "@dramaip/infra-ui-primitives";
import {
  Button,
  Drawer,
  DropdownMenu,
  IconButton,
  Tooltip,
} from "@dramaip/infra-ui-primitives";
import { useTheme, type ThemeMode } from "./theme-mode";
import {
  IconShieldCheckOutlineRegular as BadgeCheck,
  IconChartOutlineRegular as BarChart3,
  IconBookOutlineRegular as BookOpenText,
  IconCheckOutlineRegular as Check,
  IconChevronDownOutlineRegular as ChevronDown,
  IconClapperboardOutlineRegular as Clapperboard,
  IconFilmOutlineRegular as Film,
  IconFolderOpenOutlineRegular as FolderKanban,
  IconLayoutOutlineRegular as LayoutDashboard,
  IconLibraryOutlineRegular as LibraryBig,
  IconLightbulbOutlineRegular as Lightbulb,
  IconChecklistOutlineRegular as ListTodo,
  IconFlatListOutlineRegular as Menu,
  IconDarkOutlineRegular as Moon,
  IconPanelLeftCloseOutlineRegular as PanelLeftClose,
  IconPanelLeftOpenOutlineRegular as PanelLeftOpen,
  IconPanelRightCloseOutlineRegular as PanelRightClose,
  IconSearchOutlineRegular as Search,
  IconSettingsOutlineRegular as Settings,
  IconSparkleRegular as Sparkles,
  IconLightOutlineRegular as Sun,
  IconEnhanceOutlineRegular as WandSparkles,
  IconCloseOutlineRegular as X,
  IconFollowsystemOutlineRegular as Monitor,
} from "@dramaip/infra-ui-primitives";
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "./router";
import { contextualNavigationTarget, useStudioSession } from "./studio-session";
import { useQuery } from "./query";
import { useStudioClient } from "./runtime-connection";
import { usesNovelWorkflow } from "./project-cockpit";
import { isDirectScriptProject } from "./project-intake";
import styles from "./app-shell.module.css";
import { copyText } from "./copy";
import { clsx } from "clsx";

export interface ShellNavigationItem {
  id: string;
  section: "main" | "secondary";
  order: number;
  label: string;
  to: string;
}

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemeMode;
  label: string;
  icon: typeof Sun;
}> = [
  { value: "system", label: "跟随系统", icon: Monitor },
  { value: "light", label: "浅色", icon: Sun },
  { value: "dark", label: "深色", icon: Moon },
];

const SHELL_LAYOUT_KEY = "dramaip-shell-layout:v3";
const LEGACY_SHELL_LAYOUT_KEYS = [
  "dramaip-shell-layout:v2",
  "dramaip-shell-layout:v1",
];
const NAV_ICON: Record<string, ComponentType<IconProps>> = {
  "/": LibraryBig,
  "/inspiration": Lightbulb,
  "/write": BookOpenText,
  "/create": WandSparkles,
  "/adapt": Clapperboard,
  "/produce": Film,
  "/review": BadgeCheck,
  "/insights": BarChart3,
  "/search": Search,
  "/tasks": ListTodo,
  "/pending": BadgeCheck,
  "/settings": Settings,
};
const PROJECT_ROUTES = new Set([
  "/write",
  "/create",
  "/adapt",
  "/produce",
  "/review",
]);
/**
 * A novel project is only for writing the novel. Adaptation, video production
 * and review/delivery belong to script and novel-to-script projects, so their
 * entries are not listed; the pages stay reachable by address.
 */
const NOVEL_HIDDEN_ROUTES = new Set(["/adapt", "/produce", "/review"]);
const GLOBAL_ROUTES = new Set([
  "/",
  "/inspiration",
  "/search",
  "/tasks",
  "/pending",
  "/insights",
  "/settings",
]);

function storedLayout(): {
  navigationCollapsed: boolean;
  assistantOpen: boolean;
} {
  try {
    const current = window.localStorage.getItem(SHELL_LAYOUT_KEY);
    const value = JSON.parse(
      current ??
        LEGACY_SHELL_LAYOUT_KEYS.map((key) =>
          window.localStorage.getItem(key),
        ).find((value) => value !== null) ??
        "null",
    ) as unknown;
    if (!value || typeof value !== "object")
      return { navigationCollapsed: false, assistantOpen: false };
    const record = value as Record<string, unknown>;
    return {
      navigationCollapsed:
        current !== null && record.navigationCollapsed === true,
      assistantOpen: record.assistantOpen === true,
    };
  } catch {
    return { navigationCollapsed: false, assistantOpen: false };
  }
}

function routeActive(pathname: string, target: string): boolean {
  if (target === "/") return pathname === "/";
  if (target === "/write")
    return (
      pathname.startsWith("/write") ||
      pathname.startsWith("/create") ||
      (pathname.startsWith("/projects/") && !pathname.includes("/tools/"))
    );
  return pathname.startsWith(target);
}

function appBarProjectModeLabel(mode: string): string {
  return (
    {
      series_longform: "系列长篇",
      single_season: "单季短剧",
      personal_theater: "AI 小剧场",
      creator_channel: "博主内容工作室",
    }[mode] ?? "创作项目"
  );
}

const ADAPTATION_TOOLS = new Set([
  "adaptation-diagnosis",
  "adaptation-strategy",
  "season-plan",
  "episode-development",
  "pilot",
  "series",
]);

/** Breadcrumb labels come from the same navigation contributions as the sidebar. */
function workAreaLabel(
  pathname: string,
  navigation: readonly ShellNavigationItem[],
): string {
  const labelFor = (to: string, fallback: string): string =>
    navigation.find((item) => item.to === to)?.label ?? fallback;
  const tool = /^\/projects\/[^/]+\/tools\/([^/?]+)/.exec(pathname)?.[1];
  if (tool === "cockpit") return "概览";
  if (tool && ADAPTATION_TOOLS.has(tool)) return labelFor("/adapt", "改编");
  if (tool === "review") return labelFor("/review", "审核交付");
  if (pathname.startsWith("/projects/")) return labelFor("/write", "故事");
  if (pathname.startsWith("/create"))
    return `${labelFor("/write", "故事")} / 创作分析`;
  const match = navigation
    .filter((item) => item.to !== "/" && pathname.startsWith(item.to))
    .sort((left, right) => right.to.length - left.to.length)[0];
  return match?.label ?? "项目库";
}

function objectTrail(search: string): Array<{ key: string; label: string }> {
  const params = new URLSearchParams(search);
  return [
    ["chapterId", "章节"],
    ["adaptationId", "改编方案"],
    ["episodeId", "分集"],
    ["scriptId", "剧本"],
    ["sceneId", "场景"],
    ["shotId", "镜头"],
  ].flatMap(([key, label]) => (params.get(key) ? [{ key, label }] : []));
}

export function ThemeMenu(props: { compact?: boolean }) {
  const { mode, resolvedTheme, setMode } = useTheme();
  const ActiveThemeIcon = resolvedTheme === "dark" ? Moon : Sun;
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        {props.compact ? (
          <IconButton
            aria-label={copyText("app/app-shell.1")}
            variant="ghost"
            size="sm"
          >
            <ActiveThemeIcon aria-hidden="true" className={styles.c1} />
          </IconButton>
        ) : (
          <Button variant="ghost" size="sm">
            <ActiveThemeIcon aria-hidden="true" className={styles.c2} />
            {copyText("app/app-shell.2")}
            <ChevronDown aria-hidden="true" className={styles.c3} />
          </Button>
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        align="end"
        aria-label={copyText("app/app-shell.3")}
      >
        <DropdownMenu.Label className={styles.c4}>
          {copyText("app/app-shell.3")}
        </DropdownMenu.Label>
        {THEME_OPTIONS.map((option) => {
          const Icon = option.icon;
          return (
            <DropdownMenu.Item
              key={option.value}
              onSelect={() => setMode(option.value)}
            >
              <Icon aria-hidden="true" className={styles.c5} />
              <span className={styles.c6}>{option.label}</span>
              {mode === option.value ? (
                <Check aria-hidden="true" className={styles.c7} />
              ) : null}
            </DropdownMenu.Item>
          );
        })}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

function NavigationLink(props: {
  item: ShellNavigationItem;
  to: string;
  active: boolean;
  collapsed: boolean;
  label?: string;
}) {
  const Icon = NAV_ICON[props.item.to] ?? LayoutDashboard;
  const label = props.label ?? props.item.label;
  return (
    <Tooltip
      label={label}
      delayMs={0}
      focusDelayMs={0}
      side="right"
      portal
      disabled={!props.collapsed}
    >
      <Link
        to={props.to}
        aria-label={label}
        aria-current={props.active ? "page" : undefined}
        className={clsx(styles.c8, props.active ? styles.k1 : "")}
      >
        <Icon aria-hidden="true" className={styles.c9} />
        <span className={styles.c10}>{label}</span>
      </Link>
    </Tooltip>
  );
}

export function AppShell(props: {
  children: ReactNode;
  assistant: ReactNode;
  navigation: readonly ShellNavigationItem[];
}) {
  const initialLayout = useMemo(storedLayout, []);
  const isMacOS = /Macintosh|Mac OS X/.test(window.navigator.userAgent);
  const [assistantOpen, setAssistantOpen] = useState(
    initialLayout.assistantOpen,
  );
  const [navigationCollapsed, setNavigationCollapsed] = useState(
    initialLayout.navigationCollapsed,
  );
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [wideAssistant, setWideAssistant] = useState(
    () => window.matchMedia("(min-width: 1280px)").matches,
  );
  const location = useLocation();
  const navigate = useNavigate();
  const { resolvedTheme } = useTheme();
  const {
    projects,
    activeProject,
    activeProjectId,
    activeProjectNotice,
    selectProject,
    lastProjectRoute,
    projectContext,
  } = useStudioSession();
  const sortedNavigation = [...props.navigation].sort(
    (left, right) => left.order - right.order,
  );
  const globalNavigation = sortedNavigation.filter((item) =>
    GLOBAL_ROUTES.has(item.to),
  );
  // Same rule as the project home page: a series project without any
  // adaptation is a novel project. Older series projects that already hold an
  // adaptation (and the built-in demo) keep their downstream entries.
  const client = useStudioClient();
  const seriesProject =
    activeProject?.mode === "series_longform" ? activeProject : undefined;
  const graphRead = useQuery({
    queryKey: ["production-graph", seriesProject?.id],
    queryFn: () => client.production.graph(seriesProject!.id),
    enabled: Boolean(seriesProject),
  });
  const novelProject = Boolean(
    seriesProject &&
    (!graphRead.data || usesNovelWorkflow(seriesProject, graphRead.data)),
  );
  const projectNavigation = sortedNavigation.filter(
    (item) =>
      PROJECT_ROUTES.has(item.to) &&
      !(novelProject && NOVEL_HIDDEN_ROUTES.has(item.to)),
  );
  const projectOverview = sortedNavigation.find((item) => item.to === "/");
  const trail = objectTrail(location.search);
  const routeQuery = new URLSearchParams(location.search);
  const inProjectTools = /^\/projects\/[^/]+\/tools\//.test(location.pathname);
  const workTool = location.pathname.split("/tools/")[1];
  const inStoryArchive =
    location.pathname.startsWith("/projects/") &&
    !inProjectTools &&
    ["library", "characters", "settings", "story-bible"].includes(
      routeQuery.get("section") ?? "",
    );
  const inScripts =
    location.pathname === "/adapt" &&
    ["scripts", "scenes", "shots"].includes(routeQuery.get("stage") ?? "");
  const mediaWorkbench =
    location.pathname === "/produce" ||
    (location.pathname === "/review" && routeQuery.get("stage") === "review");

  const windowTheme = mediaWorkbench ? "dark" : resolvedTheme;
  useEffect(() => {
    if (isMacOS) return;
    void client.host.setWindowTheme(windowTheme).catch(() => {
      // Rendering continues when the platform has no native overlay.
    });
  }, [client, isMacOS, windowTheme]);

  useEffect(() => {
    window.localStorage.setItem(
      SHELL_LAYOUT_KEY,
      JSON.stringify({ navigationCollapsed, assistantOpen }),
    );
  }, [assistantOpen, navigationCollapsed]);

  useEffect(() => {
    const open = () => setAssistantOpen(true);
    window.addEventListener("dramaip:open-assistant-conversation", open);
    return () =>
      window.removeEventListener("dramaip:open-assistant-conversation", open);
  }, []);

  useEffect(
    () => setMobileNavigationOpen(false),
    [location.pathname, location.search],
  );

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1280px)");
    const update = () => setWideAssistant(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const switchProject = (projectId: string): void => {
    selectProject(projectId);
    const remembered = lastProjectRoute(projectId);
    navigate(
      remembered ?? `/projects/${encodeURIComponent(projectId)}/tools/cockpit`,
    );
  };

  const searchTarget = activeProjectId
    ? `/search?projectId=${encodeURIComponent(activeProjectId)}`
    : "/search";
  useEffect(() => {
    const openSearch = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.key.toLowerCase() !== "k" ||
        !(event.metaKey || event.ctrlKey) ||
        document.querySelector("[data-chapter-layout]")
      )
        return;
      event.preventDefault();
      navigate(searchTarget);
    };
    window.addEventListener("keydown", openSearch);
    return () => window.removeEventListener("keydown", openSearch);
  }, [navigate, searchTarget]);

  const openAssistant = (): void => {
    const event = new CustomEvent("dramaip:open-novel-assistant", {
      cancelable: true,
    });
    if (window.dispatchEvent(event)) setAssistantOpen(true);
  };

  const projectSelect = (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={styles.projectSelect}
          aria-label={
            activeProject ? `当前项目：${activeProject.title}` : "当前没有项目"
          }
        >
          <FolderKanban aria-hidden="true" className={styles.c26} />
          <span className={styles.projectSelectText}>
            <strong>{activeProject?.title ?? "选择项目"}</strong>
            <small>本机项目</small>
          </span>
          <ChevronDown aria-hidden="true" className={styles.c28} />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        align="start"
        aria-label={copyText("app/app-shell.12")}
      >
        {projects.map((project) => (
          <DropdownMenu.Item
            key={project.id}
            onSelect={() => switchProject(project.id)}
          >
            <span className={styles.c29}>
              <span className={styles.c30}>{project.title}</span>
              <span className={styles.c31}>
                {appBarProjectModeLabel(project.mode)}
              </span>
            </span>
            {project.id === activeProjectId ? (
              <Check aria-hidden="true" className={styles.c7} />
            ) : null}
          </DropdownMenu.Item>
        ))}
        {!projects.length ? (
          <DropdownMenu.Item disabled>
            {copyText("app/app-shell.13")}
          </DropdownMenu.Item>
        ) : null}
      </DropdownMenu.Content>
    </DropdownMenu>
  );

  const sidebar = (
    <>
      <div className={styles.c11}>
        <Link
          to="/"
          aria-label={copyText("app/app-shell.4")}
          className={styles.c12}
        >
          <span className={styles.brandMark} aria-hidden="true">
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m14 5 5 5M4 20l4-1L20 7l-4-4L4 15z" />
            </svg>
          </span>
          <span className={clsx(styles.c14, styles.brandWordmark)}>
            <strong>{copyText("app/app-shell.brand-name")}</strong>
            <small>{copyText("app/app-shell.brand-subtitle")}</small>
          </span>
        </Link>
      </div>
      {projectSelect}
      <div className={styles.c16}>
        {activeProject && projectOverview ? (
          <nav aria-label={copyText("app/app-shell.9")} className={styles.c19}>
            <p className={styles.c18}>{copyText("app/app-shell.10")}</p>
            <NavigationLink
              item={projectOverview}
              to={`/projects/${encodeURIComponent(activeProject.id)}/tools/cockpit`}
              active={
                location.pathname ===
                `/projects/${activeProject.id}/tools/cockpit`
              }
              collapsed={navigationCollapsed}
              label="项目总览"
            />
            {projectNavigation.map((item) => {
              const defaultTarget = contextualNavigationTarget(
                item.to,
                activeProjectId,
                projectContext(activeProject.id),
              );
              const isWriting = item.to === "/write";
              const isAdaptation = item.to === "/adapt";
              const toolIsAdaptation =
                workTool !== undefined && ADAPTATION_TOOLS.has(workTool);
              const to =
                isAdaptation &&
                activeProject.mode === "single_season" &&
                !isDirectScriptProject(activeProject)
                  ? `/projects/${encodeURIComponent(activeProject.id)}/tools/adaptation-diagnosis`
                  : isWriting && inStoryArchive
                    ? `${defaultTarget}?section=chapters`
                    : defaultTarget;
              const screenplayQuery = new URLSearchParams(
                defaultTarget.split("?")[1],
              );
              screenplayQuery.set("stage", "scripts");
              return (
                <Fragment key={`project-${item.id}`}>
                  <NavigationLink
                    item={item}
                    to={to}
                    active={
                      isAdaptation
                        ? !inScripts &&
                          (routeActive(location.pathname, item.to) ||
                            toolIsAdaptation)
                        : routeActive(location.pathname, item.to) &&
                          !(isWriting && inStoryArchive)
                    }
                    collapsed={navigationCollapsed}
                    label={
                      isWriting ? "写作" : isAdaptation ? "IP 改编" : undefined
                    }
                  />
                  {isWriting && (
                    <NavigationLink
                      item={{
                        id: "story-library",
                        section: "main",
                        order: 0,
                        label: "故事档案",
                        to: "/write",
                      }}
                      to={`/projects/${encodeURIComponent(activeProject.id)}?section=library`}
                      active={inStoryArchive}
                      collapsed={navigationCollapsed}
                    />
                  )}
                  {isAdaptation && (
                    <NavigationLink
                      item={{
                        id: "screenplay",
                        section: "main",
                        order: 0,
                        label: "剧本与分镜",
                        to: "/produce",
                      }}
                      to={`/adapt?${screenplayQuery}`}
                      active={inScripts}
                      collapsed={navigationCollapsed}
                    />
                  )}
                </Fragment>
              );
            })}
          </nav>
        ) : null}
        <nav aria-label={copyText("app/app-shell.7")} className={styles.c17}>
          <p className={styles.c18}>{copyText("app/app-shell.8")}</p>
          {globalNavigation.map((item) => (
            <NavigationLink
              key={`global-${item.id}`}
              item={item}
              to={item.to}
              active={routeActive(location.pathname, item.to)}
              collapsed={navigationCollapsed}
              label={item.to === "/" ? "项目库" : undefined}
            />
          ))}
        </nav>
      </div>
      <div className={styles.sidebarFooter}>
        <Sparkles aria-hidden="true" />
        <span className={styles.c14}>本地工作区</span>
      </div>
    </>
  );

  return (
    <div
      className={clsx(
        styles.c20,
        isMacOS ? styles.k3 : "",
        navigationCollapsed ? styles.k4 : "",
        assistantOpen && props.assistant ? styles.k5 : "",
      )}
      data-media-workbench={mediaWorkbench || undefined}
    >
      <aside className={styles.c21}>{sidebar}</aside>

      <header className={styles.c22}>
        <div className={styles.c23}>
          <IconButton
            className={styles.c24}
            aria-label={copyText("app/app-shell.11")}
            variant="ghost"
            size="sm"
            onClick={() => setMobileNavigationOpen(true)}
          >
            <Menu aria-hidden="true" className={styles.c2} />
          </IconButton>
          <IconButton
            className={styles.c15}
            aria-label={navigationCollapsed ? "展开导航" : "收起导航"}
            variant="ghost"
            size="sm"
            onClick={() => setNavigationCollapsed((value) => !value)}
          >
            {navigationCollapsed ? (
              <PanelLeftOpen aria-hidden="true" className={styles.c2} />
            ) : (
              <PanelLeftClose aria-hidden="true" className={styles.c2} />
            )}
          </IconButton>
          {activeProject && (
            <span className={styles.contextProject}>{activeProject.title}</span>
          )}
          <span aria-hidden="true" className={styles.c32}>
            /
          </span>
          <DropdownMenu>
            <DropdownMenu.Trigger asChild>
              <Button variant="ghost" size="sm" className={styles.c33}>
                <span className={styles.c27}>
                  {workAreaLabel(location.pathname, props.navigation)}
                </span>
                {trail.length ? (
                  <span className={styles.c34}>/ {trail.at(-1)?.label}</span>
                ) : null}
                <ChevronDown aria-hidden="true" className={styles.c3} />
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Content
              align="start"
              aria-label={copyText("app/app-shell.14")}
            >
              {projectNavigation.map((item) => (
                <DropdownMenu.Item key={`context-${item.id}`} asChild>
                  <Link
                    to={contextualNavigationTarget(
                      item.to,
                      activeProjectId,
                      activeProjectId
                        ? projectContext(activeProjectId)
                        : undefined,
                    )}
                  >
                    {item.label}
                  </Link>
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu>
          <div className={styles.c35}>
            <Link
              className={styles.projectSearch}
              to={searchTarget}
              aria-label={copyText("app/app-shell.15")}
            >
              <Search aria-hidden="true" className={styles.c2} />
              <span>{activeProjectId ? "搜索项目" : "搜索"}</span>
              <kbd>{isMacOS ? "⌘ K" : "Ctrl K"}</kbd>
            </Link>
            <Tooltip label="待确认">
              <IconButton asChild variant="ghost" size="sm" aria-label="待确认">
                <Link to="/pending">
                  <BadgeCheck aria-hidden="true" className={styles.c2} />
                </Link>
              </IconButton>
            </Tooltip>
            <ThemeMenu compact />
            {assistantOpen ? (
              <IconButton
                aria-label={copyText("app/app-shell.16")}
                variant="subtle"
                size="sm"
                onClick={() => setAssistantOpen(false)}
              >
                <PanelRightClose aria-hidden="true" className={styles.c2} />
              </IconButton>
            ) : (
              <Button
                aria-label={copyText("app/app-shell.17")}
                variant="secondary"
                size="sm"
                onClick={openAssistant}
              >
                <Sparkles aria-hidden="true" className={styles.c36} />
                {copyText("app/app-shell.18")}
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className={styles.c37}>
        {activeProjectNotice ? (
          <p className={styles.c38} role="status">
            {activeProjectNotice}
          </p>
        ) : null}
        <div
          className={
            location.pathname.startsWith("/projects/") ? styles.c39 : styles.c40
          }
        >
          {props.children}
        </div>
      </main>

      {wideAssistant && assistantOpen && props.assistant ? (
        <aside className={styles.c41} aria-label={copyText("app/app-shell.19")}>
          <div className={styles.c42}>
            <div className={styles.c43}>
              <Sparkles aria-hidden="true" className={styles.c7} />
              <p className={styles.c44}>
                {copyText("app/app-shell.20")}
                {activeProject?.title ?? "未选择项目"}
              </p>
            </div>
            <IconButton
              aria-label={copyText("app/app-shell.21")}
              variant="ghost"
              size="sm"
              onClick={() => setAssistantOpen(false)}
            >
              <X aria-hidden="true" className={styles.c2} />
            </IconButton>
          </div>
          <div className={styles.c45}>{props.assistant}</div>
        </aside>
      ) : null}

      <Drawer
        open={mobileNavigationOpen}
        onOpenChange={setMobileNavigationOpen}
      >
        <Drawer.Content
          aria-label={copyText("app/app-shell.22")}
          className={styles.c46}
        >
          <Drawer.Title className={styles.c47}>
            {copyText("app/app-shell.23")}
          </Drawer.Title>
          <div className={styles.c48}>{sidebar}</div>
        </Drawer.Content>
      </Drawer>

      <Drawer
        open={Boolean(!wideAssistant && assistantOpen && props.assistant)}
        onOpenChange={setAssistantOpen}
      >
        <Drawer.Content
          aria-label={copyText("app/app-shell.19")}
          closeLabel="关闭智能助手"
          className={styles.c49}
        >
          <div className={styles.c50}>
            <Drawer.Title className={styles.c51}>
              {copyText("app/app-shell.20")}
              {activeProject?.title ?? "未选择项目"}
            </Drawer.Title>
          </div>
          <div className={styles.c45}>{props.assistant}</div>
        </Drawer.Content>
      </Drawer>
    </div>
  );
}
