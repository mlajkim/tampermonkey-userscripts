import test from "node:test";
import assert from "node:assert/strict";
import { captionLanguageDisplay } from "../src/caption-language.js";

test("recording status pairs localized language names with their flags", () => {
  for (const label of ["Japanese", "日本語", "일본어", "ja-JP"]) {
    assert.deepEqual(captionLanguageDisplay(label), { name: "Japanese", flag: "🇯🇵" });
  }
  for (const label of ["Korean", "한국어", "韓国語"]) {
    assert.deepEqual(captionLanguageDisplay(label), { name: "Korean", flag: "🇰🇷" });
  }
  assert.deepEqual(captionLanguageDisplay("English"), { name: "English", flag: "🇺🇸" });
  assert.deepEqual(captionLanguageDisplay("英語（米国）"), { name: "English (United States)", flag: "🇺🇸" });
  assert.deepEqual(captionLanguageDisplay("English (United Kingdom)"), { name: "English (United Kingdom)", flag: "🇬🇧" });
  assert.deepEqual(captionLanguageDisplay("Português (Brasil)"), { name: "Português (Brasil)", flag: "" });
});
