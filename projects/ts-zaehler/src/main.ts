import './style.css';

const button = document.querySelector<HTMLButtonElement>('#zaehler')!;
let count = 0;
const render = () => { button.textContent = `${count} Klicks`; };
button.addEventListener('click', () => { count++; render(); });
render();
