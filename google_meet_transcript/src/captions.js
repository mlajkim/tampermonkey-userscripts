import { cleanText } from "./transcript.js";

const CAPTION_LABEL = /\b(?:captions?|subtitles?|transcripts?)\b|字幕|文字起こし|자막|스크립트/iu;
const ENABLE_CAPTIONS = /^(?:turn (?:on captions|captions on)|(?:enable|show) captions|字幕(?:を)?(?:オン(?:にする)?|表示(?:する)?)|자막(?:을)?\s*(?:사용(?: 설정)?|켜기))$/iu;
const DISABLE_CAPTIONS = /^(?:turn (?:off captions|captions off)|(?:disable|hide) captions|字幕(?:を)?(?:オフ(?:にする)?|非表示(?:にする)?)|자막(?:을)?\s*(?:사용 안\s*함|사용 중지|끄기))$/iu;
const CAPTION_TOGGLE = /^(?:(?:toggle )?(?:closed )?captions|字幕|자막)$/iu;
const CAPTION_SETTINGS = /\blanguage\b|\bsettings?\b|言語|設定|언어|설정/iu;

function textOf(element) {
  return cleanText(element?.innerText ?? element?.textContent ?? "");
}

function hidden(element) {
  return Boolean(element.closest('[hidden], [aria-hidden="true"]')) ||
    (element.isConnected && element.getClientRects().length === 0);
}

// Use accessibility labels to locate the caption panel, rather than Meet's
// generated CSS class names. Keep all DOM assumptions in this small adapter.
export function captionRegions(document) {
  return [...document.querySelectorAll('[role="region"][aria-label], [role="log"][aria-label]')]
    .filter((element) => CAPTION_LABEL.test(element.getAttribute("aria-label")) && !hidden(element))
    .filter((element, _, regions) => !regions.some((parent) => parent !== element && parent.contains(element)));
}

// Meet's toolbar is authoritative even while its caption panel is catching up.
// A visible panel is a read-only fallback when the toolbar is not recognized.
export function readMeetCaptions(document) {
  let unavailable = null;
  for (const control of document.querySelectorAll('button, [role="button"]')) {
    if (hidden(control)) continue;
    // Meet can put the action in a tooltip while aria-label just says Captions.
    const labels = ["aria-label", "title", "aria-description", "data-tooltip", "data-tooltip-text"]
      .map((attribute) => control.getAttribute(attribute));
    for (const attribute of ["aria-labelledby", "aria-describedby", "data-tooltip-id"]) {
      labels.push((control.getAttribute(attribute) || "").split(/\s+/u)
        .map((id) => textOf(document.getElementById(id))).join(" "));
    }
    labels.push(textOf(control));
    const normalized = labels.map((label) => cleanText(label).replace(/\s*[（(][^()（）]*[）)]\s*$/u, ""));
    const action = normalized.find((label) => ENABLE_CAPTIONS.test(label) || DISABLE_CAPTIONS.test(label));
    const icon = /\bclosed_caption(?:_off)?\b/u.test(textOf(control)) &&
      !normalized.some((label) => CAPTION_SETTINGS.test(label));
    if (!action && !normalized.some((label) => CAPTION_TOGGLE.test(label)) && !icon) continue;
    // An icon alone identifies the control, but does not prove it is on/off.
    const pressed = control.getAttribute("aria-pressed") ?? control.getAttribute("aria-checked");
    const enabled = pressed === "true" ? true : pressed === "false" ? false : action ? DISABLE_CAPTIONS.test(action) : null;
    if (enabled === null) continue;
    const state = { enabled, control, available: !control.disabled && control.getAttribute("aria-disabled") !== "true" };
    if (state.available) return state;
    unavailable ??= state;
  }
  return unavailable ?? { enabled: captionRegions(document).length ? true : null, control: null, available: false };
}

// Request a change through Meet, without predicting whether the click worked.
export function setMeetCaptions(document, enabled) {
  const current = readMeetCaptions(document);
  if (current.enabled === enabled) return true;
  if (!current.available) return false;
  current.control.click();
  return true;
}

export function readCaptionRow(element) {
  if (element.matches('button, input, select, textarea, [role="button"]') || hidden(element)) return null;
  const parts = [...element.children].filter((child) => !hidden(child));
  if (parts.length < 2) return null;

  const heading = parts[0];
  const label = heading.querySelector('[data-speaker-name], [data-participant-name], span') || heading;
  const speaker = textOf(label);
  // An outer wrapper with several caption rows must not become one big row.
  if (!speaker || speaker.length > 160 || textOf(heading) !== speaker) return null;
  if (parts.slice(1).some((part) => part.querySelector('button, input, select, [role="button"]'))) return null;
  const text = parts.slice(1).map(textOf).filter(Boolean).join(" ");
  return text ? { key: element, speaker, text } : null;
}

export function captionRows(regions) {
  const rows = [];
  function visit(element, depth) {
    if (depth > 6 || hidden(element)) return;
    const row = readCaptionRow(element);
    if (row) {
      rows.push(row);
      return;
    }
    for (const child of element.children) visit(child, depth + 1);
  }
  for (const region of regions) {
    for (const child of region.children) visit(child, 0);
  }
  return rows;
}
