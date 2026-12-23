/**
 * Client Interactivity Utilities
 */

/**
 * Toggle visibility of password input
 */
function togglePasswordVisibility(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const isPassword = input.type === 'password';
  input.type = isPassword ? 'text' : 'password';

  if (isPassword) {
    btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`;
    btn.title = 'Hide password';
    btn.setAttribute('aria-label', 'Hide password');
  } else {
    btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
    btn.title = 'Show password';
    btn.setAttribute('aria-label', 'Show password');
  }
}
window.togglePasswordVisibility = togglePasswordVisibility;

/**
 * Anti-autofill for forms marked with data-no-autofill.
 * Fields start read-only (browsers don't autofill read-only fields) and unlock on
 * the first touch/click/key. Values injected by the browser without the user
 * typing are cleared. Programmatic fills that are intentional (e.g. demo-login
 * buttons) call markUserFilled(input) so they are kept.
 */
function markUserFilled(input) { if (input) input.dataset.userTouched = '1'; }
window.markUserFilled = markUserFilled;

function initNoAutofill(form) {
  const fields = form.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=checkbox])');
  const serverValue = new Map();
  fields.forEach(f => {
    serverValue.set(f, f.value);
    f.setAttribute('readonly', 'readonly');
    const unlock = () => f.removeAttribute('readonly');
    ['focus', 'pointerdown', 'touchstart', 'keydown'].forEach(ev => f.addEventListener(ev, unlock, { passive: true }));
    const touch = () => markUserFilled(f);
    ['keydown', 'paste', 'cut', 'drop'].forEach(ev => f.addEventListener(ev, touch, { passive: true }));
    f.addEventListener('beforeinput', e => { if (e.inputType !== 'insertReplacementText') touch(); }, { passive: true });
  });
  const scrub = () => fields.forEach(f => {
    if (f.dataset.userTouched !== '1' && f.value !== serverValue.get(f)) f.value = serverValue.get(f);
  });
  [0, 150, 500, 1200, 2500].forEach(ms => setTimeout(scrub, ms));
  window.addEventListener('pageshow', () => { setTimeout(scrub, 0); setTimeout(scrub, 400); });
}
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('form[data-no-autofill]').forEach(initNoAutofill);
});

document.addEventListener('DOMContentLoaded', () => {
  // Auto-dismiss alerts after 6 seconds
  const alerts = document.querySelectorAll('.alert');
  alerts.forEach(alert => {
    setTimeout(() => {
      alert.style.transition = 'opacity 0.5s ease';
      alert.style.opacity = '0';
      setTimeout(() => alert.remove(), 500);
    }, 6000);
  });

  // Confirm delete or cancel actions
  const confirmButtons = document.querySelectorAll('[data-confirm]');
  confirmButtons.forEach(btn => {
    btn.addEventListener('click', e => {
      const msg = btn.getAttribute('data-confirm') || 'Are you sure you want to proceed?';
      if (!confirm(msg)) {
        e.preventDefault();
      }
    });
  });

  // Real-time email validation for @gmail.com and .con typo guard
  const emailInputs = document.querySelectorAll('input[type="email"]');
  emailInputs.forEach(input => {
    const hint = document.createElement('div');
    hint.className = 'email-validation-hint';
    hint.style.cssText = 'font-size: 0.8rem; margin-top: 0.35rem; display: none; line-height: 1.3; font-weight: 500;';
    input.parentNode.appendChild(hint);

    function checkEmail() {
      const val = input.value.trim().toLowerCase();
      if (!val) {
        hint.style.display = 'none';
        input.setCustomValidity('');
        return;
      }
      
      const isInternal = val.endsWith('@uocmarketplace.pk');

      if (val.endsWith('.con') || val.includes('@gmail.con')) {
        hint.style.display = 'block';
        hint.style.color = '#dc2626';
        hint.innerHTML = '⚠️ <strong>Typo detected:</strong> You typed <code>.con</code> at the end. Please enter a valid email ending with <code>@gmail.com</code>.';
        input.setCustomValidity("Please replace '.con' with '.com' (e.g. abc@gmail.com).");
      } else if (!val.endsWith('@gmail.com') && !isInternal) {
        hint.style.display = 'block';
        hint.style.color = '#b45309';
        hint.innerHTML = '⚠️ <strong>Notice:</strong> Please use a valid email ending with <code>@gmail.com</code> (e.g. <code>abc@gmail.com</code>).';
        input.setCustomValidity("Please enter a valid email ending with @gmail.com");
      } else {
        hint.style.display = 'none';
        input.setCustomValidity('');
      }
    }

    input.addEventListener('input', checkEmail);
    input.addEventListener('blur', checkEmail);
  });
});
