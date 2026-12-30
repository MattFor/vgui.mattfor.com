// Time in ms, then x, y, w, h of the window in percent. The last line is the first one again: the loop has no seam
const PATH = [
    [0, 46, 7.4, 51, 78],
    [900, 46, 7.4, 51, 78],
    [2300, 0.5, 7.4, 51, 78],
    [2900, 0.5, 7.4, 51, 78],
    [3700, 0.5, 7.4, 72.4, 78],
    [8100, 0.5, 7.4, 72.4, 78],
    [9100, 46, 7.4, 51, 78],
    [9500, 46, 7.4, 51, 78]
];
const LOOKS = [
    [4500, 'dark'],
    [5700, 'grey'],
    [6900, 'olive']
];
const stage = document.querySelector('.stage');
window.duration = PATH.at(-1)[0];
window.seek = (ms) => {
    const now = ms % window.duration;
    const next = PATH.findIndex(([at]) => at > now);
    const [from, to] = [PATH[next - 1], PATH[next]];
    const part = (now - from[0]) / (to[0] - from[0]);
    const eased = part * part * (3 - 2 * part);
    ['x', 'y', 'w', 'h'].forEach((name, i) =>
        stage.style.setProperty(`--${name}`, `${from[i + 1] + (to[i + 1] - from[i + 1]) * eased}%`)
    );
    const look = LOOKS.findLast(([at]) => at <= now)?.[1] ?? 'olive';
    document.documentElement.dataset.palette = look;
    for (const image of document.querySelectorAll('.themed')) image.hidden = image.dataset.look !== look;
};
window.seek(0);
