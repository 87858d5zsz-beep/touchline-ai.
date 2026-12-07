document.getElementById('setupBtn').addEventListener('click', () => {
  alert('Camera setup will be connected in a later development stage. This prototype does not yet capture or stream video.');
});
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
