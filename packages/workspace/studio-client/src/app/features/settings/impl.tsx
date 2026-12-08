import type {
  AgentEngineKind,
  AgentExperimentEngineKind,
} from "@dramaip/contracts/product";
import { BareButton, Button } from "@dramaip/infra-ui-primitives";
import { useQuery, useQueryClient } from "../../query";
import { useEffect, useRef } from "react";
import { useNavigate } from "../../router";
import { useStudio } from "../../studio-shared";
import { safeLocalRoute, useStudioSession } from "../../studio-session";
import "./impl.css";
import { copyText } from "../../copy";

/**
 * The creation checklist, shown while a creation step waits on a working
 * engine: the single next step, then the way back to the waiting action. The
 * system settings page mounts it as its own `settings.section` entry above
 * the agents client's AI section, whose connection tests it reads through
 * `useReadyProvider`.
 */
export function SettingsAiPreparationSection(props: {
  useReadyProvider: () => string | undefined;
}) {
  const testedProviderId = props.useReadyProvider();
  const client = useStudio();
  const queryClient = useQueryClient();
  const session = useStudioSession();
  const navigate = useNavigate();
  const returnButtonRef = useRef<HTMLButtonElement>(null);
  const { data: engines = [], isFetching } = useQuery({
    queryKey: ["agent-engines"],
    queryFn: client.agentEngines.list,
    refetchInterval: 2_000,
  });
  const { data: providers = [] } = useQuery({
    queryKey: ["resource", "providers"],
    queryFn: () => client.resources.list("providers"),
  });
  const intent = session.pendingIntent;
  const runnableEngine = engines.find(
    (engine) => engine.canRun ?? engine.status === "available",
  );
  useEffect(() => {
    if (intent && runnableEngine) returnButtonRef.current?.focus();
  }, [intent, runnableEngine]);
  if (!intent) return null;
  const returnTo = safeLocalRoute(intent.returnTo) ?? "/";
  const failureReasons = engines
    .filter((engine) => !(engine.canRun ?? engine.status === "available"))
    .map(
      (engine) =>
        `${engine.name}：${engine.statusMessage ?? "尚未达到可运行状态"}`,
    );
  const returnToCreation = () => {
    if (intent.projectId) session.selectProject(intent.projectId);
    navigate(returnTo);
  };
  const nextStep = !providers.length
    ? "在下面添加一个 AI 模型，保存后会自动设为默认"
    : `在下面的模型卡片上点「设为默认 AI 模型」${testedProviderId ? `（${providers.find((provider) => provider.id === testedProviderId)?.title ?? ""}）` : ""}`;
  return (
    <section className="dr-impl-fff8d6-c1">
      <p className="dr-impl-fff8d6-c2 studio-eyebrow">{copyText("app/features/settings/impl.1")}</p>
      <h2 className="dr-impl-fff8d6-c3">{copyText("app/features/settings/impl.2")}</h2>
      <p className="dr-impl-fff8d6-c4">{copyText("app/features/settings/impl.3")}</p>
      {!runnableEngine && (
        <div className="dr-impl-fff8d6-c5">
          <p className="dr-impl-fff8d6-c6">
            {copyText("app/features/settings/impl.4")}
          </p>
          <p className="dr-impl-fff8d6-c7">{nextStep}</p>
          <p className="dr-impl-fff8d6-c8">
            {copyText("app/features/settings/impl.5")}
          </p>
        </div>
      )}
      {runnableEngine ? (
        <div className="dr-impl-fff8d6-c9">
          <p>
            {copyText("app/features/settings/impl.6")}
            {copyText("app/features/settings/impl.7")}
          </p>
          <Button
            ref={returnButtonRef}
            className="dr-impl-fff8d6-c10"
            onClick={returnToCreation}
          >
            {copyText("app/features/settings/impl.8")}
          </Button>
        </div>
      ) : (
        <div className="dr-impl-fff8d6-c11">
          <p>
            {isFetching
              ? "正在检查 AI 模型…"
              : "AI 模型还没设置好，完成上面的一步后会自动刷新。"}
          </p>
          {failureReasons.length > 0 && (
            <ul className="dr-impl-fff8d6-c12">
              {failureReasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          )}
          <p className="dr-impl-fff8d6-c13">
            {copyText("app/features/settings/impl.9")}
          </p>
        </div>
      )}
      <div className="dr-impl-fff8d6-c14">
        <BareButton
          className="dr-impl-fff8d6-c15"
          onClick={() =>
            void queryClient.invalidateQueries({ queryKey: ["agent-engines"] })
          }
        >
          {copyText("app/features/settings/impl.10")}
        </BareButton>
        <BareButton
          className="dr-impl-fff8d6-c16"
          onClick={() => {
            session.clearPendingIntent();
            returnToCreation();
          }}
        >
          {copyText("app/features/settings/impl.11")}
        </BareButton>
      </div>
    </section>
  );
}

export const AGENT_ENGINE_LABELS: Record<AgentEngineKind, string> = {
  pi: "Pi",
};
export const AGENT_EXPERIMENT_ENGINE_LABELS: Record<
  AgentExperimentEngineKind,
  string
> = AGENT_ENGINE_LABELS;
