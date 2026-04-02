export function sanitizeCSS(css: string): string {
  let clean = css;
  // Remove script/HTML injection
  clean = clean.replace(/<\/style/gi, "");
  clean = clean.replace(/<script/gi, "");
  clean = clean.replace(/<[^>]*>/g, "");
  // Block JS execution vectors
  clean = clean.replace(/javascript\s*:/gi, "");
  clean = clean.replace(/expression\s*\(/gi, "");
  clean = clean.replace(/url\s*\(\s*['"]?\s*javascript/gi, "");
  clean = clean.replace(/-moz-binding/gi, "");
  clean = clean.replace(/behavior\s*:/gi, "");
  // Block data exfiltration via url()
  clean = clean.replace(/url\s*\(\s*['"]?\s*https?:/gi, "url(data:blocked");
  clean = clean.replace(/url\s*\(\s*['"]?\s*\/\//gi, "url(data:blocked");
  // Block imports and charset manipulation
  clean = clean.replace(/@import/gi, "");
  clean = clean.replace(/@charset/gi, "");
  // Block CSS-based keylogging via attribute selectors on inputs
  clean = clean.replace(/input\s*\[/gi, "");
  return clean;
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
