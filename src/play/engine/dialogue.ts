import type { Confidence, DialogueResult, DialogueSpec } from "../contracts";

const SURE: [Confidence, string][] = [[1, "Not sure"], [2, "Fairly sure"], [3, "Sure"]];

/** One dialogue at a time. Opening a second closes the first. */
export class Dialogue {
  readonly element = document.createElement("section");
  #finish: ((result: DialogueResult) => void) | null = null;

  constructor() {
    this.element.className = "stage-dialogue";
    this.element.hidden = true;
  }
  get open(): boolean { return this.#finish !== null; }

  ask(spec: DialogueSpec, signal: AbortSignal): Promise<DialogueResult> {
    this.close();
    if (signal.aborted) return Promise.resolve({ choice: null });
    const returnTo = document.activeElement as HTMLElement | null;
    return new Promise((resolve) => {
      this.#finish = (result) => {
        this.#finish = null;
        const hadFocus = this.element.contains(document.activeElement);
        this.element.hidden = true;
        this.element.replaceChildren();
        if (hadFocus && returnTo?.isConnected) returnTo.focus({ preventScroll: true });
        resolve(result);
      };
      if (spec.choices?.length) {
        this.#show(spec.speaker, spec.text, spec.choices.map(({ id, label }) => [label, () => {
          if (!spec.confidence) return this.#finish?.({ choice: id });
          this.#show(spec.speaker, `You chose: ${label}. How sure are you?`, SURE.map(([confidence, text]) =>
            [text, () => this.#finish?.({ choice: id, confidence })]));
        }]));
      } else {
        this.#show(spec.speaker, spec.text, [["Continue", () => this.close()]]);
      }
    });
  }

  /** Same as the visitor pressing Escape. */
  close(): void { this.#finish?.({ choice: null }); }

  /** Chooses by number, counted from 1. */
  pick(n: number): void {
    this.element.querySelectorAll<HTMLButtonElement>("ol button")[n - 1]?.click();
  }

  #show(speaker: string, text: string, options: [string, () => void][]): void {
    const heading = document.createElement("h2");
    heading.textContent = speaker;
    heading.tabIndex = -1;
    const body = document.createElement("p");
    body.textContent = text;
    const list = document.createElement("ol");
    for (const [label, act] of options) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", act);
      const item = document.createElement("li");
      item.append(button);
      list.append(item);
    }
    this.element.replaceChildren(heading, body, list);
    heading.id = "stage-speaker";
    body.id = "stage-words";
    this.element.setAttribute("role", "dialog");
    this.element.setAttribute("aria-labelledby", heading.id);
    this.element.setAttribute("aria-describedby", body.id);
    this.element.hidden = false;
    // Focus the speaker, so no answer is chosen by a stray Enter.
    heading.focus({ preventScroll: true });
    this.element.scrollIntoView({ block: "nearest" });
  }
}
