// The huge top margin makes a row count as reached even when the visitor jumped straight past it.
const observer = new IntersectionObserver(revealReached, { rootMargin: '1000000px 0px -10% 0px' });

for (const row of document.querySelectorAll<HTMLElement>('[data-reveal]')) {
  // A row can be showing already, because this script started late. Hiding it again would make it blink.
  if (isShowing(row)) showAtOnce(row);
  else observer.observe(row);
  row.addEventListener('focusin', () => showAtOnce(row));
}

// Leaving print would otherwise start the animations over.
window.addEventListener('beforeprint', () => document.querySelectorAll<HTMLElement>('[data-reveal].seen').forEach(showAtOnce));

// Until this class is there, the stylesheet shows hidden rows by itself after a moment, in case this script
// never runs. So it stays the last step: an error above leaves the safety net in place.
document.documentElement.classList.add('reveal-ready');

function revealReached(entries: IntersectionObserverEntry[]) {
  const animatedPerSection = new Map<Element, number>();
  for (const { target, isIntersecting, boundingClientRect } of entries) {
    const row = target as HTMLElement;
    if (!isIntersecting || isRevealed(row)) continue;
    const isAboveScreen = boundingClientRect.bottom < 0;
    if (isAboveScreen) showAtOnce(row);
    else {
      const section = row.closest('section')!;
      const position = animatedPerSection.get(section) ?? 0;
      animateIn(row, position);
      animatedPerSection.set(section, position + 1);
    }
  }
}

function animateIn(row: HTMLElement, position: number) {
  row.style.setProperty('--position', String(position));
  row.classList.add('seen');
  observer.unobserve(row);
}

// Also ends an animation that is under way.
function showAtOnce(row: HTMLElement) {
  row.classList.remove('seen');
  row.classList.add('passed');
  observer.unobserve(row);
}

function isShowing(row: HTMLElement) {
  return getComputedStyle(row).opacity === '1';
}

function isRevealed(row: HTMLElement) {
  return row.matches('.seen, .passed');
}
