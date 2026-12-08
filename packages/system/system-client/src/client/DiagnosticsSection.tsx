import { useEffect, useState } from "react";
import type { Context } from "@deepseek-ai/cordis";
import type { PropsLocale, PropsRuntime } from "@dramaip/infra-ui-slots";
import { Button } from "@dramaip/infra-ui-primitives";
import type {} from "@dramaip/infra-ui-settings/client";
import type { JsonValue } from "@dramaip/infra-values";
import type { SystemDiagnostics } from "@dramaip/system-system/types";
import type {} from "@dramaip/system-system/remote";
import "./DiagnosticsSection.css";

/** Injected face: the `system` Remote namespace. */
export interface DiagnosticsSectionInjected {
  system: Context["remote"]["system"];
}

/** Full component props of the diagnostics section. */
export type DiagnosticsSectionProps = PropsRuntime<"settings.section"> &
  PropsLocale<"system"> &
  DiagnosticsSectionInjected;

const count = (value: JsonValue | undefined): number =>
  Array.isArray(value) ? value.length : 0;

function hostHealthy(report: SystemDiagnostics): boolean {
  const host = report.host;
  return (
    typeof host === "object" &&
    host !== null &&
    !Array.isArray(host) &&
    host.healthy === true
  );
}

/**
 * Collect the redacted runtime diagnostics, show their summary and export
 * them through the Host's save dialog, beside the credential vault state.
 */
export function DiagnosticsSection({ system, t }: DiagnosticsSectionProps) {
  const [vault, setVault] = useState<boolean>();
  const [report, setReport] = useState<SystemDiagnostics>();
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState<string>();
  useEffect(() => {
    let live = true;
    void system.credentialStatus().then((result) => {
      if (live) setVault(result.ok && result.value.available);
    });
    return () => {
      live = false;
    };
  }, [system]);
  const run = async (action: () => Promise<string | undefined>) => {
    setWorking(true);
    setNotice(undefined);
    try {
      setNotice(await action());
    } finally {
      setWorking(false);
    }
  };
  const collect = () =>
    run(async () => {
      const result = await system.diagnostics();
      if (!result.ok)
        return t("diagnostics.failed", { message: result.error.message });
      setReport(result.value);
      return undefined;
    });
  const exportReport = (value: SystemDiagnostics) =>
    run(async () => {
      const result = await system.saveTextFile({
        suggestedName: t("diagnostics.fileName"),
        content: JSON.stringify(value, null, 2),
      });
      if (!result.ok)
        return t("diagnostics.failed", { message: result.error.message });
      return t(
        result.value.saved ? "diagnostics.exported" : "diagnostics.cancelled",
      );
    });
  const vaultState =
    vault === undefined
      ? t("diagnostics.vault.checking")
      : t(
          vault
            ? "diagnostics.vault.available"
            : "diagnostics.vault.unavailable",
        );
  return (
    <section className="dr-diagnostics-section-card">
      <div className="dr-diagnostics-section-head">
        <div>
          <h2 className="dr-diagnostics-section-title">{t("diagnostics.title")}</h2>
          <p className="dr-diagnostics-section-muted">{t("diagnostics.description")}</p>
        </div>
        <div className="dr-diagnostics-section-actions">
          {report && (
            <Button
              variant="outline"
              size="sm"
              disabled={working}
              onClick={() => void exportReport(report)}
            >
              {t("diagnostics.export")}
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            disabled={working}
            onClick={() => void collect()}
          >
            {t(working ? "diagnostics.collecting" : "diagnostics.collect")}
          </Button>
        </div>
      </div>
      <p className="dr-diagnostics-section-line">
        {t("diagnostics.vault", { state: vaultState })}
      </p>
      {report && (
        <dl className="dr-diagnostics-section-summary" aria-label={t("diagnostics.summary")}>
          <div>
            <dt className="dr-diagnostics-section-term">{t("diagnostics.plugins")}</dt>
            <dd className="dr-diagnostics-section-value">{count(report.plugins)}</dd>
          </div>
          <div>
            <dt className="dr-diagnostics-section-term">{t("diagnostics.migrations")}</dt>
            <dd className="dr-diagnostics-section-value">{count(report.migrations)}</dd>
          </div>
          <div>
            <dt className="dr-diagnostics-section-term">{t("diagnostics.consumers")}</dt>
            <dd className="dr-diagnostics-section-value">{count(report.eventConsumers)}</dd>
          </div>
          <div>
            <dt className="dr-diagnostics-section-term">{t("diagnostics.host")}</dt>
            <dd className="dr-diagnostics-section-value">
              {t(
                hostHealthy(report)
                  ? "diagnostics.host.healthy"
                  : "diagnostics.host.unavailable",
              )}
            </dd>
          </div>
        </dl>
      )}
      {notice && <p className="dr-diagnostics-section-muted">{notice}</p>}
    </section>
  );
}
