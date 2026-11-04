// Native tab activation keeps all existing view/state logic in the planner.
document.querySelector('[role="tablist"]').addEventListener('keydown', event => {
 const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')];
 const current = tabs.indexOf(document.activeElement);
 if (current < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
 event.preventDefault();
 const index = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
  : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
 tabs[index].click();
 tabs[index].focus();
});
