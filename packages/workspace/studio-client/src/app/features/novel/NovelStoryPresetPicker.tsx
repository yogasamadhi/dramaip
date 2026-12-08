import { BareButton } from "@dramaip/infra-ui-primitives";
import {
  NOVEL_STORY_PRESETS,
  novelStoryPreset,
  type NovelStoryPresetId,
} from "./story-presets";
import "./NovelStoryPresetPicker.css";
import { copyText } from "../../copy";
import { clsx } from "clsx";

export function NovelStoryPresetPicker(props: {
  selectedId?: NovelStoryPresetId;
  onSelect(id: NovelStoryPresetId): void;
  onClear(): void;
  mode?: "series_longform" | "single_season";
  compact?: boolean;
}) {
  const selected = novelStoryPreset(props.selectedId);
  const singleSeason = props.mode === "single_season";
  return (
    <section
      className="dr-novel-story-preset-picker-c1"
      aria-label={copyText("app/features/novel/NovelStoryPresetPicker.1")}
    >
      <div className="dr-novel-story-preset-picker-c2">
        <div>
          <h2 className="dr-novel-story-preset-picker-c3">
            {copyText("app/features/novel/NovelStoryPresetPicker.2")}
          </h2>
          <p className="dr-novel-story-preset-picker-c4">
            {singleSeason
              ? "选择后会加入预设人物、季纲和首集节点，所有内容均可编辑。"
              : "选择后会初始化项目设定、4 个角色槽位、全书大纲、3 个故事弧和首章节点，所有内容均可编辑。"}
          </p>
        </div>
        {selected && (
          <BareButton className="dr-novel-story-preset-picker-c5" onClick={props.onClear}>
            {copyText("app/features/novel/NovelStoryPresetPicker.3")}
          </BareButton>
        )}
      </div>
      <div className={props.compact ? "dr-novel-story-preset-picker-c6" : "dr-novel-story-preset-picker-c7"}>
        {NOVEL_STORY_PRESETS.map((preset) => {
          const active = preset.id === props.selectedId;
          return (
            <BareButton
              key={preset.id}
              type="button"
              aria-pressed={active}
              className={clsx(
                props.compact ? "dr-novel-story-preset-picker-k1" : "dr-novel-story-preset-picker-k2",
                "dr-novel-story-preset-picker-c8",
                active ? "dr-novel-story-preset-picker-k3" : "dr-novel-story-preset-picker-k4",
              )}
              onClick={() => props.onSelect(preset.id)}
            >
              <span className="dr-novel-story-preset-picker-c9">
                <span className="dr-novel-story-preset-picker-c10">{preset.label}</span>
                <span
                  className={clsx("dr-novel-story-preset-picker-c11", active ? "dr-novel-story-preset-picker-k5" : "dr-novel-story-preset-picker-k6")}
                >
                  {active ? "已选择" : "完整预设"}
                </span>
              </span>
              <span className="dr-novel-story-preset-picker-c12">{preset.tagline}</span>
            </BareButton>
          );
        })}
      </div>
      {selected && (
        <div className="dr-novel-story-preset-picker-c13">
          <p className="dr-novel-story-preset-picker-c14">
            {copyText("app/features/novel/NovelStoryPresetPicker.4")}
            {selected.label}
            {copyText("app/features/novel/NovelStoryPresetPicker.5")}
          </p>
          <p className="dr-novel-story-preset-picker-c15">{selected.summary}</p>
          <div className="dr-novel-story-preset-picker-c16">
            <span className="dr-novel-story-preset-picker-c17">
              {selected.characters.length}
              {copyText("app/features/novel/NovelStoryPresetPicker.6")}
            </span>
            {singleSeason ? (
              <>
                <span className="dr-novel-story-preset-picker-c17">
                  {copyText("app/features/novel/NovelStoryPresetPicker.7")}
                </span>
                <span className="dr-novel-story-preset-picker-c17">
                  {copyText("app/features/novel/NovelStoryPresetPicker.8")}
                </span>
              </>
            ) : (
              <>
                <span className="dr-novel-story-preset-picker-c17">
                  {copyText("app/features/novel/NovelStoryPresetPicker.9")}
                </span>
                <span className="dr-novel-story-preset-picker-c17">
                  {selected.storyArcs.length}
                  {copyText("app/features/novel/NovelStoryPresetPicker.10")}
                </span>
                <span className="dr-novel-story-preset-picker-c17">
                  {copyText("app/features/novel/NovelStoryPresetPicker.11")}
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
