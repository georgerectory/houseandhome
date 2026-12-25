// plate.js - the drawing on the page. One path to a shape: paper, wash
// and ink together, so what is in front hides what is behind.
import { html, useMemo } from '../../vendor/ui.js';
import { dish, BOX } from './dish.js';
import { minutes } from '../../domain/recipes.js';
import { say } from '../../shell/words.js';

const cls = (s) => `recipes-ink recipes-ink--${s.ink ?? 'strong'}${s.wash ? ` t-${s.wash}` : ''}${s.tint ? ` t-${s.tint}` : ''}${s.wash === undefined ? '' : ' recipes-ink--full'}`;
/** `crop` trims a tray to its own height, where it stands alone. */
export function Plate({ recipe, small, crop }) {
  const key = `${recipe.id}|${recipe.picture}|${recipe.ingredients.map((i) => i.label).join()}`;
  return useMemo(() => html`<svg class=${`recipes-plate${small ? ' recipes-plate--small' : ''}`} viewBox=${crop && recipe.picture === 'tray' ? `0 26 ${BOX} ${BOX - 52}` : `0 0 ${BOX} ${BOX}`} aria-hidden="true">${dish(recipe).map((s, i) => html`<path key=${i} class=${cls(s)} d=${s.d} style=${s.a ? { '--a': s.a } : null} />`)}</svg>`, [key, small, crop]);
}
/** The one measurement of a dinner anybody asks for, drawn the way a
 *  length is: how much of it is hands on, and how much is the stove's. */
export function Dim({ recipe, parts }) {
  const all = minutes(recipe); const prep = recipe.prep_minutes ?? 0; const both = parts && prep > 0 && all > prep;
  return html`<p class="recipes-dim" data-parts=${both ? '' : null} style=${both ? { '--p': prep / all } : null}>${both ? html`<span>${say.minutes(prep)} to get ready</span><span>${say.minutes(all - prep)} cooking</span>` : html`<span>${say.minutes(all)}</span>`}</p>`;
}
