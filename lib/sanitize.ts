import * as csstree from "css-tree";

export const SAFE_CSS_PROPERTIES: ReadonlySet<string> = new Set([
  "display", "position", "top", "right", "bottom", "left", "z-index",
  "float", "clear", "visibility", "opacity",
  "width", "min-width", "max-width", "height", "min-height", "max-height",
  "margin", "margin-top", "margin-right", "margin-bottom", "margin-left",
  "padding", "padding-top", "padding-right", "padding-bottom", "padding-left",
  "box-sizing", "overflow", "overflow-x", "overflow-y",
  "flex", "flex-basis", "flex-direction", "flex-flow", "flex-grow", "flex-shrink",
  "flex-wrap", "gap", "row-gap", "column-gap", "justify-content", "align-items",
  "align-self", "align-content", "order",
  "grid", "grid-area", "grid-auto-columns", "grid-auto-flow", "grid-auto-rows",
  "grid-column", "grid-column-end", "grid-column-start", "grid-gap",
  "grid-row", "grid-row-end", "grid-row-start", "grid-template",
  "grid-template-areas", "grid-template-columns", "grid-template-rows",
  "color", "font", "font-family", "font-size", "font-style", "font-weight",
  "font-variant", "letter-spacing", "line-height", "text-align",
  "text-decoration", "text-indent", "text-transform", "white-space",
  "word-break", "word-spacing", "word-wrap", "overflow-wrap",
  "background", "background-color", "background-image", "background-position",
  "background-repeat", "background-size", "background-attachment", "background-blend-mode",
  "border", "border-color", "border-radius", "border-style", "border-width",
  "border-top", "border-right", "border-bottom", "border-left",
  "border-top-left-radius", "border-top-right-radius",
  "border-bottom-left-radius", "border-bottom-right-radius",
  "box-shadow", "text-shadow",
  "transition", "transition-delay", "transition-duration", "transition-property",
  "transition-timing-function",
  "cursor", "pointer-events", "user-select",
  "list-style", "list-style-type", "list-style-position",
  "border-collapse", "border-spacing", "table-layout",
  "content", "resize", "appearance", "outline", "outline-offset",
  "outline-style", "outline-width", "outline-color", "text-overflow",
  "fill", "stroke",
  "place-content", "place-items", "place-self",
  "inset", "inset-block", "inset-inline", "inset-block-start", "inset-block-end",
  "aspect-ratio", "object-fit", "object-position",
]);

const URL_PROPERTIES = new Set([
  "background-image", "background", "list-style-image", "content", "cursor",
]);

function isSafeUrlValue(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  if (/^data:image\/(png|jpeg|gif|webp|svg\+xml);/i.test(trimmed)) return true;
  if (/^(linear|radial|conic)-gradient\(/i.test(trimmed)) return true;
  return false;
}

export function sanitizeCSS(css: string): string {
  if (!css || !css.trim()) return "";
  const stripped = css.replace(/<[^>]*>/g, "");

  try {
    const ast = csstree.parse(stripped, { parseValue: true, parseCustomProperty: true });
    const safeRules: string[] = [];

    csstree.walk(ast, (node) => {
      if (node.type === "Atrule") {
        const allowed = ["media", "keyframes", "supports", "layer", "-webkit-keyframes"];
        if (!allowed.includes(node.name.toLowerCase())) {
          return;
        }
      }
      if (node.type === "Declaration") {
        const prop = node.property.toLowerCase();
        if (/^input\s*\[/i.test(prop)) return;
        if (!SAFE_CSS_PROPERTIES.has(prop)) return;

        const valueStr = csstree.generate(node.value);
        if (/\bexpression\s*\(/i.test(valueStr)) return;
        if (prop === "-moz-binding") return;
        if (prop === "behavior") return;
        if (/\bjavascript\s*:/i.test(valueStr)) return;
        if (/\bvbscript\s*:/i.test(valueStr)) return;

        // Block CSS custom properties (var(--name)) that could leak data or enable attacks
        if (/^--/.test(prop)) return;
        if (/\bvar\s*\(/.test(valueStr)) return;
        // Block calc() with suspicious patterns that could leak information
        if (/\bcalc\s*\(/.test(valueStr)) return;

        if (URL_PROPERTIES.has(prop) && /\burl\s*\(/i.test(valueStr)) {
          const urlMatch = valueStr.match(/\burl\s*\(\s*['"]?\s*(.*?)\s*['"]?\s*\)/i);
          if (urlMatch && !isSafeUrlValue(urlMatch[1])) return;
        }

        safeRules.push(`${prop}: ${valueStr};`);
      }
    });

    return safeRules.join("\n");
  } catch {
    return "";
  }
}

export function validateGAId(id: string | null): string | null {
  if (!id) return null;
  return /^G-[A-Z0-9]+$/i.test(id.trim()) ? id.trim() : null;
}

export function validateFBPixelId(id: string | null): string | null {
  if (!id) return null;
  return /^\d+$/.test(id.trim()) ? id.trim() : null;
}

export function validateLinkUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol);
  } catch {
    return false;
  }
}
