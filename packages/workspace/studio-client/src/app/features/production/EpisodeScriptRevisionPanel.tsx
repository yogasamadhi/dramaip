import { useEffect, useState } from "react";
import { useSearchParams } from "../../router";
import { useQuery, useQueryClient } from "../../query";
import { Button } from "@dramaip/infra-ui-primitives";
import { confirmDialog } from "../../controls";
import type {
  EpisodeDevelopmentResult,
  EpisodeScriptRevision,
  ScreenplayDocument,
} from "@dramaip/contracts/production";
import { message, useStudio } from "../../studio-shared";
import "./EpisodeScriptRevisionPanel.css";
import { copyText } from "../../copy";

/** Actual-document edits and formal adoption are intentionally separate writes. */
export function EpisodeScriptRevisionPanel({
  result,
}: {
  result: EpisodeDevelopmentResult;
}) {
  const client = useStudio();
  const [params] = useSearchParams();
  const requestedId = params.get("scriptRevisionId");
  const cache = useQueryClient();
  const [opened, setOpened] = useState(Boolean(requestedId));
  const [draft, setDraft] = useState<ScreenplayDocument>();
  const [selected, setSelected] = useState<EpisodeScriptRevision>();
  const [reviewed, setReviewed] = useState([false, false, false]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [previewKey, setPreviewKey] = useState<string>();
  const [actionKey, setActionKey] = useState<{
    kind: "adopt" | "discard";
    id: string;
    version: number;
    key: string;
  }>();
  const document = useQuery({
    queryKey: ["author-script-document", result.scriptId],
    queryFn: () => client.screenplays.get(result.scriptId!),
    enabled: opened && Boolean(result.scriptId),
  });
  const requested = useQuery({
    queryKey: ["author-script-revision", requestedId],
    queryFn: () => client.episodeDevelopments.getScriptRevision(requestedId!),
    enabled: Boolean(requestedId),
  });
  useEffect(() => {
    const value = requested.data;
    if (
      value?.projectId === result.projectId &&
      value.episodeId === result.episodeId
    ) {
      setSelected(value);
      setOpened(true);
      setReviewed([false, false, false]);
    }
  }, [requested.data, result.projectId, result.episodeId]);
  const history = useQuery({
    queryKey: ["author-script-revisions", result.projectId],
    enabled: opened,
    queryFn: async () => {
      const values: EpisodeScriptRevision[] = [];
      const seen = new Set<string>();
      let cursor: string | undefined;
      do {
        const page = await client.episodeDevelopments.listScriptRevisions(
          result.projectId,
          cursor,
          100,
        );
        values.push(...page.items);
        cursor = page.nextCursor;
        if (cursor && seen.has(cursor))
          throw new Error(
            copyText("app/features/production/EpisodeScriptRevisionPanel.32"),
          );
        if (cursor) seen.add(cursor);
      } while (cursor);
      return values.filter((value) => value.episodeId === result.episodeId);
    },
  });
  const ast = draft ?? document.data;
  const content =
    result.content.kind === "episode-script" ? result.content.value : undefined;
  // Reuse only exact heading IDs and full contiguous actual groups. Added or
  // deleted headings require another outline/mapping workflow, never a guess.
  const links =
    ast && content
      ? ast.blocks.reduce<Array<{ sceneId: string; blockIds: string[] }>>(
          (groups, block) => {
            if (block.type === "scene_heading") {
              const known = content.sceneLinks.find(
                (link) => link.blockIds[0] === block.id,
              );
              groups.push({
                sceneId: known?.sceneId ?? "",
                blockIds: [block.id],
              });
            } else groups.at(-1)?.blockIds.push(block.id);
            return groups;
          },
          [],
        )
      : [];
  const mappingKnown = Boolean(
    ast &&
    content &&
    links.length === content.sceneLinks.length &&
    links.every(
      (link, index) =>
        link.sceneId && link.sceneId === content.sceneLinks[index]?.sceneId,
    ) &&
    links.flatMap((link) => link.blockIds).length === ast.blocks.length,
  );
  const select = (value: EpisodeScriptRevision) => {
    setSelected(value);
    setReviewed([false, false, false]);
    setActionKey(undefined);
    setError(undefined);
  };
  const perform = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  };
  const refresh = async () => {
    await cache.invalidateQueries();
  };
  const save = () =>
    perform(async () => {
      if (!ast || !draft || !result.scriptId) return;
      if (
        !(await confirmDialog({
          title: copyText(
            "app/features/production/EpisodeScriptRevisionPanel.33",
          ),
          description: copyText(
            "app/features/production/EpisodeScriptRevisionPanel.34",
          ),
        }))
      )
        return;
      const saved = await client.episodeDevelopments.saveScriptDocument(
        result.scriptId,
        { version: ast.version, title: ast.title, blocks: ast.blocks },
      );
      setDraft(undefined);
      setPreviewKey(undefined);
      setSelected(undefined);
      cache.setQueryData(["author-script-document", result.scriptId], saved);
      await refresh();
    });
  const preview = () =>
    perform(async () => {
      if (!ast || draft || !mappingKnown) return;
      const key = previewKey ?? crypto.randomUUID();
      setPreviewKey(key);
      select(
        await client.episodeDevelopments.previewScriptRevision(
          result.id,
          {
            sourceVersion: result.version,
            documentVersion: ast.version,
            sceneLinks: links,
          },
          key,
        ),
      );
      await history.refetch();
    });
  const action = (kind: "adopt" | "discard") =>
    perform(async () => {
      if (!selected) return;
      if (
        !(await confirmDialog({
          title:
            kind === "adopt"
              ? copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.35",
                )
              : copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.36",
                ),
          description:
            kind === "adopt"
              ? copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.37",
                )
              : copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.38",
                ),
        }))
      )
        return;
      const matches =
        actionKey?.id === selected.id &&
        actionKey.version === selected.stateVersion &&
        actionKey.kind === kind;
      const key = matches ? actionKey!.key : crypto.randomUUID();
      setActionKey({
        kind,
        id: selected.id,
        version: selected.stateVersion,
        key,
      });
      const value =
        kind === "adopt"
          ? await client.episodeDevelopments.adoptScriptRevision(
              selected.id,
              selected.stateVersion,
              {
                actualDocumentReviewed: true,
                sceneMappingReviewed: true,
                authorIntentAndSourcesRetained: true,
              },
              key,
            )
          : await client.episodeDevelopments.discardScriptRevision(
              selected.id,
              selected.stateVersion,
              key,
            );
      setSelected(value);
      await refresh();
    });
  return (
    <section
      aria-label={copyText(
        "app/features/production/EpisodeScriptRevisionPanel.1",
      )}
      className="dr-episode-script-revision-panel-c1"
    >
      <Button variant="secondary" onClick={() => setOpened(!opened)}>
        {opened
          ? copyText("app/features/production/EpisodeScriptRevisionPanel.39")
          : copyText("app/features/production/EpisodeScriptRevisionPanel.40")}
      </Button>
      <p className="dr-episode-script-revision-panel-c2">
        {copyText("app/features/production/EpisodeScriptRevisionPanel.2")}
      </p>
      {opened && (
        <>
          {(error || document.error || history.error || requested.error) && (
            <p role="alert" className="dr-episode-script-revision-panel-c3">
              {error ??
                message(document.error ?? history.error ?? requested.error)}
            </p>
          )}
          {ast && (
            <details
              open
              aria-label={copyText(
                "app/features/production/EpisodeScriptRevisionPanel.3",
              )}
            >
              <summary>
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.4",
                )}
                {ast.version}
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.5",
                )}
                {result.scriptDocumentVersion ??
                  copyText(
                    "app/features/production/EpisodeScriptRevisionPanel.41",
                  )}{" "}
                · {ast.blocks.length}{" "}
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.6",
                )}
              </summary>
              <label className="dr-episode-script-revision-panel-c4">
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.7",
                )}
                <input
                  aria-label={copyText(
                    "app/features/production/EpisodeScriptRevisionPanel.8",
                  )}
                  className="dr-episode-script-revision-panel-c5"
                  value={ast.title}
                  disabled={busy}
                  onChange={(event) => {
                    setDraft({ ...ast, title: event.target.value });
                    setPreviewKey(undefined);
                  }}
                />
              </label>
              <div className="dr-episode-script-revision-panel-c6">
                {ast.blocks.map((block, index) => (
                  <div
                    key={block.id}
                    className="dr-episode-script-revision-panel-c7"
                  >
                    {index + 1} · {block.type}{" "}
                    <span className="dr-episode-script-revision-panel-c8">
                      {block.id}
                    </span>
                    {"text" in block ? (
                      <textarea
                        aria-label={copyText(
                          "app/features/production/EpisodeScriptRevisionPanel.31",
                          { p1: index + 1 },
                        )}
                        className="dr-episode-script-revision-panel-c9"
                        value={block.text}
                        disabled={busy}
                        onChange={(event) => {
                          setDraft({
                            ...ast,
                            blocks: ast.blocks.map((item) =>
                              item.id === block.id
                                ? { ...block, text: event.target.value }
                                : item,
                            ),
                          });
                          setPreviewKey(undefined);
                        }}
                      />
                    ) : (
                      <p>
                        {copyText(
                          "app/features/production/EpisodeScriptRevisionPanel.9",
                        )}
                      </p>
                    )}
                    <div className="dr-episode-script-revision-panel-c10">
                      <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={() => {
                          setDraft({
                            ...ast,
                            blocks: [
                              ...ast.blocks.slice(0, index + 1),
                              {
                                id: crypto.randomUUID(),
                                type: "action",
                                text: copyText(
                                  "app/features/production/EpisodeScriptRevisionPanel.42",
                                ),
                              },
                              ...ast.blocks.slice(index + 1),
                            ],
                          });
                          setPreviewKey(undefined);
                        }}
                      >
                        {copyText(
                          "app/features/production/EpisodeScriptRevisionPanel.10",
                        )}
                        {index + 1}
                        {copyText(
                          "app/features/production/EpisodeScriptRevisionPanel.11",
                        )}
                      </Button>
                      {block.type !== "scene_heading" && (
                        <>
                          <Button
                            variant="secondary"
                            disabled={
                              busy ||
                              index === 0 ||
                              ast.blocks[index - 1]?.type === "scene_heading"
                            }
                            onClick={() => {
                              const blocks = [...ast.blocks];
                              [blocks[index - 1], blocks[index]] = [
                                blocks[index]!,
                                blocks[index - 1]!,
                              ];
                              setDraft({ ...ast, blocks });
                              setPreviewKey(undefined);
                            }}
                          >
                            {copyText(
                              "app/features/production/EpisodeScriptRevisionPanel.12",
                            )}
                            {index + 1}
                          </Button>
                          <Button
                            variant="secondary"
                            disabled={
                              busy ||
                              index === ast.blocks.length - 1 ||
                              ast.blocks[index + 1]?.type === "scene_heading"
                            }
                            onClick={() => {
                              const blocks = [...ast.blocks];
                              [blocks[index], blocks[index + 1]] = [
                                blocks[index + 1]!,
                                blocks[index]!,
                              ];
                              setDraft({ ...ast, blocks });
                              setPreviewKey(undefined);
                            }}
                          >
                            {copyText(
                              "app/features/production/EpisodeScriptRevisionPanel.13",
                            )}
                            {index + 1}
                          </Button>
                          <Button
                            variant="secondary"
                            disabled={busy}
                            onClick={() => {
                              setDraft({
                                ...ast,
                                blocks: ast.blocks.filter(
                                  (item) => item.id !== block.id,
                                ),
                              });
                              setPreviewKey(undefined);
                            }}
                          >
                            {copyText(
                              "app/features/production/EpisodeScriptRevisionPanel.14",
                            )}
                            {index + 1}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <p className="dr-episode-script-revision-panel-c2">
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.15",
                )}
              </p>
              <Button disabled={busy || !draft} onClick={() => void save()}>
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.16",
                )}
              </Button>
              {draft && (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => setDraft(undefined)}
                >
                  {copyText(
                    "app/features/production/EpisodeScriptRevisionPanel.17",
                  )}
                </Button>
              )}
              <h4 className="dr-episode-script-revision-panel-c11">
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.18",
                )}
              </h4>
              {links.map((link, index) => (
                <p key={index} className="dr-episode-script-revision-panel-c12">
                  {link.sceneId ||
                    copyText(
                      "app/features/production/EpisodeScriptRevisionPanel.43",
                    )}{" "}
                  · {link.blockIds.join("、")}
                </p>
              ))}
              {!mappingKnown && (
                <p role="alert" className="dr-episode-script-revision-panel-c3">
                  {copyText(
                    "app/features/production/EpisodeScriptRevisionPanel.19",
                  )}
                </p>
              )}
              <Button
                disabled={
                  busy ||
                  Boolean(draft) ||
                  !mappingKnown ||
                  ast.version === result.scriptDocumentVersion
                }
                onClick={() => void preview()}
              >
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.20",
                )}
              </Button>
            </details>
          )}
          {history.data?.length ? (
            <details open>
              <summary>
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.21",
                )}
              </summary>
              {history.data.map((value) => (
                <Button
                  key={value.id}
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    void perform(async () =>
                      select(
                        await client.episodeDevelopments.getScriptRevision(
                          value.id,
                        ),
                      ),
                    )
                  }
                >
                  {copyText(
                    "app/features/production/EpisodeScriptRevisionPanel.22",
                  )}
                  {value.document.version} ·{" "}
                  {value.status === "pending"
                    ? copyText(
                        "app/features/production/EpisodeScriptRevisionPanel.44",
                      )
                    : value.status === "adopted"
                      ? copyText(
                          "app/features/production/EpisodeScriptRevisionPanel.45",
                        )
                      : copyText(
                          "app/features/production/EpisodeScriptRevisionPanel.46",
                        )}{" "}
                  · {value.id.slice(0, 8)}
                </Button>
              ))}
            </details>
          ) : null}
          {selected && (
            <article
              aria-label={copyText(
                "app/features/production/EpisodeScriptRevisionPanel.23",
              )}
              className="dr-episode-script-revision-panel-c6"
            >
              <h4 className="dr-episode-script-revision-panel-c11">
                {selected.title}
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.24",
                )}
                {selected.document.version} · {selected.status}
              </h4>
              <p className="dr-episode-script-revision-panel-c12">
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.25",
                )}
                {selected.sourceResult.id}
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.26",
                )}
                {selected.sourceResult.version}
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.27",
                )}{" "}
                {selected.contentHash}
              </p>
              <p>
                {copyText(
                  "app/features/production/EpisodeScriptRevisionPanel.28",
                )}
              </p>
              <pre className="dr-episode-script-revision-panel-c13">
                {JSON.stringify(
                  {
                    authorIntent: selected.basis.authorIntent,
                    request: selected.basis.request,
                    references: selected.basis.references,
                  },
                  null,
                  2,
                )}
              </pre>
              {selected.staleReasons.map((reason) => (
                <p
                  key={reason}
                  role="alert"
                  className="dr-episode-script-revision-panel-c3"
                >
                  {reason}
                </p>
              ))}
              {selected.content.blocks.map((block) => (
                <p
                  key={block.id}
                  className="dr-episode-script-revision-panel-c14"
                >
                  {block.type} ·{" "}
                  {"text" in block
                    ? block.text
                    : copyText(
                        "app/features/production/EpisodeScriptRevisionPanel.47",
                      )}
                </p>
              ))}
              {selected.content.sceneLinks.map((link) => (
                <p
                  key={link.sceneId}
                  className="dr-episode-script-revision-panel-c12"
                >
                  {link.sceneId} → {link.blockIds.join("、")}
                </p>
              ))}
              {selected.status === "pending" && (
                <>
                  {[
                    copyText(
                      "app/features/production/EpisodeScriptRevisionPanel.48",
                    ),
                    copyText(
                      "app/features/production/EpisodeScriptRevisionPanel.49",
                    ),
                    copyText(
                      "app/features/production/EpisodeScriptRevisionPanel.50",
                    ),
                  ].map((label, index) => (
                    <label
                      key={label}
                      className="dr-episode-script-revision-panel-c4"
                    >
                      <input
                        type="checkbox"
                        checked={reviewed[index]}
                        disabled={busy}
                        onChange={(event) =>
                          setReviewed((values) =>
                            values.map((value, i) =>
                              i === index ? event.target.checked : value,
                            ),
                          )
                        }
                      />{" "}
                      {label}
                    </label>
                  ))}
                  <Button
                    disabled={
                      busy ||
                      !reviewed.every(Boolean) ||
                      selected.sourceState !== "current"
                    }
                    onClick={() => void action("adopt")}
                  >
                    {copyText(
                      "app/features/production/EpisodeScriptRevisionPanel.29",
                    )}
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void action("discard")}
                  >
                    {copyText(
                      "app/features/production/EpisodeScriptRevisionPanel.30",
                    )}
                  </Button>
                </>
              )}
            </article>
          )}
        </>
      )}
    </section>
  );
}
