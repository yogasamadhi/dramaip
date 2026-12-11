import type { Project } from "@dramaip/contracts/product";
import { Button } from "@dramaip/infra-ui-primitives";
import { useQuery } from "../../query";
import { Link } from "../../router";
import { deriveAdaptationCockpit } from "../../adaptation-cockpit";
import { loadAdaptationCockpitEvidence } from "../../adaptation-cockpit-evidence";
import { deriveDirectScriptCockpit } from "../../direct-script-cockpit";
import { loadDirectScriptCockpitEvidence } from "../../direct-script-cockpit-evidence";
import { PipelineStepper } from "../../pipeline-stepper";
import { isDirectScriptProject } from "../../project-intake";
import { useStudio } from "../../studio-shared";
import "./AdaptationPipeline.css";
import { copyText } from "../../copy";

const GUIDE_STEPS = [
  {
    get title() {
      return copyText("app/features/production/AdaptationPipeline.6");
    },
    get text() {
      return copyText("app/features/production/AdaptationPipeline.7");
    },
    get action() {
      return copyText("app/features/production/AdaptationPipeline.8");
    },
  },
  {
    get title() {
      return copyText("app/features/production/AdaptationPipeline.9");
    },
    get text() {
      return copyText("app/features/production/AdaptationPipeline.10");
    },
    get action() {
      return copyText("app/features/production/AdaptationPipeline.11");
    },
  },
  {
    get title() {
      return copyText("app/features/production/AdaptationPipeline.12");
    },
    get text() {
      return copyText("app/features/production/AdaptationPipeline.13");
    },
    get action() {
      return copyText("app/features/production/AdaptationPipeline.14");
    },
  },
  {
    get title() {
      return copyText("app/features/production/AdaptationPipeline.15");
    },
    get text() {
      return copyText("app/features/production/AdaptationPipeline.16");
    },
    get action() {
      return copyText("app/features/production/AdaptationPipeline.15");
    },
  },
  {
    get title() {
      return copyText("app/features/production/AdaptationPipeline.17");
    },
    get text() {
      return copyText("app/features/production/AdaptationPipeline.18");
    },
    get action() {
      return copyText("app/features/production/AdaptationPipeline.17");
    },
  },
  {
    get title() {
      return copyText("app/features/production/AdaptationPipeline.19");
    },
    get text() {
      return copyText("app/features/production/AdaptationPipeline.20");
    },
    get action() {
      return copyText("app/features/production/AdaptationPipeline.21");
    },
  },
] as const;

const GUIDE_DONE = {
  get title() {
    return copyText("app/features/production/AdaptationPipeline.22");
  },
  get text() {
    return copyText("app/features/production/AdaptationPipeline.23");
  },
  get action() {
    return copyText("app/features/production/AdaptationPipeline.24");
  },
};

/**
 * Adaptation main flow: the same formal gates as the project cockpit, shown as
 * an ordered pipeline with exactly one primary next step. Evidence is read
 * only; nothing here starts work or adopts content.
 */
export function AdaptationPipeline(props: { project: Project }) {
  const client = useStudio();
  const direct = isDirectScriptProject(props.project);
  const adaptationEvidence = useQuery({
    queryKey: ["adaptation-cockpit-evidence", props.project.id],
    queryFn: () => loadAdaptationCockpitEvidence(client, props.project.id),
    enabled: !direct,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const directEvidence = useQuery({
    queryKey: ["direct-script-cockpit-evidence", props.project.id],
    queryFn: () => loadDirectScriptCockpitEvidence(client, props.project.id),
    enabled: direct,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const evidence = direct ? directEvidence : adaptationEvidence;
  const cockpit = direct
    ? directEvidence.data &&
      deriveDirectScriptCockpit(props.project, directEvidence.data)
    : adaptationEvidence.data &&
      deriveAdaptationCockpit(props.project, adaptationEvidence.data);
  const projectPath = `/projects/${encodeURIComponent(props.project.id)}`;
  // The single next step of a novel being adapted, in plain words.
  const nextIndex = cockpit?.gates?.findIndex(
    (gate) => gate.status !== "ready",
  );
  const nextStep =
    !direct && cockpit?.gates && nextIndex !== undefined
      ? nextIndex < 0
        ? { ...GUIDE_DONE, to: cockpit.primaryAction.to }
        : {
            ...GUIDE_STEPS[Math.min(nextIndex, GUIDE_STEPS.length - 1)]!,
            to: cockpit.primaryAction.to,
          }
      : undefined;
  return (
    <section
      aria-label={copyText("app/features/production/AdaptationPipeline.1")}
      className="dr-adaptation-pipeline-c1"
    >
      {nextStep && (
        <div
          className="dr-adaptation-pipeline-guide"
          aria-label={copyText("app/features/production/AdaptationPipeline.5")}
        >
          <div>
            <p className="dr-adaptation-pipeline-guideStep">
              {copyText("app/features/production/AdaptationPipeline.4", {
                p1: nextStep.title,
              })}
            </p>
            <p className="dr-adaptation-pipeline-guideText">{nextStep.text}</p>
          </div>
          <Button asChild variant="primary" size="sm">
            <Link to={nextStep.to}>{nextStep.action}</Link>
          </Button>
        </div>
      )}
      <div className="dr-adaptation-pipeline-c2">
        <div className="dr-adaptation-pipeline-c3">
          <h2 className="dr-adaptation-pipeline-c4">
            {direct
              ? copyText("app/features/production/AdaptationPipeline.25")
              : copyText("app/features/production/AdaptationPipeline.26")}
          </h2>
          <p className="dr-adaptation-pipeline-c5">
            {cockpit
              ? `${cockpit.statusLabel} · ${cockpit.primaryAction.description}`
              : evidence.error
                ? copyText("app/features/production/AdaptationPipeline.27")
                : copyText("app/features/production/AdaptationPipeline.28")}
          </p>
        </div>
        {cockpit && (
          <Button asChild variant="primary" size="sm">
            <Link to={cockpit.primaryAction.to}>
              {cockpit.primaryAction.label}
            </Link>
          </Button>
        )}
      </div>
      {cockpit?.gates && (
        <PipelineStepper
          label={
            direct
              ? copyText("app/features/production/AdaptationPipeline.29")
              : copyText("app/features/production/AdaptationPipeline.30")
          }
          steps={cockpit.gates}
          linkLabel={copyText("app/features/production/AdaptationPipeline.31")}
        />
      )}
      <div className="dr-adaptation-pipeline-c6">
        {!direct && (
          <Link
            className="dr-adaptation-pipeline-c7"
            to={`${projectPath}/tools/adaptation-diagnosis`}
          >
            {copyText("app/features/production/AdaptationPipeline.2")}
          </Link>
        )}
        <Link
          className="dr-adaptation-pipeline-c7"
          to={`${projectPath}/tools/episode-development`}
        >
          {copyText("app/features/production/AdaptationPipeline.3")}
        </Link>
      </div>
    </section>
  );
}
