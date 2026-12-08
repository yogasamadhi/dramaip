import clsx from "clsx";
import "./Cockpit.css";
import type { ProjectCockpit } from "./derive.ts";

export type PipelineStep = NonNullable<ProjectCockpit["gates"]>[number];

const STATUS_TONE: Record<PipelineStep["status"], string | undefined> = {
  ready: "dr-cockpit-ready",
  pending: "dr-cockpit-pending",
  "needs-human": "dr-cockpit-needsHuman",
  working: "dr-cockpit-working",
  stale: "dr-cockpit-stale",
  unverified: "dr-cockpit-unverified",
};

/**
 * Ordered, numbered view of a project's result gates. Each step stays an
 * `article` labelled by the gate name and carries `data-gate-status`; the
 * first step that is not ready is marked as the current step.
 */
export function PipelineStepper(props: {
  label: string;
  steps: readonly PipelineStep[];
  linkLabel?: string;
}) {
  const currentIndex = props.steps.findIndex((step) => step.status !== "ready");
  const columns =
    props.steps.length <= 2
      ? "dr-cockpit-steps2"
      : props.steps.length === 4
        ? "dr-cockpit-steps4"
        : "dr-cockpit-steps3";
  return (
    <ol aria-label={props.label} className={clsx("dr-cockpit-steps", columns)}>
      {props.steps.map((step, index) => {
        const current = index === currentIndex;
        return (
          <li key={step.id} className="dr-cockpit-step">
            <article
              aria-label={step.label}
              aria-current={current ? "step" : undefined}
              data-gate-status={step.status}
              className={clsx("dr-cockpit-gate", current && "dr-cockpit-current")}
            >
              <div className="dr-cockpit-gateHead">
                <span className="dr-cockpit-index">{index + 1}</span>
                <div>
                  <h3 className="dr-cockpit-gateName">{step.label}</h3>
                  <p className={clsx("dr-cockpit-state", STATUS_TONE[step.status])}>
                    <span aria-hidden="true" className="dr-cockpit-dot" />
                    {step.statusLabel}
                  </p>
                </div>
              </div>
              <p className="dr-cockpit-detail">{step.detail}</p>
              {props.linkLabel && (
                <a className="dr-cockpit-gateLink" href={`#${step.to}`}>
                  {props.linkLabel}
                </a>
              )}
            </article>
          </li>
        );
      })}
    </ol>
  );
}
