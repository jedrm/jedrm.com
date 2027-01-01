import { escapeHtml } from '../escape-html.ts';
import type { Choice } from './choices.ts';

const BIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7H20M9 7V4H15V7M6 7L7 20H17L18 7M10 11V16M14 11V16"/></svg>';

// Labels, chances and colors change as the list does, so they are filled in afterwards.
export function linesHtml(choices: Choice[]): string {
  return choices
    .map(
      ({ id, name }, position) => `<li data-id="${id}">
      <div class="named">
        <input aria-label="Choice ${position + 1}" value="${escapeHtml(name)}" placeholder="Type a choice" enterkeyhint="enter" autocomplete="off">
        <small></small>
      </div>
      <button type="button" data-action="less">−</button>
      <span class="weight"></span>
      <button type="button" data-action="more">+</button>
      <button type="button" data-action="remove">${BIN}</button>
    </li>`,
    )
    .join('');
}

export function picksHtml(picks: string[]): string {
  return picks.map((name) => `<li>${escapeHtml(name)}</li>`).join('');
}
