import type {
  PropsLocale,
  PropsRenderSlots,
  PropsRuntime,
} from "@dramaip/infra-ui-slots";
import type {} from "@dramaip/workspace-studio-client/client/contract";
import "./CreativePage.css";

/** Full component props of the `/create` page. */
export type CreativePageProps = PropsRuntime<"studio.route"> &
  PropsRenderSlots<"quality.section"> &
  PropsLocale<"quality">;

/**
 * The creative analysis page: the project the address names, else the app's
 * active one, and every registered `quality.section` entry for it in order.
 */
export function CreativePage({
  t,
  renderSlot,
  useRoute,
  useProjectScope,
}: CreativePageProps) {
  const query = new URLSearchParams(useRoute().search);
  const scope = useProjectScope();
  const projectId = query.get("projectId") ?? (scope.projectId || undefined);
  return (
    <div className="dr-creative-page-page">
      <header className="dr-creative-page-header">
        <h1 className="dr-creative-page-title">{t("page.title")}</h1>
        <p className="dr-creative-page-description">{t("page.description")}</p>
      </header>
      {renderSlot("quality.section", {
        projectId,
        changeSetId: query.get("changeSetId"),
      })}
    </div>
  );
}
