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
    stage.classList.remove('is-moving', 'is-small', 'is-full');
    stage.style.animation = 'none';
    normal = undefined;
    return box;
}
// A finger holds the window only by its title bar: half of the bar stays in reach
const touch = matchMedia('(pointer: coarse)');
const highest = (h) => (touch.matches ? -2000 / stage.clientHeight : 12 - h);
const moveLens = ({ x, y, w, h }, dx, dy) =>
    place(stage, { x: clamp(x + dx, 12 - w, 88), y: clamp(y + dy, highest(h), 92), w, h });
const sizeLens = ({ x, y, w, h }, dx, dy) =>
    place(stage, {
        x,
        y,
        w: clamp(w + dx, 24, Math.max(w, 100 - Math.max(x, 0))),
        h: clamp(h + dy, 12, Math.max(h, 100 - Math.max(y, 0)))
    });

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
    stage.classList.toggle('is-full', !small && !back);
    place(stage, back ? from : box);
    normal = back ? undefined : from;
}
$('.min').addEventListener('click', () => snap({ x: 1, y: 92, w: 32, h: 0 }, true));
$('.max').addEventListener('click', () => snap({ x: 0, y: 0, w: 100, h: 100 }, false));

/* The page of Steam and the palette */
const root = document.documentElement;
const pickers = all('[type=color]');
const minis = all('.mini');
const custom = $('.mini[data-palette=custom]');
const TONES = ['dark', 'window', 'panel', 'button', 'light', 'text']; // the order in share/tones.py

const set = (element, name, value) => element.getAttribute(name) === value || element.setAttribute(name, value);

const layers = new Map();
function layer(file) {
    if (!layers.has(file)) {
        const image = Object.assign(new Image(), { src: file });
        layers.set(
            file,
            image.decode().then(() => image)
        );
    }
    return layers.get(file);
}

// Two layers of an olive picture, which filters paint in the colours of the palette.
// Once, on a canvas: a filter on the page itself runs again for each step of a window. Safari has no filter for a canvas
const once = 'filter' in CanvasRenderingContext2D.prototype;
async function paint(box, file, on, picture = `${file}.webp`) {
    const job = (box.job = {});
    if (!once) {
        if (on && !$('.tone', box)) box.append(new Image(), new Image());
        [...box.querySelectorAll('img')].slice(1).forEach((image, i) => {
            image.className = ['tone', 'accent'][i];
            image.hidden = !on;
            if (on) set(image, 'src', `${file}-${image.className}.webp`);
        });
        return;
    }
    let canvas = $('canvas', box);
    if (!on) return canvas?.setAttribute('hidden', '');
    if (!canvas) box.append((canvas = Object.assign(document.createElement('canvas'), { hidden: true })));
    const [base, tone, accent] = await Promise.all([picture, `${file}-tone.webp`, `${file}-accent.webp`].map(layer));
    await new Promise(requestAnimationFrame);
    if (box.job !== job) return; // a newer choice: a colour picker sends many in one frame
    const shape = tone.naturalWidth / tone.naturalHeight;
    const shown = Math.max(box.clientWidth, box.clientHeight * shape) * devicePixelRatio;
    canvas.width = Math.min(tone.naturalWidth, Math.round(shown)); // not larger than it is shown: a large one moves slowly
    canvas.height = Math.round(canvas.width / shape);
    const ink = canvas.getContext('2d', { alpha: false });
    ink.imageSmoothingQuality = 'high';
    for (const [filter, image] of [
        ['none', base],
        ['url(#tone)', tone],
        ['url(#accent)', accent]
    ]) {
        ink.filter = filter;
        ink.drawImage(image, 0, 0, canvas.width, canvas.height);
    }
    canvas.hidden = false;
}
let settled;
addEventListener('resize', () => {
    clearTimeout(settled);
    settled = setTimeout(draw, 200);
});
function draw() {
    const { palette } = root.dataset;
    const view = `/media/${$('[name=view]:checked').value}`;
    for (const [css, look] of [
        ['.stock', 'stock'],
        ['.themed img', palette === 'custom' ? 'olive' : palette]
    ])
        set($(css), 'srcset', `${view}-${look}.webp 1200w, ${view}-${look}-2x.webp 2400w`);
    const colours = TONES.map((name) => pickers.find((picker) => picker.name === name).value);
    [...$('#tone feComponentTransfer').children].forEach((part, i) =>
        part.setAttribute(
            'tableValues',
            colours.map((colour) => parseInt(colour.slice(1 + 2 * i, 3 + 2 * i), 16) / 255).join(' ')
        )
    );
    paint($('.themed'), view, palette === 'custom', `${view}-olive${devicePixelRatio > 1 ? '-2x' : ''}.webp`);
    for (const shot of all('.shot'))
        paint(shot, $('img', shot).getAttribute('src').replace('.webp', ''), palette !== 'olive');
}
function setPalette(name) {
    root.dataset.palette = name;
    root.style.cssText = name === 'custom' ? custom.style.cssText : '';
    const style = getComputedStyle(root);
    for (const picker of pickers) picker.value = style.getPropertyValue(`--${picker.name}`).trim();
    for (const input of all('[name=palette]')) input.checked = input.value === name;
    for (const mini of minis) mini.setAttribute('aria-pressed', mini.dataset.palette === name);
    draw();
}
for (const input of all('[name=view]')) input.addEventListener('change', draw);
for (const input of all('[name=palette]')) input.addEventListener('change', () => setPalette(input.value));
for (const picker of pickers)
    picker.addEventListener('input', () => {
        for (const { name, value } of pickers) custom.style.setProperty(`--${name}`, value);
        setPalette('custom');
    });
for (const mini of minis) mini.addEventListener('click', () => setPalette(mini.dataset.palette));
// A reload in Firefox keeps the chosen fields
setPalette($('[name=palette]:checked')?.value ?? 'olive');

/* The windows of the client */
let top = 1;
const desk = $('.desk');
for (const shot of all('.shot')) {
    const raise = () => (shot.style.zIndex = ++top);
    const least = (size, area) => 12 - (size / area) * 100; // so much of the window stays inside
    const move = ({ x, y }, dx, dy) =>
        place(shot, {
            x: clamp(x + dx, least(shot.offsetWidth, desk.clientWidth), 85),
            y: clamp(y + dy, least(shot.offsetHeight, desk.clientHeight), 85)
        });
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

/* The scroll bar of the page */
const page = document.scrollingElement;
const track = $('.track');
const thumb = $('.thumb');
const scroll = (top) => scrollTo({ top, behavior: 'instant' });
let beyond = 1; // how far the page scrolls, and how far the thumb moves for it
let room = 0;

const drawBar = () => (thumb.style.translate = `0 ${clamp(scrollY / beyond, 0, 1) * room}px`);
function measure() {
    thumb.style.height = `${Math.max((innerHeight / page.scrollHeight) * 100, 6)}%`;
    beyond = Math.max(page.scrollHeight - innerHeight, 1);
    room = track.clientHeight - thumb.offsetHeight;
    drawBar();
}
addEventListener('scroll', drawBar, { passive: true });
addEventListener('resize', measure);
new ResizeObserver(measure).observe(document.body);

pull(
    thumb,
    track,
    () => page.scrollTop,
    (from, _, dy) => scroll(from + (((dy / 100) * track.clientHeight) / room) * beyond)
);
track.addEventListener('pointerdown', (event) => {
    if (event.target !== track || event.button) return;
    const way = event.clientY < thumb.getBoundingClientRect().top ? -1 : 1;
    scrollBy({ top: way * track.clientHeight * 0.9 });
});
for (const [css, way] of [
    ['.up', -1],
    ['.down', 1]
]) {
    const key = $(css);
    let timer;
    const stop = () => clearInterval(timer);
    key.addEventListener('pointerdown', (event) => {
        if (event.button) return;
        const step = () => scroll(page.scrollTop + way * 40);
        step();
        stop();
        timer = setInterval(step, 50);
    });
    for (const end of ['pointerup', 'pointerleave', 'pointercancel']) key.addEventListener(end, stop);
}

for (const button of all('.copy .btn'))
    button.addEventListener('click', async () => {
        await navigator.clipboard.writeText(button.previousElementSibling.textContent);
        button.textContent = 'Copied';
        setTimeout(() => (button.textContent = 'Copy'), 2000);
    });

/* The version and the downloads: share/stats.sh writes them on the server. Without them, the numbers in the page stay */
fetch('/stats.json')
    .then((answer) => answer.json())
    .then(({ version, downloads }) => {
        $('#version').textContent = version;
        $('#count').textContent = downloads.toLocaleString('en');
    })
    .catch(() => {});
