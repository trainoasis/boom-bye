import { h } from "./dom.ts";
import { spriteUrl, type Theme } from "./theme.ts";

// The picked theme shows its crying face, the others their normal one.
const faceUrl = (theme: Theme, picked: boolean) =>
  (picked ? spriteUrl(theme, "player.1.dead") : null) ?? spriteUrl(theme, "player.1") ?? "";

export const renderThemePicker = (
  root: HTMLElement,
  themes: Theme[],
  selectedId: string | null,
  onSelect: (theme: Theme) => void,
) => {
  // Each picker needs its own radio group name.
  const group = root.id;
  const faces = new Map<Theme, HTMLImageElement>();
  const showPicked = (pickedId: string | null) => {
    for (const [theme, face] of faces) face.src = faceUrl(theme, theme.id === pickedId);
  };

  root.replaceChildren(
    ...themes.map((theme) => {
      const input = h("input");
      input.type = "radio";
      input.name = group;
      input.value = theme.id;
      input.checked = theme.id === selectedId;
      input.addEventListener("change", () => {
        showPicked(theme.id);
        onSelect(theme);
      });

      // The player sprite cropped to its head, on the theme's floor.
      const face = h("img");
      face.alt = "";
      faces.set(theme, face);
      const frame = h("span", "theme-face", face);
      const floor = spriteUrl(theme, "floor");
      if (floor) frame.style.backgroundImage = `url("${floor}")`;
      return h("label", "theme-option", input, frame, h("span", "theme-name", theme.name));
    }),
  );
  showPicked(selectedId);
};
