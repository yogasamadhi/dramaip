import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "../../query";
import { Link, useSearchParams } from "../../router";
import { Button, NativeSelect } from "@dramaip/infra-ui-primitives";
import { confirmDialog } from "../../controls";
import {
  EpisodeDevelopmentRequestSchema,
  EpisodeOutlineContentSchema,
  EpisodeScriptContentSchema,
  StoryboardPackageContentSchema,
  StoryboardRedoPatchSchema,
  EpisodeDevelopmentOperationSchema,
  type EpisodeDevelopmentOperation,
  type EpisodeDevelopmentRequest,
  type EpisodeDevelopmentResult,
  type EpisodeOutlineContent,
  type EpisodeSceneEvidence,
  type StoryboardShotPlanRequest,
  type StoryboardTopologyPlanRequest,
} from "@dramaip/contracts/production";
import { useStudio, message } from "../../studio-shared";
import { productionReferencesForEpisodeResult } from "../../formal-source-navigation";
import {
  episodeDevelopmentNavigationError,
  matchesEpisodeWorkflow,
  readExactEpisodeResult,
  readExactEpisodeWorkflow,
  sameEpisodeDevelopmentRequest,
  newEpisodeConfirmationSearch,
} from "../../episode-development-navigation";
import { useStudioSession } from "../../studio-session";
import { CreationWorkbench } from "../creation-workbench";
import {
  CreationWorkflowSchema,
  type CreationWorkflow,
  type NarrativeContextRequest,
} from "@dramaip/contracts/creation";
import { NovelContextPicker } from "../novel/NovelContextPicker";
import { StoryboardContentView } from "./StoryboardContentView";
import { StoryboardShotPlanEditor } from "./StoryboardShotPlanEditor";
import {
  StoryboardTopologyPlanEditor,
  StoryboardTopologyPlanView,
  draftStoryboardTopologyPlan,
  topologySelectedOldShotIds,
} from "./StoryboardTopologyPlanEditor";
import { EpisodeImpactPanel } from "./EpisodeImpactPanel";
import { StoryboardSourceReviewReceiptView } from "./StoryboardSourceReviewReceiptView";
import { StoryboardAttributionPanel } from "./StoryboardAttributionPanel";
import { ProductionRecordMergeReview } from "./ProductionRecordMergeReview";
import { EpisodeScriptRevisionPanel } from "./EpisodeScriptRevisionPanel";
import { EpisodeTopologyRevisionPanel } from "./EpisodeTopologyRevisionPanel";
import { EpisodeSourceRevisionPanel } from "./EpisodeSourceRevisionPanel";
import { ScreenplayImportPanel } from "./ScreenplayImportPanel";
import { NarrativeSourceCoverage } from "../NarrativeSourceCoverage";
import { seasonNarrativeRequestMatches } from "../../episode-narrative-inheritance";
import {
  episodeSourceChoiceKey,
  parseEpisodeSourceChoice,
  episodeSourceChoiceMatches,
  type EpisodeSourceChoice,
} from "../../episode-source-choice";
import {
  PilotPackageDialog,
  pilotPackageStatusLabel,
} from "./PilotPackageDialog";
import type { PilotPackageRecord } from "@dramaip/contracts/delivery";
import { sameFrozenOwnerSnapshot } from "../../current-owner-read";
import {
  currentStoryboardSourceReviewFrame,
  matchesStoryboardSourceReviewObservation,
  type StoryboardSourceReviewFrame,
} from "../../storyboard-source-review-state";
import "./EpisodeDevelopmentPanel.css";
import { copyText } from "../../copy";

const operationLabel = {
  get "episode-outline"() {
    return copyText("app/features/production/EpisodeDevelopmentPanel.104");
  },
  get "episode-script"() {
    return copyText("app/features/production/EpisodeDevelopmentPanel.105");
  },
  get "storyboard-package"() {
    return copyText("app/features/production/EpisodeDevelopmentPanel.106");
  },
};
function SceneQuotes({
  scene,
  verified,
}: {
  scene: EpisodeOutlineContent["scenes"][number];
  verified?: EpisodeSceneEvidence[];
}) {
  return scene.sourceEvidence ? (
    <section
      aria-label={copyText("app/features/production/EpisodeDevelopmentPanel.1")}
      className="dr-episode-development-panel-c1"
    >
      <p className="dr-episode-development-panel-c2">
        {verified?.some(
          (item) =>
            item.sceneId === scene.id && item.attribution === "human-declared",
        )
          ? copyText("app/features/production/EpisodeDevelopmentPanel.126")
          : copyText("app/features/production/EpisodeDevelopmentPanel.127")}
        {copyText("app/features/production/EpisodeDevelopmentPanel.2")}
      </p>
      {scene.sourceEvidence.map((evidence) => (
        <div key={evidence.id} className="dr-episode-development-panel-c3">
          <p className="dr-episode-development-panel-c4">
            {evidence.source.sourceKind} {evidence.source.sourceId}
            {copyText("app/features/production/EpisodeDevelopmentPanel.3")}
            {evidence.source.sourceVersion} · {evidence.source.fieldPath}
            {evidence.valuePath}
          </p>
          <blockquote className="dr-episode-development-panel-c5">
            {evidence.quote}
          </blockquote>
          <p>
            {copyText("app/features/production/EpisodeDevelopmentPanel.4")}
            {evidence.rationale}
          </p>
          {verified
            ?.filter(
              (item) =>
                item.sceneId === scene.id && item.evidenceId === evidence.id,
            )
            .map((item) => (
              <details key={item.evidenceId}>
                <summary>
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.5",
                  )}
                </summary>
                <p className="dr-episode-development-panel-c4">
                  {item.paragraphId
                    ? copyText(
                        "app/features/production/EpisodeDevelopmentPanel.213",
                        { p1: item.paragraphId },
                      )
                    : item.sourceBlockId
                      ? copyText(
                          "app/features/production/EpisodeDevelopmentPanel.214",
                          { p1: item.sourceBlockId },
                        )
                      : copyText(
                          "app/features/production/EpisodeDevelopmentPanel.128",
                        )}
                </p>
                {item.matches.map((match, index) => (
                  <p key={index}>
                    {copyText(
                      "app/features/production/EpisodeDevelopmentPanel.6",
                    )}
                    {match.start}, {match.end})
                    {match.chapterStart !== undefined
                      ? copyText(
                          "app/features/production/EpisodeDevelopmentPanel.215",
                          { p1: match.chapterStart, p2: match.chapterEnd },
                        )
                      : ""}
                  </p>
                ))}
              </details>
            ))}
        </div>
      ))}
    </section>
  ) : (
    <p className="dr-episode-development-panel-c6">
      {copyText("app/features/production/EpisodeDevelopmentPanel.7")}
    </p>
  );
}

export function EpisodeCandidate({ workflow }: { workflow: CreationWorkflow }) {
  const output = workflow.output;
  if (!output) return null;
  const outline = EpisodeOutlineContentSchema.safeParse(output.items[0]?.data);
  const script = EpisodeScriptContentSchema.safeParse(output.items[0]?.data);
  const storyboard = StoryboardPackageContentSchema.safeParse(
    output.items[0]?.data,
  );
  const patch = StoryboardRedoPatchSchema.safeParse(output.items[0]?.data);
  return (
    <article
      aria-label={copyText("app/features/production/EpisodeDevelopmentPanel.8")}
      className="dr-episode-development-panel-c7"
    >
      <h3 className="dr-episode-development-panel-c8">{output.title}</h3>
      <p className="dr-episode-development-panel-c9">{output.content}</p>
      {workflow.episodeDevelopmentBasis?.sourceBasis &&
        workflow.episodeDevelopmentBasis.contextChapters && (
          <NarrativeSourceCoverage
            basis={workflow.episodeDevelopmentBasis.sourceBasis}
            chapters={workflow.episodeDevelopmentBasis.contextChapters}
            label={copyText(
              "app/features/production/EpisodeDevelopmentPanel.129",
            )}
          />
        )}
      {outline.success && (
        <>
          <p>
            {copyText("app/features/production/EpisodeDevelopmentPanel.9")}
            {outline.data.goal}
            {copyText("app/features/production/EpisodeDevelopmentPanel.10")}
            {outline.data.mainConflict}
          </p>
          <p>
            {copyText("app/features/production/EpisodeDevelopmentPanel.11")}
            {outline.data.turningPoint}
            {copyText("app/features/production/EpisodeDevelopmentPanel.12")}
            {outline.data.endingHook}
          </p>
          {outline.data.scenes.map((scene) => (
            <section
              key={scene.id}
              className="dr-episode-development-panel-c10"
            >
              <h4 className="dr-episode-development-panel-c11">
                {copyText("app/features/production/EpisodeDevelopmentPanel.13")}
                {scene.orderIndex + 1} · {scene.location} · {scene.timeOfDay} ·{" "}
                {scene.durationSeconds}
                {copyText("app/features/production/EpisodeDevelopmentPanel.14")}
              </h4>
              <p>
                {copyText("app/features/production/EpisodeDevelopmentPanel.9")}
                {scene.goal}
                {copyText("app/features/production/EpisodeDevelopmentPanel.15")}
                {scene.conflict}
                {copyText("app/features/production/EpisodeDevelopmentPanel.16")}
                {scene.outcome}
              </p>
              <p>
                {copyText("app/features/production/EpisodeDevelopmentPanel.17")}
                {scene.characters.join("、")}
              </p>
              <SceneQuotes scene={scene} />
              {scene.beats.map((beat) => (
                <p key={beat.id}>
                  {beat.action}
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.18",
                  )}
                  {beat.causalLink}
                </p>
              ))}
              <p className="dr-episode-development-panel-c2">
                {scene.sourceReferences
                  ? copyText(
                      "app/features/production/EpisodeDevelopmentPanel.130",
                    )
                  : copyText(
                      "app/features/production/EpisodeDevelopmentPanel.131",
                    )}
                {scene.sourceReferences
                  ? scene.sourceReferences
                      .map(
                        (source) =>
                          `${source.sourceKind} ${source.sourceId} v${source.sourceVersion}`,
                      )
                      .join("、")
                  : scene.sourceChapters
                      .map(
                        (source) =>
                          `${workflow.episodeDevelopmentBasis?.chapters.find((item) => item.id === source.id)?.title ?? source.id} v${source.version}`,
                      )
                      .join("、")}
              </p>
            </section>
          ))}
        </>
      )}
      {script.success && (
        <div className="dr-episode-development-panel-c12">
          <p>
            {script.data.blocks.length}
            {copyText(
              "app/features/production/EpisodeDevelopmentPanel.19",
            )}{" "}
            {script.data.sceneLinks.length}
            {copyText("app/features/production/EpisodeDevelopmentPanel.20")}
          </p>
          <details className="dr-episode-development-panel-c13">
            <summary>
              {copyText("app/features/production/EpisodeDevelopmentPanel.21")}
            </summary>
            {script.data.sceneLinks.map((scene, index) => (
              <p
                key={scene.sceneId}
                className="dr-episode-development-panel-c14"
              >
                {copyText("app/features/production/EpisodeDevelopmentPanel.13")}
                {index + 1} · {scene.sceneId}：{scene.blockIds.join("、")}
              </p>
            ))}
          </details>
        </div>
      )}
      {storyboard.success && (
        <StoryboardContentView content={storyboard.data} />
      )}
      {patch.success && (
        <section
          aria-label={copyText(
            "app/features/production/EpisodeDevelopmentPanel.22",
          )}
          className="dr-episode-development-panel-c15"
        >
          {workflow.episodeDevelopmentBasis?.storyboardRedo?.sourceReview && (
            <StoryboardSourceReviewReceiptView
              value={
                workflow.episodeDevelopmentBasis.storyboardRedo.sourceReview
              }
            />
          )}
          {workflow.stage === "awaiting-review" &&
            !workflow.recordMergeSource &&
            workflow.episodeDevelopmentBasis?.storyboardRedo && (
              <ProductionRecordMergeReview workflow={workflow} />
            )}
          {workflow.recordMergeSource && (
            <section
              aria-label={copyText(
                "app/features/production/EpisodeDevelopmentPanel.23",
              )}
              className="dr-episode-development-panel-c10"
            >
              <p>
                {copyText("app/features/production/EpisodeDevelopmentPanel.24")}
              </p>
              {workflow.recordMergeSource.comparison.units.map((unit) => {
                const side =
                  workflow.recordMergeSource!.request.choices[unit.id];
                const value = side === "main" ? unit.current : unit.candidate;
                return (
                  <p key={unit.id} className="dr-episode-development-panel-c16">
                    {unit.kind === "shots"
                      ? copyText(
                          "app/features/production/EpisodeDevelopmentPanel.132",
                        )
                      : copyText(
                          "app/features/production/EpisodeDevelopmentPanel.133",
                        )}{" "}
                    {unit.recordId} · {unit.field} ·{" "}
                    {side === "main"
                      ? copyText(
                          "app/features/production/EpisodeDevelopmentPanel.134",
                        )
                      : copyText(
                          "app/features/production/EpisodeDevelopmentPanel.135",
                        )}
                    ：
                    {value.state === "text"
                      ? value.text
                      : copyText(
                          "app/features/production/EpisodeDevelopmentPanel.136",
                        )}
                  </p>
                );
              })}
            </section>
          )}
          <p>
            {patch.data.format === "selected-scene-topology-plan-v1"
              ? copyText("app/features/production/EpisodeDevelopmentPanel.137")
              : patch.data.format === "selected-scene-shot-plan-v1"
                ? copyText(
                    "app/features/production/EpisodeDevelopmentPanel.138",
                  )
                : copyText(
                    "app/features/production/EpisodeDevelopmentPanel.139",
                  )}
            {patch.data.format === "selected-scene-shot-plan-v1" ||
            patch.data.format === "selected-scene-topology-plan-v1"
              ? ""
              : patch.data.format === "selected-storyboard-block-structure-v1"
                ? copyText(
                    "app/features/production/EpisodeDevelopmentPanel.140",
                  )
                : copyText(
                    "app/features/production/EpisodeDevelopmentPanel.141",
                  )}
            {copyText("app/features/production/EpisodeDevelopmentPanel.25")}
          </p>
          {(workflow.episodeDevelopmentBasis?.storyboardRedo?.scope ===
            "confirmed-block-structure-fixed-shots-duration-assets-v1" ||
            workflow.episodeDevelopmentBasis?.storyboardRedo?.scope ===
              "author-frozen-scene-shot-plan-v1") && (
            <div
              aria-label={copyText(
                "app/features/production/EpisodeDevelopmentPanel.26",
              )}
              className="dr-episode-development-panel-c17"
            >
              {workflow.episodeDevelopmentBasis.storyboardRedo.sceneMappings.map(
                (mapping) => (
                  <p key={mapping.sceneId}>
                    {mapping.sceneId}
                    {copyText(
                      "app/features/production/EpisodeDevelopmentPanel.27",
                    )}
                    {mapping.previousBlockIds.join("、")}
                    {copyText(
                      "app/features/production/EpisodeDevelopmentPanel.28",
                    )}
                    {mapping.currentBlockIds.join("、")}
                  </p>
                ),
              )}
            </div>
          )}
          {workflow.episodeDevelopmentBasis?.storyboardRedo?.scope ===
            "author-frozen-scene-topology-plan-v1" && (
            <section
              aria-label={copyText(
                "app/features/production/EpisodeDevelopmentPanel.29",
              )}
              className="dr-episode-development-panel-c10"
            >
              <p className="dr-episode-development-panel-c4">
                {copyText("app/features/production/EpisodeDevelopmentPanel.30")}{" "}
                {
                  workflow.episodeDevelopmentBasis.storyboardRedo
                    .previousOutline.id
                }{" "}
                {copyText("app/features/production/EpisodeDevelopmentPanel.31")}
                {
                  workflow.episodeDevelopmentBasis.storyboardRedo
                    .previousOutline.version
                }{" "}
                {copyText("app/features/production/EpisodeDevelopmentPanel.32")}{" "}
                {workflow.episodeDevelopmentBasis.storyboardRedo.outline.id}
                {copyText("app/features/production/EpisodeDevelopmentPanel.3")}
                {
                  workflow.episodeDevelopmentBasis.storyboardRedo.outline
                    .version
                }{" "}
                {copyText("app/features/production/EpisodeDevelopmentPanel.33")}{" "}
                {workflow.episodeDevelopmentBasis.storyboardRedo.script.id}
                {copyText("app/features/production/EpisodeDevelopmentPanel.3")}
                {
                  workflow.episodeDevelopmentBasis.storyboardRedo.script.version
                }{" "}
                {copyText("app/features/production/EpisodeDevelopmentPanel.34")}{" "}
                {workflow.episodeDevelopmentBasis.storyboardRedo.topologySteps}{" "}
                {copyText("app/features/production/EpisodeDevelopmentPanel.35")}
              </p>
              <StoryboardTopologyPlanView
                value={
                  workflow.episodeDevelopmentBasis.storyboardRedo.topologyPlan
                }
              />
              <p>
                {copyText("app/features/production/EpisodeDevelopmentPanel.36")}
              </p>
            </section>
          )}
          {workflow.episodeDevelopmentBasis?.storyboardRedo?.scope ===
            "author-frozen-scene-shot-plan-v1" && (
            <section
              aria-label={copyText(
                "app/features/production/EpisodeDevelopmentPanel.37",
              )}
              className="dr-episode-development-panel-c18"
            >
              {workflow.episodeDevelopmentBasis.storyboardRedo.scenePlans.map(
                (scene) => (
                  <div key={scene.sceneId}>
                    <p>
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.13",
                      )}
                      {scene.sceneId}
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.38",
                      )}
                      {scene.recordId}
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.3",
                      )}
                      {scene.version}
                    </p>
                    {scene.shots.map((shot) => (
                      <p key={shot.id}>
                        {shot.orderIndex + 1} ·{" "}
                        {shot.retains
                          ? copyText(
                              "app/features/production/EpisodeDevelopmentPanel.142",
                            )
                          : copyText(
                              "app/features/production/EpisodeDevelopmentPanel.143",
                            )}{" "}
                        {shot.id} · {shot.durationSeconds}
                        {copyText(
                          "app/features/production/EpisodeDevelopmentPanel.39",
                        )}{" "}
                        {shot.assetIds.join("、")}
                        {shot.retains
                          ? copyText(
                              "app/features/production/EpisodeDevelopmentPanel.216",
                              {
                                p1: shot.retains.recordId,
                                p2: shot.retains.version,
                              },
                            )
                          : copyText(
                              "app/features/production/EpisodeDevelopmentPanel.144",
                            )}
                      </p>
                    ))}
                  </div>
                ),
              )}
              <p>
                {copyText("app/features/production/EpisodeDevelopmentPanel.40")}{" "}
                {workflow.episodeDevelopmentBasis.storyboardRedo.shots.length}{" "}
                {copyText("app/features/production/EpisodeDevelopmentPanel.41")}
              </p>
            </section>
          )}
          {patch.data.shots.map((shot) => (
            <div key={shot.id} className="dr-episode-development-panel-c19">
              <p className="dr-episode-development-panel-c11">
                {shot.id} · {shot.durationSeconds}
                {copyText("app/features/production/EpisodeDevelopmentPanel.42")}
                {shot.visualAction}
              </p>
              <p>
                {copyText("app/features/production/EpisodeDevelopmentPanel.43")}
                {shot.composition}
                {copyText("app/features/production/EpisodeDevelopmentPanel.44")}
                {shot.camera}
                {copyText("app/features/production/EpisodeDevelopmentPanel.45")}
                {shot.movement}
              </p>
              <p>
                {copyText("app/features/production/EpisodeDevelopmentPanel.46")}
                {shot.sound}
              </p>
              <p className="dr-episode-development-panel-c16">
                {copyText("app/features/production/EpisodeDevelopmentPanel.47")}
                {shot.prompt}
              </p>
              <p className="dr-episode-development-panel-c16">
                {copyText("app/features/production/EpisodeDevelopmentPanel.48")}
                {shot.negativePrompt}
              </p>
              <p className="dr-episode-development-panel-c4">
                {copyText("app/features/production/EpisodeDevelopmentPanel.49")}
                {shot.sourceBlockIds.join("、")}
                {copyText("app/features/production/EpisodeDevelopmentPanel.50")}
                {shot.assetIds.join("、")}
              </p>
              {patch.data.subtitles
                .filter((item) => item.shotId === shot.id)
                .map((subtitle) => (
                  <p key={subtitle.id}>
                    {copyText(
                      "app/features/production/EpisodeDevelopmentPanel.51",
                    )}
                    {subtitle.startSeconds}–{subtitle.endSeconds}
                    {copyText(
                      "app/features/production/EpisodeDevelopmentPanel.42",
                    )}
                    {subtitle.text}
                  </p>
                ))}
            </div>
          ))}
          {patch.data.costRisks.map((risk, index) => (
            <p key={index}>
              {risk.severity} · {risk.reason}
              {copyText("app/features/production/EpisodeDevelopmentPanel.52")}
              {risk.mitigation} · {risk.shotIds.join("、")}
            </p>
          ))}
          <p className="dr-episode-development-panel-c2">
            {copyText("app/features/production/EpisodeDevelopmentPanel.53")}
          </p>
        </section>
      )}
      {!outline.success &&
        !script.success &&
        !storyboard.success &&
        !patch.success && (
          <p className="dr-episode-development-panel-c20">
            {copyText("app/features/production/EpisodeDevelopmentPanel.54")}
          </p>
        )}
    </article>
  );
}

export function EpisodeDevelopmentPanel({ projectId }: { projectId: string }) {
  const client = useStudio();
  const { rememberProductionObjectContext } = useStudioSession();
  const queries = useQueryClient();
  const [params, setParams] = useSearchParams();
  const navigationError = episodeDevelopmentNavigationError(params);
  const requestedResultId = params.get("resultId")?.trim() || undefined;
  const requestedWorkflowId = params.get("workflowId")?.trim() || undefined;
  const requestedEpisodeId = params.get("episodeId");
  const requestedOperation = params.get("operation");
  const requestedResult = useQuery({
    queryKey: [
      "episode-development-exact-result",
      projectId,
      requestedResultId,
      requestedEpisodeId,
      requestedOperation,
      requestedWorkflowId,
    ],
    queryFn: () => client.episodeDevelopments.get(requestedResultId!),
    enabled: !navigationError && Boolean(requestedResultId),
    refetchInterval: 1500,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const exactResult =
    requestedResultId && !navigationError
      ? readExactEpisodeResult(requestedResult, {
          projectId,
          resultId: requestedResultId,
          episodeId: requestedEpisodeId,
          operation: requestedOperation,
          workflowId: requestedWorkflowId,
        })
      : undefined;
  const [pilotDialog, setPilotDialog] = useState<
    | { storyboard?: { id: string; version: number }; previewId?: string }
    | undefined
  >(() =>
    params.get("pilotPackageId")
      ? { previewId: params.get("pilotPackageId")! }
      : undefined,
  );
  const pilotHistory = useQuery({
    queryKey: ["pilot-packages", projectId],
    enabled: !requestedResultId,
    refetchInterval: 5000,
    queryFn: async () => {
      const items: PilotPackageRecord[] = [];
      const seen = new Set<string>();
      let cursor: string | undefined;
      do {
        const page = await client.pilotPackages.list(projectId, cursor, 100);
        if (page.items.some((item) => item.manifest.projectId !== projectId))
          throw new Error(
            copyText("app/features/production/EpisodeDevelopmentPanel.145"),
          );
        items.push(...page.items);
        cursor = page.nextCursor;
        if (cursor && seen.has(cursor))
          throw new Error(
            copyText("app/features/production/EpisodeDevelopmentPanel.146"),
          );
        if (cursor) seen.add(cursor);
      } while (cursor);
      return items;
    },
  });
  const storageKey = `dramaip-episode-development-basis:${projectId}`;
  const [confirmed, setConfirmed] = useState<
    | {
        operation: EpisodeDevelopmentOperation;
        request: EpisodeDevelopmentRequest;
      }
    | undefined
  >(() => {
    if (requestedWorkflowId || navigationError) return undefined;
    try {
      const raw = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
      const request = EpisodeDevelopmentRequestSchema.safeParse(raw?.request);
      return request.success &&
        EpisodeDevelopmentOperationSchema.safeParse(raw.operation).success
        ? { operation: raw.operation, request: request.data }
        : undefined;
    } catch {
      return undefined;
    }
  });
  const [sourceChoice, setSourceChoice] = useState(() => {
    try {
      return parseEpisodeSourceChoice(
        window.localStorage.getItem(episodeSourceChoiceKey(projectId)),
      );
    } catch {
      return undefined;
    }
  });
  const [reviewEnabled, setReviewEnabled] = useState(
    Boolean(confirmed?.request.redoSourceReview),
  );
  const [sourceReviewFrame, setSourceReviewFrame] = useState<{
    client: typeof client;
    frame: StoryboardSourceReviewFrame;
  }>();
  const [originalReviewRestored, setOriginalReviewRestored] = useState(false);
  const [sourceReviewRecovery, setSourceReviewRecovery] = useState(
    confirmed?.request.redoSourceReview ? confirmed : undefined,
  );
  const invalidateSourceReview = useCallback(() => {
    setSourceReviewFrame(undefined);
  }, []);
  const [episodeId, setEpisodeId] = useState(
    params.get("episodeId") ??
      sourceChoice?.episodeId ??
      confirmed?.request.episodeId ??
      "",
  );
  const [operation, setOperation] = useState<EpisodeDevelopmentOperation>(
    EpisodeDevelopmentOperationSchema.safeParse(params.get("operation")).success
      ? EpisodeDevelopmentOperationSchema.parse(params.get("operation"))
      : (confirmed?.operation ?? "episode-outline"),
  );
  const [error, setError] = useState<string>();
  const [narrativeMode, setNarrativeMode] = useState<"season" | "episode">(
    confirmed?.request.episodeNarrativeContext ? "episode" : "season",
  );
  const [episodeContext, setEpisodeContext] = useState<NarrativeContextRequest>(
    confirmed?.request.episodeNarrativeContext ?? {
      format: "narrative-context-v1",
      chapters: [],
    },
  );
  const [redoSelection, setRedoSelection] = useState<
    | {
        baseId: string;
        shotIds: string[];
        mode?: EpisodeDevelopmentRequest["redoMode"];
        shotPlan?: StoryboardShotPlanRequest;
        topologyPlan?: StoryboardTopologyPlanRequest;
      }
    | undefined
  >(() =>
    confirmed?.request.baseStoryboardId && confirmed.request.redoShots
      ? {
          baseId: confirmed.request.baseStoryboardId,
          shotIds: confirmed.request.redoShots.map((item) => item.shotId),
          mode: confirmed.request.redoMode,
          shotPlan: confirmed.request.redoShotPlan,
          topologyPlan: confirmed.request.redoTopologyPlan,
        }
      : undefined,
  );
  const [sourceScriptId, setSourceScriptId] = useState(
    sourceChoice &&
      (!params.get("episodeId") ||
        sourceChoice.episodeId === params.get("episodeId"))
      ? (sourceChoice.sourceScript?.id ?? "")
      : (confirmed?.request.direct?.sourceScript?.id ?? ""),
  );
  const saveChoice = (value: EpisodeSourceChoice) => {
    window.localStorage.setItem(
      episodeSourceChoiceKey(projectId),
      JSON.stringify(value),
    );
    setSourceChoice(value);
  };
  const [requireSourceChoice, setRequireSourceChoice] = useState(false);
  const [durationSeconds, setDurationSeconds] = useState(
    confirmed?.request.direct?.durationSeconds ?? 90,
  );
  const linkedWorkflow = useQuery({
    queryKey: [
      "episode-development-linked-workflow",
      projectId,
      requestedWorkflowId,
      requestedEpisodeId,
      requestedOperation,
    ],
    queryFn: async () => {
      const value = CreationWorkflowSchema.parse(
        await client.creation.get(requestedWorkflowId!),
      );
      if (
        !matchesEpisodeWorkflow(value, {
          projectId,
          workflowId: requestedWorkflowId!,
          episodeId: requestedEpisodeId,
          operation: requestedOperation,
        })
      )
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.147"),
        );
      return value;
    },
    enabled:
      !navigationError && !requestedResultId && Boolean(requestedWorkflowId),
    staleTime: 0,
    refetchOnMount: "always",
  });
  const exactWorkflow =
    requestedWorkflowId && !navigationError
      ? readExactEpisodeWorkflow(linkedWorkflow, {
          projectId,
          workflowId: requestedWorkflowId,
          episodeId: requestedEpisodeId,
          operation: requestedOperation,
        })
      : undefined;
  useEffect(() => {
    const value = exactWorkflow;
    if (!value?.input.episodeDevelopmentRequest) return;
    const next = {
      operation: value.input.operation as EpisodeDevelopmentOperation,
      request: value.input.episodeDevelopmentRequest,
    };
    setConfirmed(next);
    setReviewEnabled(Boolean(next.request.redoSourceReview));
    setSourceReviewRecovery(next.request.redoSourceReview ? next : undefined);
    setSourceReviewFrame(undefined);
    setOriginalReviewRestored(false);
    setEpisodeId(next.request.episodeId);
    setOperation(next.operation);
    setRedoSelection(
      next.request.baseStoryboardId && next.request.redoShots
        ? {
            baseId: next.request.baseStoryboardId,
            shotIds: next.request.redoShots.map((item) => item.shotId),
            mode: next.request.redoMode,
            shotPlan: next.request.redoShotPlan,
            topologyPlan: next.request.redoTopologyPlan,
          }
        : undefined,
    );
    setNarrativeMode(
      next.request.episodeNarrativeContext ? "episode" : "season",
    );
    setEpisodeContext(
      next.request.episodeNarrativeContext ?? {
        format: "narrative-context-v1",
        chapters: [],
      },
    );
    if (next.request.direct) {
      setSourceScriptId(next.request.direct.sourceScript?.id ?? "");
      setDurationSeconds(next.request.direct.durationSeconds);
      const selected = {
        episodeId: next.request.episodeId,
        sourceScript: next.request.direct.sourceScript,
      };
      try {
        saveChoice(selected);
      } catch (cause) {
        setError(message(cause));
      }
    }
  }, [exactWorkflow, projectId]);
  const catalog = useQuery({
    queryKey: ["episode-development-sources", projectId],
    queryFn: () => client.episodeDevelopments.sources(projectId),
    refetchInterval: 1500,
    enabled: !requestedResultId,
  });
  const history = useQuery({
    queryKey: ["episode-development", projectId],
    refetchInterval: 1500,
    enabled: !requestedResultId,
    queryFn: async () => {
      const items: EpisodeDevelopmentResult[] = [];
      const seen = new Set<string>();
      let cursor: string | undefined;
      do {
        const page = await client.episodeDevelopments.list(
          projectId,
          cursor,
          100,
        );
        items.push(...page.items);
        cursor = page.nextCursor;
        if (cursor && seen.has(cursor))
          throw new Error(
            copyText("app/features/production/EpisodeDevelopmentPanel.148"),
          );
        if (cursor) seen.add(cursor);
      } while (cursor);
      return items;
    },
  });
  const direct = catalog.data?.direct;
  const narrativeScope =
    catalog.data?.narrativeSourceScope ??
    catalog.data?.narrativeSources?.chapters;
  const narrativeChapters = useQuery({
    queryKey: [
      "episode-independent-narrative-chapters",
      projectId,
      narrativeScope,
    ],
    enabled:
      !requestedResultId &&
      !direct &&
      operation === "episode-outline" &&
      narrativeMode === "episode" &&
      Boolean(catalog.data?.seasonPlan && narrativeScope),
    queryFn: async () => {
      if (!narrativeScope)
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.149"),
        );
      const values = await client.chapters.list(projectId);
      return narrativeScope.map((source) => {
        const matches = values.filter((item) => item.id === source.id);
        if (
          matches.length !== 1 ||
          matches[0]!.projectId !== projectId ||
          matches[0]!.version !== source.version
        )
          throw new Error(
            copyText("app/features/production/EpisodeDevelopmentPanel.150"),
          );
        return matches[0]!;
      });
    },
    staleTime: 0,
    refetchOnMount: "always",
  });
  const episodes = direct?.episodes ?? catalog.data?.episodes;
  const currentEpisodeId = episodeId || episodes?.[0]?.id;
  const originalScripts =
    direct?.episodes.find((item) => item.id === currentEpisodeId)?.scripts ??
    [];
  const selectedSourceId =
    sourceScriptId ||
    (!requireSourceChoice &&
    !sourceChoice &&
    direct?.entryPath === "script" &&
    originalScripts.length === 1
      ? originalScripts[0]!.id
      : "");
  const outline = catalog.data?.currentResults.find(
    (item) =>
      item.episodeId === currentEpisodeId &&
      item.operation === "episode-outline",
  );
  const script = catalog.data?.currentResults.find(
    (item) =>
      item.episodeId === currentEpisodeId &&
      item.operation === "episode-script",
  );
  const storyboard = catalog.data?.currentResults.find(
    (item) =>
      item.episodeId === currentEpisodeId &&
      item.operation === "storyboard-package",
  );
  const navigationReferences = productionReferencesForEpisodeResult(
    requestedResultId ? exactResult : (script ?? outline),
    projectId,
  );
  useEffect(() => {
    if (
      navigationReferences &&
      (!requestedResultId || !requestedResult.isFetching)
    )
      rememberProductionObjectContext(projectId, navigationReferences);
  }, [
    projectId,
    navigationReferences?.episodeId,
    navigationReferences?.scriptId,
    requestedResultId,
    requestedResult.isFetching,
    rememberProductionObjectContext,
  ]);
  const selectedRedo =
    redoSelection?.baseId === storyboard?.id
      ? (redoSelection?.shotIds ?? [])
      : [];
  const sourceReviewScopeKey = JSON.stringify({
    projectId,
    episodeId: currentEpisodeId,
    operation,
    storyboard: storyboard && [
      storyboard.id,
      storyboard.version,
      storyboard.sourceState,
    ],
    outline: outline && [outline.id, outline.version, outline.sourceState],
    script: script && [
      script.id,
      script.version,
      script.scriptId,
      script.scriptDocumentVersion,
      script.sourceState,
    ],
    source: direct
      ? [direct.project, direct.authorIntent]
      : catalog.data?.seasonPlan,
    storyBibleCount: catalog.data?.storyBibleCount,
    redoSelection,
  });
  const currentSourceReview =
    !catalog.error && !history.error && sourceReviewFrame?.client === client
      ? currentStoryboardSourceReviewFrame(
          sourceReviewFrame.frame,
          storyboard,
          selectedRedo,
          sourceReviewScopeKey,
        )
      : undefined;
  const liveSourceReview = useRef({
    scopeKey: sourceReviewScopeKey,
    frame: currentSourceReview,
    enabled: reviewEnabled,
  });
  liveSourceReview.current = {
    scopeKey: sourceReviewScopeKey,
    frame: currentSourceReview,
    enabled: reviewEnabled,
  };
  const freezeSourceReview = useCallback(
    (frame: StoryboardSourceReviewFrame) => {
      if (
        frame.scopeKey !== liveSourceReview.current.scopeKey ||
        !liveSourceReview.current.enabled
      )
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.151"),
        );
      setSourceReviewFrame({ client, frame });
      setOriginalReviewRestored(false);
    },
    [client],
  );
  const restoreOriginalSourceReview = () => {
    try {
      const raw = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
      const request = EpisodeDevelopmentRequestSchema.parse(raw?.request);
      if (
        raw?.operation !== "storyboard-package" ||
        !request.redoSourceReview ||
        !request.redoShots ||
        !request.baseStoryboardId ||
        (request.direct && request.direct.project.id !== projectId)
      )
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.152"),
        );
      const next = { operation: "storyboard-package" as const, request };
      setSourceReviewRecovery(next);
      setConfirmed(next);
      setEpisodeId(request.episodeId);
      setOperation(next.operation);
      setRedoSelection({
        baseId: request.baseStoryboardId,
        shotIds: request.redoShots.map((item) => item.shotId),
        mode: request.redoMode,
        shotPlan: request.redoShotPlan,
        topologyPlan: request.redoTopologyPlan,
      });
      setReviewEnabled(true);
      setSourceReviewFrame(undefined);
      setOriginalReviewRestored(true);
      setError(undefined);
    } catch (cause) {
      setError(message(cause));
    }
  };
  const ready =
    !navigationError &&
    (!requestedWorkflowId || Boolean(exactWorkflow)) &&
    !catalog.error &&
    !history.error &&
    !narrativeChapters.error &&
    confirmed?.operation === operation &&
    confirmed.request.episodeId === currentEpisodeId &&
    (exactWorkflow ||
      (Boolean(confirmed.request.redoSourceReview) === reviewEnabled &&
        (!reviewEnabled ||
          (originalReviewRestored &&
            sameFrozenOwnerSnapshot(
              confirmed.request.redoShots?.map((item) => item.shotId),
              selectedRedo,
            ) &&
            confirmed.request.baseStoryboardId === redoSelection?.baseId &&
            confirmed.request.redoMode === redoSelection?.mode &&
            sameFrozenOwnerSnapshot(
              {
                shotPlan: confirmed.request.redoShotPlan,
                topologyPlan: confirmed.request.redoTopologyPlan,
              },
              {
                shotPlan: redoSelection?.shotPlan,
                topologyPlan: redoSelection?.topologyPlan,
              },
            )) ||
          (currentSourceReview &&
            sameFrozenOwnerSnapshot(
              confirmed.request.redoSourceReview,
              currentSourceReview.review,
            ))))) &&
    Boolean(direct) === Boolean(confirmed.request.direct) &&
    (Boolean(direct) ||
      seasonNarrativeRequestMatches(
        catalog.data?.seasonPlan,
        Boolean(catalog.data?.narrativeSources),
        confirmed.request,
      ) ||
      // A deep-linked historical candidate remains reviewable/discardable.
      // New starts and adoption still revalidate its exact old basis in Runtime.
      (exactWorkflow?.input.operation === operation &&
        sameEpisodeDevelopmentRequest(
          exactWorkflow.input.episodeDevelopmentRequest,
          confirmed.request,
        ))) &&
    (operation !== "episode-outline" ||
      Boolean(direct) ||
      (narrativeMode === "episode"
        ? JSON.stringify(confirmed.request.episodeNarrativeContext) ===
          JSON.stringify(episodeContext)
        : !confirmed.request.episodeNarrativeContext)) &&
    (operation !== "episode-outline" ||
      !direct ||
      (confirmed.request.direct?.durationSeconds === durationSeconds &&
        (confirmed.request.direct.sourceScript?.id ?? "") ===
          selectedSourceId));
  const refresh = async () => {
    await Promise.all([
      queries.invalidateQueries({
        queryKey: ["episode-development-exact-result", projectId],
      }),
      queries.invalidateQueries({
        queryKey: ["episode-development-sources", projectId],
      }),
      queries.invalidateQueries({
        queryKey: ["episode-development", projectId],
      }),
      queries.invalidateQueries({ queryKey: ["production-records"] }),
    ]);
  };
  const confirmBasis = async () => {
    try {
      const frozenReview = reviewEnabled ? currentSourceReview : undefined;
      const frozenScope = sourceReviewScopeKey;
      const originalStorage = window.localStorage.getItem(storageKey);
      if (reviewEnabled && !frozenReview)
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.153"),
        );
      const data = await catalog.refetch();
      const sources = data.data;
      if (data.error || !sources || !currentEpisodeId)
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.154"),
        );
      const directEpisode = sources.direct?.episodes.find(
        (item) => item.id === currentEpisodeId,
      );
      if (
        sources.direct
          ? !sources.direct.authorIntent || !directEpisode
          : !sources.seasonPlan ||
            !sources.episodes.some((item) => item.id === currentEpisodeId)
      )
        throw new Error(
          sources.direct
            ? copyText("app/features/production/EpisodeDevelopmentPanel.155")
            : copyText("app/features/production/EpisodeDevelopmentPanel.156"),
        );
      const currentOutline = data.data.currentResults.find(
        (item) =>
          item.episodeId === currentEpisodeId &&
          item.operation === "episode-outline",
      );
      const currentScript = data.data.currentResults.find(
        (item) =>
          item.episodeId === currentEpisodeId &&
          item.operation === "episode-script",
      );
      if (
        operation !== "episode-outline" &&
        (!currentOutline || currentOutline.sourceState !== "current")
      )
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.157"),
        );
      const currentStoryboard = data.data.currentResults.find(
        (item) =>
          item.episodeId === currentEpisodeId &&
          item.operation === "storyboard-package",
      );
      if (
        operation === "storyboard-package" &&
        redoSelection?.baseId === currentStoryboard?.id &&
        redoSelection?.mode &&
        !selectedRedo.length
      )
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.158"),
        );
      if (
        !sources.direct &&
        operation === "episode-outline" &&
        narrativeMode === "episode"
      ) {
        const actual = await narrativeChapters.refetch();
        if (actual.error || !actual.data)
          throw new Error(
            copyText("app/features/production/EpisodeDevelopmentPanel.159"),
          );
      }
      if (
        operation === "storyboard-package" &&
        selectedRedo.length &&
        currentStoryboard?.id !== redoSelection?.baseId
      )
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.160"),
        );
      if (
        operation === "storyboard-package" &&
        (!currentScript?.scriptId || currentScript.sourceState !== "current")
      )
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.161"),
        );
      const original = directEpisode?.scripts.find(
        (item) => item.id === selectedSourceId,
      );
      if (
        sources.direct &&
        operation === "episode-outline" &&
        selectedSourceId &&
        !original
      )
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.162"),
        );
      if (
        sources.direct &&
        operation === "episode-outline" &&
        sourceChoice?.episodeId === currentEpisodeId &&
        !episodeSourceChoiceMatches(sourceChoice, {
          episodeId: currentEpisodeId,
          sourceScript: original,
        })
      )
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.163"),
        );
      if (
        redoSelection?.mode === "scene-topology-plan" &&
        (redoSelection.baseId !== currentStoryboard?.id ||
          !redoSelection.topologyPlan ||
          !selectedRedo.length)
      )
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.164"),
        );
      if (frozenReview) {
        if (
          !currentStoryboard ||
          currentStoryboard.id !== frozenReview.reference.id ||
          currentStoryboard.version !== frozenReview.reference.version
        )
          throw new Error(
            copyText("app/features/production/EpisodeDevelopmentPanel.165"),
          );
        const actual = await client.episodeDevelopments.impact(
          currentStoryboard.id,
          frozenReview.reference,
          frozenReview.review.attribution,
        );
        if (!matchesStoryboardSourceReviewObservation(frozenReview, actual)) {
          invalidateSourceReview();
          throw new Error(
            copyText("app/features/production/EpisodeDevelopmentPanel.166"),
          );
        }
      }
      const request = EpisodeDevelopmentRequestSchema.parse({
        ...(sources.direct
          ? {
              direct:
                operation === "episode-outline"
                  ? {
                      entryPath: sources.direct.entryPath,
                      project: sources.direct.project,
                      authorIntent: sources.direct.authorIntent,
                      episode: {
                        id: directEpisode!.id,
                        version: directEpisode!.version,
                      },
                      durationSeconds,
                      ...(original
                        ? {
                            sourceScript: {
                              id: original.id,
                              version: original.version,
                              documentVersion: original.documentVersion,
                            },
                          }
                        : {}),
                    }
                  : currentOutline!.basis.request.direct,
            }
          : {
              seasonPlan: sources.seasonPlan,
              ...(operation === "episode-outline"
                ? narrativeMode === "episode"
                  ? { episodeNarrativeContext: episodeContext }
                  : sources.narrativeSources
                    ? { inheritSeasonNarrative: true }
                    : {}
                : {
                    ...(currentOutline!.basis.request.inheritSeasonNarrative
                      ? { inheritSeasonNarrative: true }
                      : {}),
                    ...(currentOutline!.basis.request.episodeNarrativeContext
                      ? {
                          episodeNarrativeContext:
                            currentOutline!.basis.request
                              .episodeNarrativeContext,
                        }
                      : {}),
                  }),
            }),
        episodeId: currentEpisodeId,
        ...(operation === "episode-outline"
          ? { sourceEvidenceFormat: "exact-expression-quotes-v1" }
          : currentOutline!.basis.request.sourceEvidenceFormat
            ? {
                sourceEvidenceFormat:
                  currentOutline!.basis.request.sourceEvidenceFormat,
              }
            : {}),
        ...(operation === "episode-outline"
          ? { baseOutlineId: currentOutline?.id }
          : {
              outline: {
                id: currentOutline!.id,
                version: currentOutline!.version,
              },
              baseScriptDocumentVersion: currentScript?.scriptDocumentVersion,
              ...(operation === "episode-script"
                ? { baseScriptId: currentScript?.id }
                : {
                    script: {
                      id: currentScript!.id,
                      version: currentScript!.version,
                    },
                    baseStoryboardId: currentStoryboard?.id,
                    ...(selectedRedo.length
                      ? {
                          ...(redoSelection?.baseId === currentStoryboard?.id &&
                          redoSelection?.mode
                            ? {
                                redoMode: redoSelection.mode,
                                ...(redoSelection.mode === "scene-shot-plan"
                                  ? { redoShotPlan: redoSelection.shotPlan }
                                  : redoSelection.mode === "scene-topology-plan"
                                    ? {
                                        redoTopologyPlan:
                                          redoSelection.topologyPlan,
                                      }
                                    : {}),
                              }
                            : {}),
                          redoShots: selectedRedo.map((shotId) => {
                            const binding =
                              currentStoryboard?.productionRecords?.find(
                                (item) =>
                                  item.kind === "shots" &&
                                  item.stableId === shotId,
                              );
                            if (!binding)
                              throw new Error(
                                copyText(
                                  "app/features/production/EpisodeDevelopmentPanel.167",
                                ),
                              );
                            const reviewed = frozenReview?.review.shots.find(
                              (item) => item.shotId === shotId,
                            );
                            if (
                              frozenReview &&
                              (!reviewed ||
                                reviewed.decision !== "redo" ||
                                reviewed.record.id !== binding.id)
                            )
                              throw new Error(
                                copyText(
                                  "app/features/production/EpisodeDevelopmentPanel.168",
                                ),
                              );
                            return {
                              shotId,
                              recordId: binding.id,
                              version:
                                reviewed?.record.version ?? binding.version,
                            };
                          }),
                          ...(frozenReview
                            ? { redoSourceReview: frozenReview.review }
                            : {}),
                        }
                      : {}),
                  }),
            }),
      });
      // Author edits can make the receipt's document version stale. Reconfirm
      // from the actual AST, not the old adopted snapshot's version.
      if (operation !== "episode-outline" && currentScript?.scriptId)
        request.baseScriptDocumentVersion = (
          await client.screenplays.get(currentScript.scriptId)
        ).version;
      if (
        frozenReview &&
        (liveSourceReview.current.scopeKey !== frozenScope ||
          liveSourceReview.current.frame !== frozenReview ||
          !liveSourceReview.current.enabled)
      )
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.169"),
        );
      if (window.localStorage.getItem(storageKey) !== originalStorage)
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.170"),
        );
      const next = { operation, request };
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      if (window.localStorage.getItem(storageKey) !== JSON.stringify(next))
        throw new Error(
          copyText("app/features/production/EpisodeDevelopmentPanel.171"),
        );
      setConfirmed(next);
      if (request.redoSourceReview) setSourceReviewRecovery(next);
      setOriginalReviewRestored(false);
      if (request.direct) {
        setSourceScriptId(request.direct.sourceScript?.id ?? "");
        setDurationSeconds(request.direct.durationSeconds);
      }
      setError(undefined);
      const newSearch = newEpisodeConfirmationSearch(
        params.toString(),
        next,
        exactWorkflow,
      );
      if (newSearch !== undefined) setParams(newSearch, { replace: true });
    } catch (cause) {
      if (reviewEnabled) invalidateSourceReview();
      setError(message(cause));
    }
  };
  if (navigationError)
    return (
      <section
        aria-label={copyText(
          "app/features/production/EpisodeDevelopmentPanel.55",
        )}
      >
        <p role="alert">{navigationError}</p>
      </section>
    );
  return (
    <section
      aria-label={copyText(
        "app/features/production/EpisodeDevelopmentPanel.55",
      )}
      className="dr-episode-development-panel-c21"
    >
      {requestedResultId && (
        <section
          aria-label={copyText(
            "app/features/production/EpisodeDevelopmentPanel.56",
          )}
          className="dr-episode-development-panel-c22"
        >
          <h2 className="dr-episode-development-panel-c8">
            {copyText("app/features/production/EpisodeDevelopmentPanel.56")}
          </h2>
          <p className="dr-episode-development-panel-c6">
            {copyText("app/features/production/EpisodeDevelopmentPanel.57")}
          </p>
          {requestedResult.error ? (
            <p role="alert">{message(requestedResult.error)}</p>
          ) : requestedResult.isPending ||
            !requestedResult.isFetchedAfterMount ? (
            <p role="status">
              {copyText("app/features/production/EpisodeDevelopmentPanel.58")}
            </p>
          ) : !exactResult ? (
            <p role="alert">
              {copyText("app/features/production/EpisodeDevelopmentPanel.59")}
            </p>
          ) : (
            <p className="dr-episode-development-panel-c23">
              {requestedResult.isFetching &&
                copyText("app/features/production/EpisodeDevelopmentPanel.172")}
              {operationLabel[exactResult.operation]}
              {copyText("app/features/production/EpisodeDevelopmentPanel.3")}
              {exactResult.version} ·{" "}
              {exactResult.sourceState === "current"
                ? copyText(
                    "app/features/production/EpisodeDevelopmentPanel.173",
                  )
                : copyText(
                    "app/features/production/EpisodeDevelopmentPanel.174",
                  )}
            </p>
          )}
          <Link
            className="dr-episode-development-panel-c24"
            to={`/projects/${encodeURIComponent(projectId)}/tools/episode-development`}
          >
            {copyText("app/features/production/EpisodeDevelopmentPanel.60")}
          </Link>
        </section>
      )}
      {!requestedResultId && (
        <div className="dr-episode-development-panel-c25">
          {requestedWorkflowId && !exactWorkflow && !linkedWorkflow.error && (
            <p role="status">
              {copyText("app/features/production/EpisodeDevelopmentPanel.61")}
            </p>
          )}
          <h2 className="dr-episode-development-panel-c8">
            {direct
              ? copyText("app/features/production/EpisodeDevelopmentPanel.175")
              : copyText("app/features/production/EpisodeDevelopmentPanel.176")}
          </h2>
          <p className="dr-episode-development-panel-c6">
            {direct
              ? copyText("app/features/production/EpisodeDevelopmentPanel.177")
              : copyText("app/features/production/EpisodeDevelopmentPanel.178")}
            {copyText("app/features/production/EpisodeDevelopmentPanel.62")}
            {direct
              ? copyText("app/features/production/EpisodeDevelopmentPanel.179")
              : copyText("app/features/production/EpisodeDevelopmentPanel.180")}
            {copyText("app/features/production/EpisodeDevelopmentPanel.63")}
          </p>
          <p className="dr-episode-development-panel-c23">
            {direct ? (
              copyText("app/features/production/EpisodeDevelopmentPanel.217", {
                p1: direct.project.version,
                p2: direct.authorIntent
                  ? `v${direct.authorIntent.version}`
                  : copyText(
                      "app/features/production/EpisodeDevelopmentPanel.181",
                    ),
              })
            ) : (
              <>
                {copyText("app/features/production/EpisodeDevelopmentPanel.64")}
                {catalog.data?.seasonPlan
                  ? `v${catalog.data.seasonPlan.version}`
                  : copyText(
                      "app/features/production/EpisodeDevelopmentPanel.182",
                    )}
              </>
            )}{" "}
            {copyText("app/features/production/EpisodeDevelopmentPanel.65")}
            {catalog.data?.storyBibleCount ??
              copyText(
                "app/features/production/EpisodeDevelopmentPanel.183",
              )}{" "}
            {copyText("app/features/production/EpisodeDevelopmentPanel.66")}
          </p>
          <Link
            className="dr-episode-development-panel-c26"
            to={`/projects/${projectId}/tools/${direct ? "author-intent" : "season-plan"}`}
          >
            {direct
              ? copyText("app/features/production/EpisodeDevelopmentPanel.184")
              : copyText("app/features/production/EpisodeDevelopmentPanel.185")}
          </Link>
          <label className="dr-episode-development-panel-c27">
            {copyText("app/features/production/EpisodeDevelopmentPanel.67")}
            <NativeSelect
              aria-label={copyText(
                "app/features/production/EpisodeDevelopmentPanel.67",
              )}
              className="dr-episode-development-panel-c28"
              value={currentEpisodeId ?? ""}
              onChange={(event) => {
                setEpisodeId(event.target.value);
                setEpisodeContext({
                  format: "narrative-context-v1",
                  chapters: [],
                });
                setNarrativeMode("season");
                setConfirmed(undefined);
                setSourceScriptId("");
                try {
                  saveChoice({ episodeId: event.target.value });
                } catch (cause) {
                  setError(message(cause));
                }
              }}
            >
              {episodes?.map((item) => (
                <option key={item.id} value={item.id}>
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.68",
                  )}
                  {item.orderIndex + 1}
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.69",
                  )}
                  {item.title}
                </option>
              ))}
            </NativeSelect>
          </label>
          {direct && operation === "episode-outline" && (
            <div className="dr-episode-development-panel-c29">
              <label>
                {copyText("app/features/production/EpisodeDevelopmentPanel.70")}
                <NativeSelect
                  aria-label={copyText(
                    "app/features/production/EpisodeDevelopmentPanel.70",
                  )}
                  className="dr-episode-development-panel-c28"
                  value={selectedSourceId}
                  onChange={(event) => {
                    setSourceScriptId(event.target.value);
                    const source = originalScripts.find(
                      (item) => item.id === event.target.value,
                    );
                    if (currentEpisodeId)
                      try {
                        saveChoice({
                          episodeId: currentEpisodeId,
                          ...(source
                            ? {
                                sourceScript: {
                                  id: source.id,
                                  version: source.version,
                                  documentVersion: source.documentVersion,
                                },
                              }
                            : {}),
                        });
                      } catch (cause) {
                        setError(message(cause));
                      }
                  }}
                >
                  <option value="">
                    {direct.entryPath === "script"
                      ? copyText(
                          "app/features/production/EpisodeDevelopmentPanel.186",
                        )
                      : copyText(
                          "app/features/production/EpisodeDevelopmentPanel.187",
                        )}
                  </option>
                  {originalScripts.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.71",
                      )}
                      {item.version}
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.72",
                      )}{" "}
                      {item.documentVersion === null
                        ? copyText(
                            "app/features/production/EpisodeDevelopmentPanel.188",
                          )
                        : `v${item.documentVersion}`}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label>
                {copyText("app/features/production/EpisodeDevelopmentPanel.73")}
                <input
                  aria-label={copyText(
                    "app/features/production/EpisodeDevelopmentPanel.73",
                  )}
                  className="dr-episode-development-panel-c30"
                  type="number"
                  min={30}
                  max={1800}
                  value={durationSeconds}
                  onChange={(event) =>
                    setDurationSeconds(Number(event.target.value))
                  }
                />
              </label>
            </div>
          )}
          {direct &&
            operation === "episode-outline" &&
            sourceChoice &&
            sourceChoice.episodeId === currentEpisodeId && (
              <p className="dr-episode-development-panel-c6">
                {copyText("app/features/production/EpisodeDevelopmentPanel.74")}
                {sourceChoice.sourceScript
                  ? copyText(
                      "app/features/production/EpisodeDevelopmentPanel.218",
                      {
                        p1: sourceChoice.sourceScript.id,
                        p2: sourceChoice.sourceScript.version,
                        p3:
                          sourceChoice.sourceScript.documentVersion === null
                            ? copyText(
                                "app/features/production/EpisodeDevelopmentPanel.188",
                              )
                            : `v${sourceChoice.sourceScript.documentVersion}`,
                      },
                    )
                  : copyText(
                      "app/features/production/EpisodeDevelopmentPanel.189",
                    )}
                {copyText("app/features/production/EpisodeDevelopmentPanel.75")}
              </p>
            )}
          {direct && currentEpisodeId && operation === "episode-outline" && (
            <ScreenplayImportPanel
              key={`${projectId}:${currentEpisodeId}`}
              projectId={projectId}
              episodeId={currentEpisodeId}
              onImported={() => {
                setRequireSourceChoice(true);
                void refresh();
                void queries.invalidateQueries({
                  queryKey: ["direct-script-cockpit-evidence", projectId],
                });
              }}
            />
          )}
          {!direct && catalog.data?.seasonPlan && (
            <section
              aria-label={copyText(
                "app/features/production/EpisodeDevelopmentPanel.76",
              )}
              className="dr-episode-development-panel-c31"
            >
              {operation === "episode-outline" && (
                <label className="dr-episode-development-panel-c27">
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.77",
                  )}
                  <NativeSelect
                    aria-label={copyText(
                      "app/features/production/EpisodeDevelopmentPanel.77",
                    )}
                    className="dr-episode-development-panel-c32"
                    value={narrativeMode}
                    onChange={(event) => {
                      setNarrativeMode(
                        event.target.value as "season" | "episode",
                      );
                      setConfirmed(undefined);
                    }}
                  >
                    <option value="season">
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.78",
                      )}
                    </option>
                    <option value="episode">
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.79",
                      )}
                    </option>
                  </NativeSelect>
                </label>
              )}
              <p className="dr-episode-development-panel-c23">
                {copyText("app/features/production/EpisodeDevelopmentPanel.80")}{" "}
                {catalog.data.episodes.find(
                  (item) => item.id === currentEpisodeId,
                )?.sourceChapters.length ?? 0}{" "}
                {copyText("app/features/production/EpisodeDevelopmentPanel.81")}
              </p>
              {operation === "episode-outline" &&
              narrativeMode === "episode" ? (
                <>
                  {narrativeChapters.error && (
                    <p role="alert">
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.82",
                      )}
                      {message(narrativeChapters.error)}
                    </p>
                  )}
                  {!narrativeChapters.error && narrativeChapters.data && (
                    <NovelContextPicker
                      key={`${projectId}:${currentEpisodeId}:${catalog.data.seasonPlan.id}:${catalog.data.seasonPlan.version}`}
                      scope={{
                        projectId,
                        title: copyText(
                          "app/features/production/EpisodeDevelopmentPanel.190",
                        ),
                      }}
                      purpose="planning"
                      chapters={narrativeChapters.data}
                      request={episodeContext}
                      disabled={Boolean(catalog.error || history.error)}
                      onChange={(value) => {
                        setEpisodeContext(value);
                        setConfirmed(undefined);
                      }}
                    />
                  )}
                </>
              ) : operation !== "episode-outline" &&
                outline?.basis.sourceBasis &&
                outline.basis.contextChapters ? (
                <NarrativeSourceCoverage
                  basis={outline.basis.sourceBasis}
                  chapters={outline.basis.contextChapters}
                  label={copyText(
                    "app/features/production/EpisodeDevelopmentPanel.191",
                  )}
                />
              ) : catalog.data.narrativeSources ? (
                <>
                  <p className="dr-episode-development-panel-c23">
                    {copyText(
                      "app/features/production/EpisodeDevelopmentPanel.83",
                    )}{" "}
                    {catalog.data.narrativeSources.chapters.length}{" "}
                    {copyText(
                      "app/features/production/EpisodeDevelopmentPanel.84",
                    )}
                  </p>
                  <NarrativeSourceCoverage
                    basis={catalog.data.narrativeSources.basis}
                    chapters={catalog.data.narrativeSources.chapters}
                    label={copyText(
                      "app/features/production/EpisodeDevelopmentPanel.192",
                    )}
                  />
                </>
              ) : (
                <p className="dr-episode-development-panel-c6">
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.85",
                  )}
                </p>
              )}
            </section>
          )}
          {operation === "storyboard-package" &&
            storyboard?.content.kind === "storyboard-package" && (
              <section
                aria-label={copyText(
                  "app/features/production/EpisodeDevelopmentPanel.86",
                )}
                className="dr-episode-development-panel-c1"
              >
                <h3 className="dr-episode-development-panel-c11">
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.87",
                  )}
                </h3>
                <p>
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.88",
                  )}
                </p>
                <label className="dr-episode-development-panel-c33">
                  <input
                    type="checkbox"
                    checked={
                      redoSelection?.baseId === storyboard.id &&
                      redoSelection.mode === "confirmed-block-structure"
                    }
                    onChange={(event) => {
                      setRedoSelection({
                        baseId: storyboard.id,
                        shotIds: selectedRedo,
                        ...(event.target.checked
                          ? { mode: "confirmed-block-structure" as const }
                          : {}),
                      });
                      setConfirmed(undefined);
                    }}
                  />
                  <span>
                    {copyText(
                      "app/features/production/EpisodeDevelopmentPanel.89",
                    )}
                  </span>
                </label>
                <Button
                  variant="secondary"
                  disabled={Boolean(
                    catalog.error ||
                    history.error ||
                    catalog.isFetching ||
                    history.isFetching ||
                    !outline ||
                    !script,
                  )}
                  onClick={() => {
                    try {
                      const previousOutline = history.data?.find(
                          (value) =>
                            value.id === storyboard.basis.request.outline?.id,
                        ),
                        previousScript = history.data?.find(
                          (value) =>
                            value.id === storyboard.basis.request.script?.id,
                        );
                      if (
                        !previousOutline ||
                        !previousScript ||
                        !outline ||
                        !script
                      )
                        throw new Error(
                          copyText(
                            "app/features/production/EpisodeDevelopmentPanel.193",
                          ),
                        );
                      const topologyPlan = draftStoryboardTopologyPlan(
                        storyboard,
                        previousOutline,
                        previousScript,
                        outline,
                        script,
                      );
                      setRedoSelection({
                        baseId: storyboard.id,
                        mode: "scene-topology-plan",
                        topologyPlan,
                        shotIds: topologySelectedOldShotIds(
                          storyboard,
                          topologyPlan,
                        ),
                      });
                      setConfirmed(undefined);
                      setError(undefined);
                    } catch (cause) {
                      setError(message(cause));
                    }
                  }}
                >
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.90",
                  )}
                </Button>
                <label className="dr-episode-development-panel-c33">
                  <input
                    type="checkbox"
                    checked={
                      redoSelection?.baseId === storyboard.id &&
                      redoSelection.mode === "scene-shot-plan"
                    }
                    onChange={(event) => {
                      setRedoSelection({
                        baseId: storyboard.id,
                        shotIds: [],
                        ...(event.target.checked
                          ? {
                              mode: "scene-shot-plan" as const,
                              shotPlan: {
                                format: "author-scene-shot-plan-v1" as const,
                                scenePlans: [],
                              },
                            }
                          : {}),
                      });
                      setConfirmed(undefined);
                    }}
                  />
                  <span>
                    {copyText(
                      "app/features/production/EpisodeDevelopmentPanel.91",
                    )}
                  </span>
                </label>
                {redoSelection?.baseId === storyboard.id &&
                redoSelection.mode === "scene-topology-plan" &&
                redoSelection.topologyPlan ? (
                  <StoryboardTopologyPlanEditor
                    key={`${storyboard.id}:${storyboard.version}`}
                    base={storyboard}
                    value={redoSelection.topologyPlan}
                    onChange={(topologyPlan) => {
                      setRedoSelection({
                        baseId: storyboard.id,
                        mode: "scene-topology-plan",
                        topologyPlan,
                        shotIds: topologySelectedOldShotIds(
                          storyboard,
                          topologyPlan,
                        ),
                      });
                      setConfirmed(undefined);
                    }}
                  />
                ) : redoSelection?.baseId === storyboard.id &&
                  redoSelection.mode === "scene-shot-plan" ? (
                  <StoryboardShotPlanEditor
                    base={storyboard}
                    value={
                      redoSelection.shotPlan ?? {
                        format: "author-scene-shot-plan-v1",
                        scenePlans: [],
                      }
                    }
                    onChange={(shotPlan) => {
                      const selectedScenes = new Set(
                        shotPlan.scenePlans.map((scene) => scene.sceneId),
                      );
                      setRedoSelection({
                        baseId: storyboard.id,
                        mode: "scene-shot-plan",
                        shotPlan,
                        shotIds:
                          storyboard.content.kind === "storyboard-package"
                            ? storyboard.content.value.scenes
                                .filter((scene) =>
                                  selectedScenes.has(scene.sceneId),
                                )
                                .flatMap((scene) =>
                                  scene.shots.map((shot) => shot.id),
                                )
                            : [],
                      });
                      setConfirmed(undefined);
                    }}
                  />
                ) : (
                  storyboard.content.value.scenes.map((scene, index) => (
                    <div
                      key={scene.sceneId}
                      className="dr-episode-development-panel-c3"
                    >
                      <p>
                        {copyText(
                          "app/features/production/EpisodeDevelopmentPanel.13",
                        )}
                        {index + 1} · {scene.sceneId}
                      </p>
                      {scene.shots.map((shot) => (
                        <label
                          key={shot.id}
                          className="dr-episode-development-panel-c33"
                        >
                          <input
                            type="checkbox"
                            checked={selectedRedo.includes(shot.id)}
                            onChange={(event) => {
                              setRedoSelection({
                                baseId: storyboard.id,
                                mode:
                                  redoSelection?.baseId === storyboard.id
                                    ? redoSelection.mode
                                    : undefined,
                                shotIds: event.target.checked
                                  ? [...selectedRedo, shot.id]
                                  : selectedRedo.filter((id) => id !== shot.id),
                              });
                              setConfirmed(undefined);
                            }}
                          />
                          <span>
                            {copyText(
                              "app/features/production/EpisodeDevelopmentPanel.92",
                            )}
                            {shot.id} · {shot.visualAction} ·{" "}
                            {shot.durationSeconds}
                            {copyText(
                              "app/features/production/EpisodeDevelopmentPanel.14",
                            )}
                          </span>
                        </label>
                      ))}
                    </div>
                  ))
                )}
                <p>
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.93",
                  )}
                  {selectedRedo.length}{" "}
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.94",
                  )}
                </p>
                <label className="dr-episode-development-panel-c33">
                  <input
                    type="checkbox"
                    aria-label={copyText(
                      "app/features/production/EpisodeDevelopmentPanel.95",
                    )}
                    checked={reviewEnabled}
                    onChange={(event) => {
                      invalidateSourceReview();
                      setReviewEnabled(event.target.checked);
                    }}
                  />
                  <span>
                    {copyText(
                      "app/features/production/EpisodeDevelopmentPanel.96",
                    )}
                  </span>
                </label>
                {reviewEnabled && (
                  <EpisodeImpactPanel
                    key={`${storyboard.projectId}:${storyboard.episodeId}:${storyboard.id}:${storyboard.version}:source-review`}
                    result={storyboard}
                    sourceReview={{
                      scopeKey: sourceReviewScopeKey,
                      selectedShotIds: selectedRedo,
                      onFreeze: freezeSourceReview,
                      onInvalidate: invalidateSourceReview,
                    }}
                  />
                )}
                {sourceReviewRecovery && (
                  <section
                    aria-label={copyText(
                      "app/features/production/EpisodeDevelopmentPanel.97",
                    )}
                    className="dr-episode-development-panel-c10"
                  >
                    <p className="dr-episode-development-panel-c4">
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.98",
                      )}{" "}
                      {sourceReviewRecovery.request.baseStoryboardId}
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.99",
                      )}{" "}
                      {
                        sourceReviewRecovery.request.redoSourceReview
                          ?.attribution.id
                      }{" "}
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.100",
                      )}{" "}
                      {
                        sourceReviewRecovery.request.redoSourceReview
                          ?.impactHash
                      }
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.101",
                      )}
                    </p>
                    <Button
                      variant="secondary"
                      onClick={restoreOriginalSourceReview}
                    >
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.102",
                      )}
                    </Button>
                    {originalReviewRestored && (
                      <p role="status">
                        {copyText(
                          "app/features/production/EpisodeDevelopmentPanel.103",
                        )}
                      </p>
                    )}
                  </section>
                )}
              </section>
            )}
          <div className="dr-episode-development-panel-c34">
            <Button
              variant={operation === "episode-outline" ? "secondary" : "ghost"}
              onClick={() => setOperation("episode-outline")}
            >
              {copyText("app/features/production/EpisodeDevelopmentPanel.104")}
            </Button>
            <Button
              variant={operation === "episode-script" ? "secondary" : "ghost"}
              onClick={() => setOperation("episode-script")}
            >
              {copyText("app/features/production/EpisodeDevelopmentPanel.105")}
            </Button>
            <Button
              variant={
                operation === "storyboard-package" ? "secondary" : "ghost"
              }
              onClick={() => setOperation("storyboard-package")}
            >
              {copyText("app/features/production/EpisodeDevelopmentPanel.106")}
            </Button>
            <Button
              disabled={
                !(direct
                  ? direct.authorIntent && currentEpisodeId
                  : catalog.data?.seasonPlan) || !catalog.data?.storyBibleCount
              }
              onClick={() => void confirmBasis()}
            >
              {copyText("app/features/production/EpisodeDevelopmentPanel.107")}
            </Button>
          </div>
          {confirmed && (
            <p className="dr-episode-development-panel-c6">
              {confirmed.request.direct
                ? copyText(
                    "app/features/production/EpisodeDevelopmentPanel.220",
                    {
                      p1: confirmed.request.direct.project.version,
                      p2: confirmed.request.direct.durationSeconds,
                      p3: confirmed.request.direct.sourceScript
                        ? copyText(
                            "app/features/production/EpisodeDevelopmentPanel.219",
                            {
                              p1: confirmed.request.direct.sourceScript.version,
                            },
                          )
                        : "",
                    },
                  )
                : copyText(
                    "app/features/production/EpisodeDevelopmentPanel.221",
                    { p1: confirmed.request.seasonPlan!.version },
                  )}{" "}
              {copyText("app/features/production/EpisodeDevelopmentPanel.108")}
              {confirmed.request.episodeId}
              {copyText("app/features/production/EpisodeDevelopmentPanel.109")}
              {confirmed.request.redoShots &&
                copyText(
                  "app/features/production/EpisodeDevelopmentPanel.222",
                  { p1: confirmed.request.redoShots.length },
                )}
              {confirmed.request.redoSourceReview &&
                copyText(
                  "app/features/production/EpisodeDevelopmentPanel.223",
                  {
                    p1: confirmed.request.redoSourceReview.attribution.id,
                    p2: confirmed.request.redoSourceReview.attribution.version,
                    p3: confirmed.request.redoSourceReview.shots.length,
                  },
                )}
              {confirmed.request.redoMode === "scene-topology-plan"
                ? copyText(
                    "app/features/production/EpisodeDevelopmentPanel.194",
                  )
                : confirmed.request.redoMode === "scene-shot-plan"
                  ? copyText(
                      "app/features/production/EpisodeDevelopmentPanel.195",
                    )
                  : confirmed.request.redoMode &&
                    copyText(
                      "app/features/production/EpisodeDevelopmentPanel.196",
                    )}
            </p>
          )}
          {(error ||
            catalog.error ||
            history.error ||
            linkedWorkflow.error) && (
            <p role="alert" className="dr-episode-development-panel-c35">
              {error ??
                message(catalog.error ?? history.error ?? linkedWorkflow.error)}
            </p>
          )}
        </div>
      )}
      {!requestedResultId && catalog.data?.storyBibleCount === 0 && (
        <div className="dr-episode-development-panel-c15">
          <p className="dr-episode-development-panel-c6">
            {copyText("app/features/production/EpisodeDevelopmentPanel.110")}
          </p>
          <CreationWorkbench
            projectId={projectId}
            operation="knowledge-plan"
            resultLabel="Story Bible"
            defaultInstruction="根据作品作者意图和已采用内容制定故事记忆，区分事实与未来规划。"
            onApplied={refresh}
          />
        </div>
      )}
      {!requestedResultId && ready && (
        <CreationWorkbench
          key={`${params.get("workflowId") ?? "new"}:${operation}:${currentEpisodeId}:${JSON.stringify(confirmed.request)}`}
          projectId={projectId}
          workflowId={exactWorkflow?.id}
          operation={operation}
          episodeDevelopmentRequest={confirmed.request}
          defaultInstruction={
            operation === "episode-outline"
              ? confirmed.request.direct
                ? "按真实作者简报或原剧本发展有因果推进的场景目标与节拍，保留正式作者意图与原稿；不补造小说、诊断或季纲。"
                : "按本集季纲发展有因果推进的场景目标与节拍，保留作者意图与集尾。"
              : operation === "episode-script"
                ? "按已采用本集大纲创作标准 Fountain 剧本，提供稳定剧本块及完整场景来源映射。"
                : "按正式剧本的稳定块逐场开发镜头、视觉资产需求、正负 Prompt、声音、字幕与制作风险；媒体保持可选。"
          }
          onApplied={refresh}
          renderCandidate={(workflow) => (
            <EpisodeCandidate workflow={workflow} />
          )}
          onAdopt={async (preview) => {
            if (
              !(await confirmDialog({
                title:
                  operation === "episode-outline"
                    ? copyText(
                        "app/features/production/EpisodeDevelopmentPanel.197",
                      )
                    : operation === "episode-script"
                      ? copyText(
                          "app/features/production/EpisodeDevelopmentPanel.198",
                        )
                      : confirmed.request.redoShots
                        ? copyText(
                            "app/features/production/EpisodeDevelopmentPanel.199",
                          )
                        : copyText(
                            "app/features/production/EpisodeDevelopmentPanel.200",
                          ),
                description:
                  operation === "storyboard-package"
                    ? confirmed.request.redoShots
                      ? `${confirmed.request.redoMode === "scene-topology-plan" ? copyText("app/features/production/EpisodeDevelopmentPanel.201") : confirmed.request.redoMode === "scene-shot-plan" ? copyText("app/features/production/EpisodeDevelopmentPanel.202") : confirmed.request.redoMode ? copyText("app/features/production/EpisodeDevelopmentPanel.203") : ""}${copyText("app/features/production/EpisodeDevelopmentPanel.224")}`
                      : copyText(
                          "app/features/production/EpisodeDevelopmentPanel.204",
                        )
                    : copyText(
                        "app/features/production/EpisodeDevelopmentPanel.205",
                      ),
                confirmLabel: copyText(
                  "app/features/production/EpisodeDevelopmentPanel.206",
                ),
              }))
            )
              return false;
            await client.changePreviews.commit(
              preview.id,
              `episode-adopt:${preview.id}`,
            );
            return true;
          }}
        />
      )}
      <div className="dr-episode-development-panel-c15">
        <h3 className="dr-episode-development-panel-c8">
          {copyText("app/features/production/EpisodeDevelopmentPanel.111")}
        </h3>
        {!requestedResultId && (
          <p className="dr-episode-development-panel-c23">
            {copyText("app/features/production/EpisodeDevelopmentPanel.112")}
            {outline
              ? `v${outline.version} · ${outline.sourceState === "current" ? copyText("app/features/production/EpisodeDevelopmentPanel.173") : copyText("app/features/production/EpisodeDevelopmentPanel.207")}`
              : copyText(
                  "app/features/production/EpisodeDevelopmentPanel.208",
                )}{" "}
            {copyText("app/features/production/EpisodeDevelopmentPanel.113")}
            {script
              ? `v${script.version} · ${script.sourceState === "current" ? copyText("app/features/production/EpisodeDevelopmentPanel.173") : copyText("app/features/production/EpisodeDevelopmentPanel.209")}`
              : copyText("app/features/production/EpisodeDevelopmentPanel.208")}
          </p>
        )}
        {(requestedResultId
          ? exactResult
            ? [exactResult]
            : []
          : (history.data?.filter(
              (item) => item.episodeId === currentEpisodeId,
            ) ?? [])
        ).map((item) => (
          <article
            key={item.id}
            className="dr-episode-development-panel-c22"
            aria-label={copyText(
              "app/features/production/EpisodeDevelopmentPanel.125",
              { p1: operationLabel[item.operation], p2: item.version },
            )}
          >
            <h4 className="dr-episode-development-panel-c8">
              {operationLabel[item.operation]}
              {copyText("app/features/production/EpisodeDevelopmentPanel.3")}
              {item.version} ·{" "}
              {item.isCurrent
                ? copyText(
                    "app/features/production/EpisodeDevelopmentPanel.210",
                  )
                : copyText(
                    "app/features/production/EpisodeDevelopmentPanel.211",
                  )}
            </h4>
            {(item.origin === "human-script-revision" ||
              item.origin === "human-topology-revision" ||
              item.origin === "human-source-revision") && (
              <p className="dr-episode-development-panel-c6">
                {copyText(
                  "app/features/production/EpisodeDevelopmentPanel.114",
                )}
              </p>
            )}
            {item.basis.sourceBasis && item.basis.contextChapters && (
              <>
                <p className="dr-episode-development-panel-c23">
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.115",
                  )}
                  {item.basis.chapters.length}
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.116",
                  )}{" "}
                  {item.basis.contextChapters.length}
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.117",
                  )}
                </p>
                <NarrativeSourceCoverage
                  basis={item.basis.sourceBasis}
                  chapters={item.basis.contextChapters}
                  label={copyText(
                    "app/features/production/EpisodeDevelopmentPanel.212",
                  )}
                />
              </>
            )}
            {item.staleReasons.map((reason) => (
              <p className="dr-episode-development-panel-c35" key={reason}>
                {reason}
              </p>
            ))}
            {item.content.kind === "episode-outline" ? (
              <>
                <p className="dr-episode-development-panel-c23">
                  {item.content.value.logline}
                </p>
                {item.content.value.scenes.map((scene) => (
                  <details key={scene.id}>
                    <summary>
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.13",
                      )}
                      {scene.orderIndex + 1} · {scene.location} ·{" "}
                      {scene.durationSeconds}
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.14",
                      )}
                    </summary>
                    <p className="dr-episode-development-panel-c23">
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.9",
                      )}
                      {scene.goal}
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.15",
                      )}
                      {scene.conflict}
                      {copyText(
                        "app/features/production/EpisodeDevelopmentPanel.16",
                      )}
                      {scene.outcome}
                    </p>
                    {scene.beats.map((beat) => (
                      <p
                        className="dr-episode-development-panel-c23"
                        key={beat.id}
                      >
                        {beat.action}
                        {copyText(
                          "app/features/production/EpisodeDevelopmentPanel.18",
                        )}
                        {beat.causalLink}
                      </p>
                    ))}
                    <SceneQuotes scene={scene} verified={item.sourceEvidence} />
                  </details>
                ))}
              </>
            ) : item.content.kind === "storyboard-package" ? (
              <StoryboardContentView content={item.content.value} />
            ) : (
              <p className="dr-episode-development-panel-c23">
                {item.content.value.blocks.length}
                {copyText(
                  "app/features/production/EpisodeDevelopmentPanel.19",
                )}{" "}
                {item.content.value.sceneLinks.length}
                {copyText(
                  "app/features/production/EpisodeDevelopmentPanel.118",
                )}
              </p>
            )}
            {item.scriptId && (
              <Link
                className="dr-episode-development-panel-c26"
                to={`/adapt?projectId=${projectId}&stage=scripts&scriptId=${item.scriptId}`}
              >
                {copyText(
                  "app/features/production/EpisodeDevelopmentPanel.119",
                )}
              </Link>
            )}
            {!requestedResultId &&
              item.isCurrent &&
              item.operation === "episode-script" && (
                <EpisodeScriptRevisionPanel result={item} />
              )}
            {item.operation === "episode-script" &&
              item.scriptId &&
              ((!requestedResultId && item.isCurrent) ||
                Boolean(params.get("sourceRevisionId"))) && (
                <EpisodeSourceRevisionPanel
                  key={`${item.id}:${item.version}:${params.get("sourceRevisionId") ?? ""}`}
                  result={item}
                />
              )}
            {item.operation === "episode-script" &&
              item.scriptId &&
              ((!requestedResultId && item.isCurrent) ||
                Boolean(params.get("topologyRevisionId"))) && (
                <EpisodeTopologyRevisionPanel
                  key={`${item.id}:${params.get("topologyRevisionId") ?? ""}`}
                  result={item}
                />
              )}
            {item.content.kind === "storyboard-package" && item.scriptId && (
              <Link
                className="dr-episode-development-panel-c26"
                to={`/adapt?projectId=${projectId}&stage=shots&scriptId=${item.scriptId}`}
              >
                {copyText(
                  "app/features/production/EpisodeDevelopmentPanel.120",
                )}
              </Link>
            )}
            {item.content.kind === "storyboard-package" && (
              <EpisodeImpactPanel
                key={`${item.projectId}:${item.episodeId}:${item.id}:${item.version}`}
                result={item}
              />
            )}
            {item.storyboardRedo?.sourceReview && (
              <StoryboardSourceReviewReceiptView
                value={item.storyboardRedo.sourceReview}
              />
            )}
            {item.content.kind === "storyboard-package" && (
              <StoryboardAttributionPanel
                key={`${item.projectId}:${item.id}:${item.version}:${params.getAll("shotAttributionId").join(":")}`}
                result={item}
              />
            )}
            {!requestedResultId &&
              item.content.kind === "storyboard-package" && (
                <Button
                  disabled={!item.isCurrent || item.sourceState !== "current"}
                  onClick={() =>
                    setPilotDialog({
                      storyboard: { id: item.id, version: item.version },
                    })
                  }
                >
                  {copyText(
                    "app/features/production/EpisodeDevelopmentPanel.121",
                  )}
                </Button>
              )}
          </article>
        ))}
      </div>
      {!requestedResultId && (
        <section
          className="dr-episode-development-panel-c31"
          aria-label={copyText(
            "app/features/production/EpisodeDevelopmentPanel.122",
          )}
        >
          <h3 className="dr-episode-development-panel-c8">
            {copyText("app/features/production/EpisodeDevelopmentPanel.122")}
          </h3>
          <p className="dr-episode-development-panel-c36">
            {copyText("app/features/production/EpisodeDevelopmentPanel.123")}
          </p>
          {pilotHistory.error && (
            <p role="alert" className="dr-episode-development-panel-c35">
              {message(pilotHistory.error)}
            </p>
          )}
          {pilotHistory.data?.map((item) => (
            <div className="dr-episode-development-panel-c37" key={item.id}>
              <span>
                {item.manifest.episodeTitle} ·{" "}
                {pilotPackageStatusLabel[item.status]} ·{" "}
                {item.sourceState === "current"
                  ? copyText(
                      "app/features/production/EpisodeDevelopmentPanel.173",
                    )
                  : copyText(
                      "app/features/production/EpisodeDevelopmentPanel.207",
                    )}
              </span>
              <Button
                variant="secondary"
                onClick={() => setPilotDialog({ previewId: item.id })}
              >
                {copyText(
                  "app/features/production/EpisodeDevelopmentPanel.124",
                )}
              </Button>
            </div>
          ))}
        </section>
      )}
      {!requestedResultId && pilotDialog && (
        <PilotPackageDialog
          key={pilotDialog.previewId ?? pilotDialog.storyboard?.id}
          projectId={projectId}
          episodeId={requestedEpisodeId ?? undefined}
          {...pilotDialog}
          onClose={() => setPilotDialog(undefined)}
          onUpdated={() => {
            void queries.invalidateQueries({
              queryKey: ["pilot-packages", projectId],
            });
          }}
        />
      )}
    </section>
  );
}
