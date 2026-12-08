import { useEffect, useId, useState, type MouseEvent } from "react";
import type {
  PropsLocale,
  PropsRenderSlots,
  PropsRuntime,
} from "@dramaip/infra-ui-slots";
import type {
  LegacyProductionScope,
  LegacyScopeRecord,
} from "@dramaip/workspace-studio-client/client/contract";
import type {} from "./contract.ts";
import "./ReviewPage.css";

/** The stages of the page, in the order the work goes. */
export const REVIEW_STAGES = [
  "quality",
  "compliance",
  "review",
  "localization",
  "delivery",
] as const;

export type ReviewStage = (typeof REVIEW_STAGES)[number];

const isStage = (value: string | null): value is ReviewStage =>
  REVIEW_STAGES.includes(value as ReviewStage);

/** Full component props of the `/review` page. */
export type ReviewPageProps = PropsRuntime<"studio.route"> &
  PropsRenderSlots<"review.stage" | "review.section"> &
  PropsLocale<"review">;

/**
 * The review and delivery page: checks the objects the address names, then
 * lays out the episode choice, the stage navigation, every registered
 * `review.section` and the chosen stage's `review.stage` entry.
 */
export function ReviewPage(props: ReviewPageProps) {
  const { t } = props;
  const scope = props.useProductionScope();
  const requestedStage = new URLSearchParams(props.useRoute().search).get(
    "stage",
  );
  return (
    <div className="dr-review-page-page">
      <header className="dr-review-page-header">
        <h1 className="dr-review-page-title">
          {requestedStage === "delivery" ? "交付准备" : t("page.title")}
        </h1>
        <p className="dr-review-page-description">{t("page.description")}</p>
      </header>
      {scope.status === "ready" ? (
        <ReviewScope key={scope.key} {...props} scope={scope} />
      ) : (
        <section className="dr-review-page-card" aria-label={t("scope.check.label")}>
          <p role={scope.status === "failed" ? "alert" : "status"}>
            {t(scope.status === "failed" ? "scope.failed" : "scope.checking")}
          </p>
          {scope.status === "failed" && (
            <RouteLink navigate={props.navigate} to="/">
              {t("scope.failed.back")}
            </RouteLink>
          )}
        </section>
      )}
    </div>
  );
}

/** A link into the app's router. */
function RouteLink(props: {
  navigate: (path: string) => void;
  to: string;
  children: string;
}) {
  return (
    <a
      className="dr-review-page-link"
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

function ScopeSelect(props: {
  label: string;
  none: string;
  value: string;
  disabled?: boolean;
  records: readonly LegacyScopeRecord[];
  onChange(value: string): void;
}) {
  return (
    <label className="dr-review-page-field">
      {props.label}
      <select
        className="dr-review-page-select"
        disabled={props.disabled}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
      >
        <option value="">{props.none}</option>
        {props.records.map((record) => (
          <option key={record.id} value={record.id}>
            {record.title}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The page inside one checked scope; remounted when the address names others. */
function ReviewScope(
  props: ReviewPageProps & { scope: LegacyProductionScope },
) {
  const { t, renderSlot, navigate } = props;
  const scope = props.useEpisodeScope("/review", props.scope);
  const { projectId, adaptationId, episodeId } = scope;
  const [stage, setStage] = useState<ReviewStage>(() =>
    isStage(scope.requestedStage) ? scope.requestedStage : "quality",
  );
  useEffect(() => {
    if (isStage(scope.requestedStage)) setStage(scope.requestedStage);
  }, [scope.requestedStage]);
  const stateId = useId();
  const projectTitle = scope.projects.find(
    (project) => project.id === projectId,
  )?.title;
  const episodeTitle =
    scope.episodes.find((episode) => episode.id === episodeId)?.title ?? "";
  const ready = Boolean(projectId && adaptationId && episodeId);
  const recommended = isStage(scope.requestedStage)
    ? scope.requestedStage
    : "quality";
  const blocked = !projectId
    ? {
        reason: t("stage.blocked.project"),
        label: t("stage.recover.project"),
        to: "/",
      }
    : {
        reason: t(
          adaptationId ? "stage.blocked.episode" : "stage.blocked.adaptation",
        ),
        label: t("stage.recover.adaptation"),
        to: `/adapt?${new URLSearchParams({
          projectId,
          stage: adaptationId ? "episodes" : "adaptations",
        })}`,
      };
  const selectors = (
    <section className="dr-review-page-selectors">
      <ScopeSelect
        label={t("scope.project")}
        none={t("scope.project.none")}
        value={projectId}
        records={scope.projects}
        onChange={scope.selectProject}
      />
      <ScopeSelect
        label={t("scope.adaptation")}
        none={t("scope.adaptation.none")}
        value={adaptationId}
        disabled={!projectId}
        records={scope.adaptations}
        onChange={scope.selectAdaptation}
      />
      <ScopeSelect
        label={t("scope.episode")}
        none={t("scope.episode.none")}
        value={episodeId}
        disabled={!adaptationId}
        records={scope.episodes}
        onChange={scope.selectEpisode}
      />
    </section>
  );
  const owner = { projectId, adaptationId, episodeId, episodeTitle };
  return (
    <div className="dr-review-page-workbench">
      {projectTitle ? (
        <section aria-label={t("scope.label")} className="dr-review-page-scope">
          <details className="dr-review-page-details">
            <summary className="dr-review-page-summary">
              <span className="dr-review-page-muted">{t("scope.current")}</span>
              <span className="dr-review-page-strong">{projectTitle}</span>
              <span className="dr-review-page-objects">
                {episodeTitle ? `· ${episodeTitle}` : t("scope.noEpisode")}
              </span>
              <span className="dr-review-page-toggleOpen">{t("scope.open")}</span>
              <span className="dr-review-page-toggleClose">{t("scope.close")}</span>
            </summary>
            <div className="dr-review-page-card">{selectors}</div>
          </details>
        </section>
      ) : (
        selectors
      )}
      <section className="dr-review-page-stages">
        <nav aria-label={t("stages.label")} className="dr-review-page-stageNav">
          {REVIEW_STAGES.map((id, index) => {
            const label = t(`stage.${id}`);
            return (
              <button
                key={id}
                type="button"
                className="dr-review-page-stage"
                aria-current={stage === id ? "step" : undefined}
                aria-label={label}
                aria-describedby={`${stateId}-${id}`}
                onClick={() => {
                  setStage(id);
                  scope.sync({ stage: id });
                }}
              >
                <span className="dr-review-page-stageLabel">
                  <span className="dr-review-page-stageNumber">{index + 1}</span>
                  {label}
                </span>
                <span
                  id={`${stateId}-${id}`}
                  className={
                    ready && recommended === id
                      ? "dr-review-page-stateRecommended"
                      : "dr-review-page-state"
                  }
                >
                  {t(
                    !ready
                      ? "stage.state.blocked"
                      : recommended === id
                        ? "stage.state.recommended"
                        : "stage.state.later",
                  )}
                </span>
              </button>
            );
          })}
        </nav>
        {!ready && (
          <div className="dr-review-page-blocked">
            <p>{blocked.reason}</p>
            <RouteLink navigate={navigate} to={blocked.to}>
              {blocked.label}
            </RouteLink>
          </div>
        )}
      </section>
      {projectId &&
        episodeId &&
        (stage === "delivery" ? (
          <div className="dr-review-page-deliveryColumns">
            <div>{renderSlot("review.section", owner)}</div>
            <aside className="dr-review-page-deliveryActions" aria-label={t("page.delivery.preflight")}>
              <h2>{t("page.delivery.preflight")}</h2>
              {(["review", "compliance", "localization"] as const).map(
                (next) => (
                  <RouteLink
                    key={next}
                    navigate={navigate}
                    to={`/review?${new URLSearchParams({ projectId, adaptationId, episodeId, stage: next })}`}
                  >
                    {`${t(`stage.${next}`)} →`}
                  </RouteLink>
                ),
              )}
            </aside>
          </div>
        ) : (
          renderSlot("review.section", owner)
        ))}
      {projectId ? (
        renderSlot("review.stage", owner, { entryKey: stage })
      ) : (
        <p className="dr-review-page-empty">{t("page.noProject")}</p>
      )}
    </div>
  );
}
