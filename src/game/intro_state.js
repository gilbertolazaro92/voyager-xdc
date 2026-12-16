/** Distinto del idioma del menú antiguo. Nunca se escriben el tiempo, un mundo ni una ranura. */
export const INTRO_KEY = "voyager.presentation.v1";
export class FirstOpening {
  constructor(storage) {
    this.storage = storage;
    this.mark = this.read(INTRO_KEY);
  }
  read(key) {
    try {
      return this.storage?.getItem(key) || "";
    } catch {
      return "";
    }
  }
  get pending() {
    return /^pending:(es|en)$/.test(this.mark) ? this.mark.slice(8) : null;
  }
  gate(saves) {
    if (saves.hasAny() || saves.cross || this.mark === "done") return "title";
    if (this.pending) return "ready";
    return /^(es|en)$/.test(this.read("voyager-language")) ? "title" : "choose";
  }
  write(mark) {
    this.mark = mark;
    try {
      this.storage?.setItem(INTRO_KEY, mark);
    } catch {
      /* al menos durante esta apertura */
    }
  }
  begin(lang) {
    if (lang === "es" || lang === "en") this.write("pending:" + lang);
  }
  finish() {
    this.write("done");
  }
}
