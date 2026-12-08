import clsx from "clsx";
import {
  IconWarningTriangleOutlineRegular as AlertTriangle,
  IconCheckCircleOutlineRegular as CheckCircle2,
  IconCircleOutlineRegular as Circle,
  IconQuestionOutlineRegular as HelpCircle,
  IconLoadingOutlineRegular as Loader2,
  IconUserCheckOutlineRegular as UserCheck,
} from "@dramaip/infra-ui-primitives";
import { Link } from "./router";
import type { ProjectCockpit } from "./project-cockpit";
import "./pipeline-stepper.css";

export type PipelineStep = NonNullable<ProjectCockpit["gates"]>[number];

const STATUS_ICON = {
  ready: CheckCircle2,
  pending: Circle,
  "needs-human": UserCheck,
  working: Loader2,
  stale: AlertTriangle,
  unverified: HelpCircle,
} satisfies Record<PipelineStep["status"], unknown>;

const STATUS_TONE: Record<PipelineStep["status"], string> = {
  ready: "dr-pipeline-stepper-c1",
  pending: "dr-pipeline-stepper-c2",
  "needs-human": "dr-pipeline-stepper-c3",
  working: "dr-pipeline-stepper-c4",
  stale: "dr-pipeline-stepper-c5",
  unverified: "dr-pipeline-stepper-c2",
};

/**
 * Ordered, numbered view of a project's result gates. Each step stays an
 * `article` labelled by the gate name and carries `data-gate-status`, so the
 * cockpit and adaptation pages share one rendering and one test contract.
 * The first step that is not ready is marked as the current step.
 */
export function PipelineStepper(props: {
  label: string;
  steps: readonly PipelineStep[];
  linkLabel?: string;
  className?: string;
}) {
  const currentIndex = props.steps.findIndex((step) => step.status !== "ready");
  const columns =
    props.steps.length <= 2
      ? "dr-pipeline-stepper-c6"
      : props.steps.length === 4
        ? "dr-pipeline-stepper-c7"
        : "dr-pipeline-stepper-c8";
  return (
    <ol
      aria-label={props.label}
      className={clsx("dr-pipeline-stepper-c9", columns, props.className)}
    >
      {props.steps.map((step, index) => {
        const Icon = STATUS_ICON[step.status];
        const current = index === currentIndex;
        return (
          <li key={step.id} className="dr-pipeline-stepper-c10">
            <article
              aria-label={step.label}
              aria-current={current ? "step" : undefined}
              data-gate-status={step.status}
              className={clsx("dr-pipeline-stepper-c11", current ? "dr-pipeline-stepper-c12" : "dr-pipeline-stepper-c13")}
            >
              <div className="dr-pipeline-stepper-c14">
                <span className="dr-pipeline-stepper-c15">{index + 1}</span>
                <div className="dr-pipeline-stepper-c16">
                  <h3 className="dr-pipeline-stepper-c17">{step.label}</h3>
                  <p className={clsx("dr-pipeline-stepper-c18", STATUS_TONE[step.status])}>
                    <Icon
                      aria-hidden="true"
                      className={clsx(
                        "dr-pipeline-stepper-c19",
                        step.status === "working" && "dr-pipeline-stepper-c20",
                      )}
                    />
                    {step.statusLabel}
                  </p>
                </div>
              </div>
              <p className="dr-pipeline-stepper-c21">{step.detail}</p>
              {props.linkLabel && (
                <Link to={step.to} className="dr-pipeline-stepper-c22">
                  {props.linkLabel}
                </Link>
              )}
            </article>
          </li>
        );
      })}
    </ol>
  );
}
