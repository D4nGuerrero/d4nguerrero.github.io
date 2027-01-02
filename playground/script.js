document.addEventListener('keydown', (event) => {
  const sel = window.getSelection();
  // Only log real text selections; an empty/collapsed selection would flood the console on every key press.
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
  console.log(sel.getRangeAt(0));
  console.log(sel.getRangeAt(0).collapsed);
});

console.log('nice');

// math fu nctin add 2 numbs
function add(a, b) {
  console.log('nice');
  return a + b;
}

console.log('hehe');

const button = document.querySelector('button');

button.addEventListener('click', () => console.log('lol'));
