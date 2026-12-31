# Classic VGUI Website

[![CI](https://github.com/MattFor/vgui.mattfor.com/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/MattFor/vgui.mattfor.com/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![|](https://img.shields.io/badge/-6e7681?style=flat)
[![Discord](https://img.shields.io/badge/Discord-5865F2?logo=discord&logoColor=white)](https://discord.gg/T2yNra8A9x)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-FF5E5B?logo=kofi&logoColor=white)](https://ko-fi.com/mattfor)

The website of Classic VGUI, the maintained successor of OldSteam: a free Millennium theme with the olive look of old Steam.

![Four views of vgui.mattfor.com: a window moves over a Steam page and shows it in the theme, the client windows, the Community Market in the Dark palette, and the client in custom colours](docs/images/showcase.gif)

## Features

- A window over a real Steam page shows the same page in the theme. It moves, changes its size, minimises and maximises
- Three palettes and seven colour pickers that paint the whole page and its pictures
- A title bar, a bar with buttons and a scroll bar, as in a window of old Steam
- The windows of the client, the options and their defaults, and the installation
- The version of the theme and its downloads on GitHub and Steambrew, at most 10 minutes old
- No cookie, no tracker, no request to another host. Plain HTML, CSS and one script
- Open to every search engine, AI crawler and archive: `robots.txt`, `sitemap.xml`, `llms.txt` and JSON-LD

## Requirements

- Node.js for the tests
- Python, or any other static web server, to view the site

## Building

The files in `site/` are served as they are, without a build step.

```sh
git clone https://github.com/MattFor/vgui.mattfor.com
cd vgui.mattfor.com
python3 -m http.server 8000 --bind 127.0.0.1 -d site   # view at http://127.0.0.1:8000
node --test test/site.test.mjs                         # check links, metadata and pictures
```

The link preview `site/share.gif` is a recording of `share/index.html`.

`share/pictures.py` takes the pictures in `site/media/`: one Steam page in a browser without the theme (`stock`), then with its stylesheet for web pages in each palette.

`share/tones.py` splits the olive pictures into layers, which the page paints in any colour. `share/icons.py` draws `site/icons.svg`.

`share/stats.sh` runs on the server and writes `stats.json`, from which the page takes the version and the downloads.

## License

MIT, see [LICENSE](LICENSE). By [MattFor](https://github.com/MattFor).

[Steam](https://store.steampowered.com/) and the games in the pictures belong to their owners.
