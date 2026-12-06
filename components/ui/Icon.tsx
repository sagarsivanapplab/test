import type { CSSProperties } from "react";
import { cn } from "@/lib/utils/cn";

// Icons are SVG FILES in public/icons/<name>.svg — never SVG code in components (CLAUDE.md §7, ⚙ lint).
// The file is used as a CSS mask filled with the current text colour, so an icon follows `text-*`,
// `group-hover:` / `group-focus-visible:` and active states exactly like text does, and the browser caches it.
//
//   <Icon name="home" />                               decorative (aria-hidden), 1em — sized by the text around it
//   <Icon name="chevron-right" flip />                 mirrored in RTL — for arrows / chevrons that point "forward"
//   <Icon name="search" label={t("search")} />         meaningful on its own (no visible text next to it)
//   <Icon name="home" className="size-[var(--size-icon-nav)]" />   size from a token
//
// Multi-colour artwork (logos, illustrations, flags) is not an icon: show the file with next/image (`unoptimized`).
// Inline SVG only when explicitly asked for (animation, charts) — components/svg/.

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

type IconProps = {
  /** File name in public/icons/ without `.svg`, lowercase-with-dashes. */
  name: string;
  /** Accessible name when the icon carries meaning on its own. Omit for decorative icons next to text. */
  label?: string;
  /** Mirror in right-to-left locales (directional icons only: arrows, chevrons, "back"/"next"). */
  flip?: boolean;
  className?: string;
};

export function Icon({ name, label, flip = false, className }: IconProps) {
  if (!NAME.test(name)) throw new Error(`Icon name "${name}" must be lowercase-with-dashes (a file in public/icons/)`);

  const style = { "--icon": `url("${BASE_PATH}/icons/${name}.svg")` } as CSSProperties;
  const a11y = label ? { role: "img" as const, "aria-label": label } : { "aria-hidden": true as const };

  return (
    <span
      {...a11y}
      data-icon={name}
      style={style}
      className={cn(
        "inline-block size-[1em] shrink-0 bg-current align-[-0.125em]",
        "[mask:var(--icon)_center/contain_no-repeat]",
        // Windows high-contrast: keep the icon visible in the system text colour.
        "forced-colors:forced-color-adjust-none forced-colors:bg-[CanvasText]",
        flip && "rtl:-scale-x-100",
        className,
      )}
    />
  );
}
