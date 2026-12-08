import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import type { Context } from "@deepseek-ai/cordis";
import type { PropsLocale, PropsRuntime } from "@dramaip/infra-ui-slots";
import type {} from "@dramaip/workspace-studio-client/client/contract";
import type { ProjectsListResult } from "@dramaip/workspace-workspace/types";
import type {} from "@dramaip/workspace-workspace/remote";
import "./Writing.css";

/** Full component props of the `/write` page. */
export type WritingHomePageProps = PropsRuntime<"studio.route"> &
  PropsLocale<"writing"> & {
    workspace: Context["remote"]["workspace"];
  };

/** A link into the app's router. */
export function RouteLink(props: {
  navigate: (path: string) => void;
  to: string;
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <a
      className={props.className}
      href={props.to}
      onClick={(event: MouseEvent) => {
        event.preventDefault();
        props.navigate(props.to);
      }}
    >
      {props.children}
    </a>
  );
}

/** The novel library: every project, to continue writing or start a novel. */
export function WritingHomePage({
  t,
  navigate,
  workspace,
}: WritingHomePageProps) {
  const [projects, setProjects] = useState<ProjectsListResult>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    let live = true;
    void workspace.projectsList().then((result) => {
      if (!live) return;
      if (result.ok) setProjects(result.value);
      else setError(result.error.message);
    });
    return () => {
      live = false;
    };
  }, [workspace]);
  return (
    <div className="dr-writing-stack">
      <header className="dr-writing-intro">
        <h1 className="dr-writing-introTitle">{t("home.title")}</h1>
        <p className="dr-writing-muted">{t("home.description")}</p>
      </header>
      <section className="dr-writing-card">
        <div className="dr-writing-cardHead">
          <div>
            <h2 className="dr-writing-cardTitle">{t("home.continue")}</h2>
            <p className="dr-writing-muted">{t("home.continue.description")}</p>
          </div>
          <div className="dr-writing-actions">
            <RouteLink
              navigate={navigate}
              to="/create"
              className="dr-writing-secondary"
            >
              {t("home.create")}
            </RouteLink>
            <RouteLink
              navigate={navigate}
              to="/write/new?mode=source"
              className="dr-writing-secondary"
            >
              {t("home.import")}
            </RouteLink>
            <RouteLink
              navigate={navigate}
              to="/write/new"
              className="dr-writing-primary"
            >
              {t("home.new")}
            </RouteLink>
          </div>
        </div>
        {error !== undefined && (
          <p role="alert" className="dr-writing-danger">
            {t("home.failed", { message: error })}
          </p>
        )}
        {projects === undefined ? (
          error === undefined && (
            <p role="status" className="dr-writing-muted">
              {t("home.loading")}
            </p>
          )
        ) : projects.length > 0 ? (
          <div className={projects.length === 1 ? "dr-writing-single" : "dr-writing-grid"}>
            {projects.map((project) => (
              <RouteLink
                key={project.id}
                navigate={navigate}
                to={`/projects/${project.id}`}
                className="dr-writing-project"
              >
                <span className="dr-writing-projectHead">
                  <span className="dr-writing-genre">{project.shortDramaType}</span>
                  <span className="dr-writing-small">
                    {t("home.version", { version: project.version + 1 })}
                  </span>
                </span>
                <h3 className="dr-writing-projectTitle">{project.title}</h3>
                <span className="dr-writing-synopsis">
                  {project.synopsis || t("home.synopsis.empty")}
                </span>
                <span className="dr-writing-projectFoot">
                  <span className="dr-writing-small">
                    {project.targetWordCount
                      ? t("home.target", { count: project.targetWordCount })
                      : t("home.target.empty")}
                  </span>
                  <span className="dr-writing-open">{t("home.open")}</span>
                </span>
              </RouteLink>
            ))}
          </div>
        ) : (
          <div className="dr-writing-empty">
            <p className="dr-writing-emptyTitle">{t("home.empty.title")}</p>
            <p className="dr-writing-muted">{t("home.empty.description")}</p>
            <RouteLink
              navigate={navigate}
              to="/write/new"
              className="dr-writing-primary"
            >
              {t("home.empty.action")}
            </RouteLink>
          </div>
        )}
      </section>
    </div>
  );
}
