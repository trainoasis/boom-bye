import { h } from "./dom";
import { spriteUrl, type Theme } from "./theme";

const PREVIEW_SPRITES = ["player.1", "bomb", "block"];

export const renderThemePicker = (
  root: HTMLElement,
  themes: Theme[],
  selectedId: string,
  onSelect: (theme: Theme) => void,
) => {
  root.replaceChildren(
    ...themes.map((theme) => {
      const input = h("input");
      input.type = "radio";
      input.name = "theme";
      input.value = theme.id;
      input.checked = theme.id === selectedId;
      input.addEventListener("change", () => onSelect(theme));

      const previews = PREVIEW_SPRITES.map((key) => {
        const img = h("img");
        img.alt = "";
        img.src = spriteUrl(theme, key) ?? "";
        return img;
      });
      return h("label", "theme-option", input, h("span", "theme-preview", ...previews), h("span", "theme-name", theme.name));
    }),
  );
};
