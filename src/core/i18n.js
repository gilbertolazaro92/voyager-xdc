/** Small bilingual-ready dictionary helper with graceful storage fallback. */
export class Localizer {
  constructor({ messages, language = "en", storage, storageKey = "game-language" }) {
    if (!messages || typeof messages !== "object") throw new TypeError("Localizer needs a messages object");
    this.messages = messages;
    this.storageKey = storageKey;
    this.storage = storage;
    if (this.storage === undefined) {
      try { this.storage = globalThis.localStorage; } catch { this.storage = null; }
    }
    const hasLanguage = (code) => Object.prototype.hasOwnProperty.call(messages, code);
    let saved = null;
    try { saved = this.storage?.getItem(storageKey); } catch { /* private mode / Webxdc policy */ }
    this.language = saved && hasLanguage(saved) ? saved : (hasLanguage(language) ? language : Object.keys(messages)[0]);
  }

  setLanguage(language) {
    if (!Object.prototype.hasOwnProperty.call(this.messages, language)) return false;
    this.language = language;
    try { this.storage?.setItem(this.storageKey, language); } catch { /* still works for this session */ }
    return true;
  }

  t(key, values = {}) {
    const fallback = this.messages.en || {};
    let result = this.messages[this.language]?.[key] ?? fallback[key] ?? key;
    for (const [name, value] of Object.entries(values)) {
      result = result.split(`{${name}}`).join(String(value));
    }
    return result;
  }
}
