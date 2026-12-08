# Studio visual theme

This package provides the shared Studio palette, semantic tokens and layout styling for Desktop clients.

The Studio keeps its existing navigation, work area and right assistant layout.
The writing workspace retains its chapter directory, editor and chapter assistant.
Navigation collapse, assistant drawers, independent scrolling and responsive
breakpoints continue to belong to the existing shell and workspaces.

Navigation defaults to a 56px icon rail and expands to 248px. The v2 shell
preference applies this compact default once to older layouts while retaining
the assistant preference; later manual expansion/collapse choices are saved.
Collapsed navigation uses portaled tooltips with zero hover/focus delay and
no fade-in. Each link has an explicit accessible name. The macOS titlebar
reserves space for its native window controls independently of the rail.

`src/styles/nexta-tokens.css` owns the reference colors in both appearances:

| Role | Token | Light | Dark |
| --- | --- | --- | --- |
| Canvas | `--paper` | `#f5f6f7` | `#121315` |
| Surface | `--surface` | `#ffffff` | `#1a1c1f` |
| Raised surface | `--surface-raised` | `#ffffff` | `#22252a` |
| Sidebar | `--sidebar` | `#eceef1` | `#0e0f11` |
| Text | `--ink` | `#17191c` | `#eceef1` |
| Secondary text | `--ink-2` | `#4b5057` | `#a9afb8` |
| Muted text and icons | `--ink-3` | `#676d76` | `#858c96` |
| Divider | `--line` | `#e2e5e8` | `#2a2e34` |
| Input border | `--line-strong` | `#c8cdd3` | `#3a3f47` |
| Brand | `--accent` | `#c2452d` | `#e0684e` |
| Brand tint | `--accent-soft` | `#fbe9e4` | `#2f1d1a` |

`design-platform.css` maps existing `--dsw-*` semantic roles onto that palette,
so independently loaded business clients share the same appearance. The static
source scale remains available for code and diff rendering. Controls use 6px
corners, embedded panels 10px, elevated cards and dialogs 14px, large surfaces 20px and badges 6px. The default font stack starts
with Inter and retains the user's custom font settings.

The `--studio-gradient-*` and `--studio-shadow-*` material tokens derive soft
gradients and elevation from the same reference palette. The page canvas is
flat; cards, navigation and the assistant composer share the neutral
surfaces.
The prose editor stays flat and quiet. These materials follow explicit theme
selection and the shell's existing reduced-motion preference.

ThemeRuntime controls `body[data-ds-dark-theme]`; the reference's operating-system
media query is represented by the existing system preference handling. Explicit
light and dark preferences therefore continue to work independently of the OS.
The boot document and native Electron window use matching canvas colors.

Reference controls have 1px borders and vermilion focus feedback. Legacy embedded
components retain their hairline stroke contract. Scrollbar elevation checks use
semantic surface roles because reference surfaces can share the same color.

Visual review artifacts and verification logs for this change are under
`dramaip/build/nexta-ui-review/`, `dramaip/build/nexta-ui-refinement/` and
`dramaip/build/nexta-ui-*.log`.
