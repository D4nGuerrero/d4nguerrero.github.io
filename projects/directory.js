const search = document.querySelector('#search');
const rows = [...document.querySelectorAll('.idx-row')];
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');
function update() {
  const q = search.value.trim().toLowerCase();
  let n = 0;
  for (const row of rows) {
    const hit = !q || row.textContent.toLowerCase().includes(q);
    row.hidden = !hit;
    if (hit) n++;
  }
  count.textContent = (q ? n + '/' + rows.length : n) + ' site' + (n === 1 && !q ? '' : 's');
  empty.hidden = n !== 0;
}
search.addEventListener('input', update);
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && document.activeElement !== search) { e.preventDefault(); search.focus(); }
  if (e.key === 'Escape' && document.activeElement === search) { search.value = ''; update(); search.blur(); }
});
for (const row of rows) {
  row.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (event.target.closest('a, button, input, select, textarea, label')) return;
    const link = row.querySelector('.c-path a');
    if (link) window.location.href = link.href;
  });
}
update();
