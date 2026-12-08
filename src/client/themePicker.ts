import { h } from "./dom.ts";
import { spriteUrl, type Theme } from "./theme.ts";

export const renderThemePicker = (
  root: HTMLElement,
  themes: Theme[],
  selectedId: string | null,
  onSelect: (theme: Theme) => void,
) => {
  // Each picker needs its own radio group name.
  const group = root.id;
  root.replaceChildren(
    ...themes.map((theme) => {
      const input = h("input");
      input.type = "radio";
      input.name = group;
      input.value = theme.id;
      input.checked = theme.id === selectedId;
      input.addEventListener("change", () => onSelect(theme));

      // The player sprite cropped to its head, on the theme's floor.
      const face = h("img");
      face.alt = "";
      face.src = spriteUrl(theme, "player.1") ?? "";
      const frame = h("span", "theme-face", face);
      const floor = spriteUrl(theme, "floor");
      if (floor) frame.style.backgroundImage = `url("${floor}")`;
      return h("label", "theme-option", input, frame, h("span", "theme-name", theme.name));
    }),
  );
};
