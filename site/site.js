const $ = (css, from = document) => from.querySelector(css);
const all = (css) => [...document.querySelectorAll(css)];
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

// Calls move(start, dx, dy) while the pointer pulls the handle. All numbers are percent of the area.
function pull(handle, area, begin, move) {
    handle.addEventListener('pointerdown', (down) => {
        if (down.button) return;
        const start = begin();
        const box = area.getBoundingClientRect();
        const go = (now) =>
            move(
                start,
                ((now.clientX - down.clientX) / box.width) * 100,
                ((now.clientY - down.clientY) / box.height) * 100
            );
        handle.setPointerCapture(down.pointerId);
        handle.addEventListener('pointermove', go);
        handle.addEventListener('lostpointercapture', () => handle.removeEventListener('pointermove', go), {
            once: true
        });
    });
}

const ARROWS = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] };

const place = (element, box) => {
    for (const [name, value] of Object.entries(box)) element.style.setProperty(`--${name}`, `${value}%`);
};
const placeOf = (element) => {
    const style = getComputedStyle(element);
    return Object.fromEntries(
        ['x', 'y', 'w', 'h'].map((name) => [name, parseFloat(style.getPropertyValue(`--${name}`))])
    );
};

/* The window over the page of Steam */
const stage = $('.stage');
const lens = $('.lens');
let normal; // where the window was before Minimise or Maximise

function hold() {
    const box = placeOf(stage);
    stage.classList.remove('is-moving');
    stage.style.animation = 'none';
    normal = undefined;
    stage.classList.remove('is-small');
    return box;
}
const moveLens = ({ x, y, w, h }, dx, dy) =>
    place(stage, { x: clamp(x + dx, 12 - w, 88), y: clamp(y + dy, 0, 92), w, h });
const sizeLens = ({ x, y, w, h }, dx, dy) =>
    place(stage, { x, y, w: clamp(w + dx, 24, 100 - Math.max(x, 0)), h: clamp(h + dy, 12, 100 - y) });

pull($('.title'), stage, hold, moveLens);
pull($('.grip', lens), stage, hold, sizeLens);
// Between the edges only a mouse moves the window: a finger scrolls the page there
lens.addEventListener(
    'pointerdown',
    (event) => event.target === lens && event.pointerType !== 'mouse' && event.stopImmediatePropagation(),
    true
);
pull(lens, stage, hold, moveLens);
for (const part of all('.lens :is(.title, .grip, .key)'))
    part.addEventListener('pointerdown', (event) => event.stopPropagation());

$('.grab').addEventListener('keydown', (event) => {
    const by = ARROWS[event.key];
    if (!by) return;
    event.preventDefault();
    (event.shiftKey ? sizeLens : moveLens)(hold(), ...by);
});

function snap(box, small) {
    const back = normal && stage.classList.contains('is-small') === small;
    const from = normal ?? placeOf(stage);
    stage.style.animation = 'none';
    stage.classList.add('is-moving');
    stage.classList.toggle('is-small', small && !back);
    place(stage, back ? from : box);
    normal = back ? undefined : from;
}
$('.min').addEventListener('click', () => snap({ x: 1, y: 92, w: 32, h: 0 }, true));
$('.max').addEventListener('click', () => snap({ x: 0, y: 0, w: 100, h: 100 }, false));

/* The page of Steam and the palette */
const root = document.documentElement;
const pickers = all('[type=color]');
const minis = all('.mini');
let shown = 'olive';

function draw() {
    const view = $('[name=view]:checked').value;
    for (const [css, look] of [
        ['.stock', 'stock'],
        ['.themed', shown]
    ]) {
        const file = `/media/${view}-${look}`;
        $(css).srcset = `${file}.webp 1200w, ${file}-2x.webp 2400w`;
    }
}
function setPalette(name) {
    shown = root.dataset.palette = name;
    root.removeAttribute('style');
    const style = getComputedStyle(root);
    for (const picker of pickers) picker.value = style.getPropertyValue(`--${picker.name}`).trim();
    $(`[name=palette][value=${name}]`).checked = true;
    for (const mini of minis) mini.setAttribute('aria-pressed', mini.dataset.palette === name);
    draw();
}
for (const input of all('[name=view]')) input.addEventListener('change', draw);
for (const input of all('[name=palette]')) input.addEventListener('change', () => setPalette(input.value));
for (const picker of pickers)
    picker.addEventListener('input', () => {
        root.style.setProperty(`--${picker.name}`, picker.value);
        for (const mini of minis) mini.setAttribute('aria-pressed', false);
    });
for (const mini of minis) mini.addEventListener('click', () => setPalette(mini.dataset.palette));
// A reload in Firefox keeps the chosen fields
setPalette($('[name=palette]:checked').value);

/* The windows of the client */
let top = 1;
const desk = $('.desk');
for (const shot of all('.shot')) {
    const raise = () => (shot.style.zIndex = ++top);
    const move = ({ x, y }, dx, dy) => place(shot, { x: clamp(x + dx, -30, 85), y: clamp(y + dy, 0, 88) });
    shot.addEventListener('focus', raise);
    shot.addEventListener('pointerdown', raise);
    shot.addEventListener('keydown', (event) => {
        const by = ARROWS[event.key];
        if (!by) return;
        event.preventDefault();
        move(placeOf(shot), ...by);
    });
    pull(shot, desk, () => placeOf(shot), move);
}

for (const button of all('.copy .btn'))
    button.addEventListener('click', async () => {
        await navigator.clipboard.writeText(button.previousElementSibling.textContent);
        button.textContent = 'Copied';
        setTimeout(() => (button.textContent = 'Copy'), 2000);
    });
