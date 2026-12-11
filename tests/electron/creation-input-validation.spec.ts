import { expect, test } from "@playwright/test";

import { mkdtemp, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { electron } from "./desktop-host";
import { openCreationWizardIfQuick } from "./project-tools";

test("原生创建的非法名称只阻止提交，不使确认界面崩溃或清除原草稿（后台）", async () => {
  const userData = await mkdtemp(
    join(tmpdir(), "dramaip-create-invalid-input-"),
  );
  const executablePath = process.env.DRAMAIP_E2E_EXECUTABLE;
  const application = await electron.launch({
    ...(executablePath ? { executablePath } : {}),
    args: executablePath ? [] : [resolve("apps/desktop/out/main/index.js")],
    env: { ...process.env, DRAMAIP_E2E_USER_DATA: userData },
  });
  try {
    const page = await application.firstWindow();
    await page.waitForLoadState("domcontentloaded");
    await openCreationWizardIfQuick(page);
    await page
      .getByRole("button", { name: "导入已有剧本", exact: true })
      .click();
    await page
      .getByRole("button", { name: "开发剧本 · 单季短剧", exact: true })
      .click();
    const panel = page.getByLabel("创建前原生剧本导入", { exact: true });
    await expect(panel).toBeVisible();
    await page
      .getByRole("textbox", { name: "项目名称" })
      .fill("长".repeat(161));
    await expect(panel).toBeVisible();
    const draft = await page.evaluate(() =>
      JSON.parse(window.localStorage.getItem("dramaip-creation-draft:v1")!),
    );
    expect(draft.brief.title).toHaveLength(161);
    expect(draft.goalConfirmation).toEqual({
      confirmed: true,
      goal: "screenplay-first",
      material: "script",
    });
    expect(draft.attemptId).toBeUndefined();
    await page
      .getByRole("textbox", { name: "项目名称" })
      .fill("修正后的原生项目名称");
    await expect(panel).toBeVisible();
    const windows = await application.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows().map((window) => ({
        visible: window.isVisible(),
        focused: window.isFocused(),
      })),
    );
    expect(windows.every((window) => !window.visible && !window.focused)).toBe(
      true,
    );
  } finally {
    await application.close();
    await rm(userData, { recursive: true, force: true });
  }
});

test("英文工作室从快速创建到导入预览保留来源授权门槛", async () => {
  const userData = await mkdtemp(join(tmpdir(), "dramaip-create-en-"));
  const executablePath = process.env.DRAMAIP_E2E_EXECUTABLE;
  const application = await electron.launch({
    ...(executablePath ? { executablePath } : {}),
    args: executablePath ? [] : [resolve("apps/desktop/out/main/index.js")],
    env: { ...process.env, DRAMAIP_E2E_USER_DATA: userData },
  });
  try {
    const page = await application.firstWindow();
    await page.waitForLoadState("domcontentloaded");
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "languages", { get: () => ["en-US"] });
      Object.defineProperty(navigator, "language", { get: () => "en-US" });
    });
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Local project library" }),
    ).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByRole("radio", { name: "Adapt a novel" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "More ways to create" }).click();
    await page
      .getByRole("button", { name: "Import novel or outline", exact: true })
      .click();
    await page
      .getByRole("button", {
        name: "Develop a screenplay · Single-season drama",
        exact: true,
      })
      .click();
    await application.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [path],
      });
    }, resolve("tests/fixtures/lm6/lm6-00/source-import-en.md"));
    await page
      .getByRole("button", { name: "Choose file", exact: true })
      .click();
    await expect(
      page.getByText("source-import-en.md", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("textbox", { name: "Project name" })
      .fill("A Letter in the Rain");
    const accept = page.getByRole("checkbox", {
      name: "I own the rights to use this content or have obtained the necessary permission.",
    });
    const submit = page.getByRole("button", {
      name: "Create single-season drama and import",
      exact: true,
    });
    await expect(accept).not.toBeChecked();
    await expect(submit).toBeDisabled();
    await accept.check();
    await expect(submit).toBeEnabled();
  } finally {
    await application.close();
    await rm(userData, { recursive: true, force: true });
  }
});
