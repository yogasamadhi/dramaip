import type { ReactNode } from "react";
import "./LegacyEpisodeCompatibility.css";
import { copyText } from "../../copy";

/** Presentation only: opting into compatibility never starts or migrates work. */
export function LegacyEpisodeCompatibility(props: {
  children: ReactNode;
  explicit?: boolean;
}) {
  return (
    <details
      key={String(Boolean(props.explicit))}
      open={props.explicit || undefined}
      aria-label={copyText(
        "app/features/production/LegacyEpisodeCompatibility.1",
      )}
      className="dr-legacy-episode-compatibility-c1"
    >
      <summary className="dr-legacy-episode-compatibility-c2">
        {copyText("app/features/production/LegacyEpisodeCompatibility.2")}
      </summary>
      <p className="dr-legacy-episode-compatibility-c3">
        {copyText("app/features/production/LegacyEpisodeCompatibility.3")}
      </p>
      {props.children}
    </details>
  );
}
