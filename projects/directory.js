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
update();
