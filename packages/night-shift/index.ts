// SPDX-License-Identifier: MIT
import { runnable, type Cartridge } from "./cartridge";
export * from "./cartridge";

export type Card = Pick<Cartridge<never, unknown>, "role" | "claim" | "evidence" | "place_on_map">;

// Native controls keep the receipt and source links usable with a keyboard.
export function demo<P, R, T>(host: HTMLElement, item: Cartridge<P, R, T>, params: P) {
  if (!runnable(item)) throw new TypeError("A playable needs an executable cartridge.");
  function line(tag: string, text: string) {
    const element = document.createElement(tag);
    element.textContent = text;
    return element;
  }
  host.replaceChildren(line("h2", item.question), ...item.evidence.map(text => line("p", text)));
  const result = line("output", "");
  result.setAttribute("aria-live", "polite");
  for (const choice of item.choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = choice.label;
    button.onclick = () => {
      const receipt = item.receipt(choice.id, item.run(params));
      result.replaceChildren(line("strong", receipt.message), line("p", receipt.question));
    };
    host.append(button);
  }
  host.append(result);
  for (const source of item.sources) {
    const link = document.createElement("a");
    link.href = source.url;
    link.textContent = source.label;
    host.append(link);
  }
}
