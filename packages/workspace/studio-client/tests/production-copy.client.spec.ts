// @vitest-environment jsdom
import { Context } from "@deepseek-ai/cordis";
import { LocaleRuntime } from "@dramaip/infra-locale/client";
import { describe, expect, it } from "vitest";
import { bindStudioCopy, copyText, type StudioCopyKey } from "../src/app/copy";
import { en, zh } from "../src/app/locale";
import {
  PROJECT_SOURCE_OPTIONS,
  quickStartProjectTitle,
} from "../src/app/project-intake";

const translated =
  /^(?:app\/(?:app-shell|project-intake|features\/workspace\/impl|features\/production\/(?:AdaptationPipeline|EpisodeDevelopmentPanel|EpisodeScriptRevisionPanel|NativeScreenplayPreview|PilotPackageDialog|ScreenplayImportPanel|ScriptExportMenu|StoryboardContentView)))\.\d+$/;
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe("project intake and production copy", () => {
  it("keeps every placeholder in translated messages", () => {
    const keys = (Object.keys(zh) as StudioCopyKey[]).filter((k) =>
      translated.test(k),
    );
    expect(keys.length).toBeGreaterThanOrEqual(660);
    for (const key of keys) {
      expect(en[key].trim(), key).not.toBe("");
      expect(en[key], key).not.toMatch(/\p{Script=Han}/u);
      expect(placeholders(en[key]), key).toEqual(placeholders(zh[key]));
    }
  });
  it("reads the current locale even for options created before binding", () => {
    const source = PROJECT_SOURCE_OPTIONS[0];
    expect(source.title).toBe("导入小说或大纲");
    const ctx = new Context();
    const locale = new LocaleRuntime(ctx, undefined, {
      languages: ["en-US"],
      preference: null,
    });
    const unregister = locale.register("studio", { en, zh });
    const unbind = bindStudioCopy(locale.bind("studio"));
    try {
      expect(source.title).toBe("Import novel or outline");
      expect(quickStartProjectTitle("novel", "", ["Untitled novel"])).toBe(
        "Untitled novel 2",
      );
      expect(quickStartProjectTitle("script", "原作者标题", [])).toBe(
        "原作者标题",
      );
      expect(copyText("app/features/production/PilotPackageDialog.89")).toBe(
        "Confirm and save pilot ZIP",
      );
      expect(
        copyText("app/features/production/PilotPackageDialog.91", {
          p1: "script.json",
          p2: 2048,
        }),
      ).toBe("script.json · 2048 bytes");
      locale.setLocale("zh");
      expect(source.title).toBe("导入小说或大纲");
      locale.setLocale("en");
      expect(source.title).toBe("Import novel or outline");
    } finally {
      unbind();
      unregister();
    }
    expect(source.title).toBe("导入小说或大纲");
  });
});
