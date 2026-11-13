/**
 * Utility for keyboard-first medical form entry.
 * When Enter is pressed inside any form input or select field:
 * - Prevents premature form submission / saving
 * - Automatically advances focus to the next interactive form field
 * - Submits only when Enter is pressed on a submit button or when explicitly submitted
 *
 * @param {React.KeyboardEvent} e - The keyboard event
 * @param {Object} [options] - Optional configuration hooks
 * @param {Function} [options.onBeforeAdvance] - Hook run before advancing (e.g. close autocomplete)
 */
export function handleEnterKeyNavigation(e, options = {}) {
  if (e.key !== 'Enter') return;

  const target = e.target;
  if (!target) return;

  // 1. Allow Enter on buttons to perform their normal action (click / submit)
  if (target.tagName === 'BUTTON') {
    return;
  }

  // 2. Allow Enter inside multiline textareas for line breaks
  if (target.tagName === 'TEXTAREA') {
    return;
  }

  // 3. Prevent premature form submission from text, tel, email, date, number, or select inputs
  e.preventDefault();

  if (typeof options.onBeforeAdvance === 'function') {
    options.onBeforeAdvance(e);
  }

  const form = e.currentTarget;
  if (!form) return;

  // Query all eligible interactive form controls in DOM order
  const selector = [
    'input:not([type="hidden"]):not([disabled]):not([readonly])',
    'select:not([disabled])',
    'button[data-form-focusable="true"]:not([disabled])',
    'textarea:not([disabled])',
    'button[type="submit"]:not([disabled])',
  ].join(', ');

  const focusables = Array.from(form.querySelectorAll(selector)).filter((el) => {
    // Exclude hidden or unrendered elements
    if (el.offsetParent === null) return false;
    // Exclude zero-opacity helper selects (such as country code select in phone component)
    if (el.classList.contains('opacity-0') || el.classList.contains('hidden')) return false;
    if (el.getAttribute('tabindex') === '-1') return false;
    return true;
  });

  const currentIndex = focusables.indexOf(target);
  if (currentIndex > -1 && currentIndex + 1 < focusables.length) {
    const nextEl = focusables[currentIndex + 1];
    nextEl.focus();
    if (typeof nextEl.select === 'function' && nextEl.tagName === 'INPUT' && nextEl.type !== 'date') {
      // Optional focus enhancement
    }
  }
}

