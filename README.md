# Motion Studies

[![Motion Studies, an alpine tower and a luminous jellyfish above the Miami waterfront](docs/assets/motion-studies.png)](https://luissalve.github.io/motion-studies/)

[Open the gallery](https://luissalve.github.io/motion-studies/) · [Visit Halden Peaks](https://luissalve.github.io/motion-studies/halden-peaks/) · [Dive into Pelagic](https://luissalve.github.io/motion-studies/pelagic/)

Scroll or use the arrow keys to move through two visual experiments and six interactive engineering demos. The gallery links each demo to its source code.

## Halden Peaks

[![An alpine high-rise above snowy pine trees](docs/assets/halden.webp)](https://luissalve.github.io/motion-studies/halden-peaks/)

Ride from the valley to a rooftop pool. Drag the scrollbar back to inspect the lobby and compare levels 32 and 48. The residence and its viewing options are fictional. No information is collected and no booking is made.

The ten-second timeline maps scroll position to seven stills and five camera moves. A worker demuxes the supplied H.264 clips with MP4Box, then WebCodecs and three encoder workers prepare a bounded set of frames for drawing. The stills cover slow connections, reduced motion and browsers without the required video APIs. The online version streams the clips from the original CloudFront links in the supplied Alpine Tower Ride brief. They total about 42 MB. Select **EN** to change the tour language.

## Pelagic

[![A translucent jellyfish in a column of blue light](docs/assets/pelagic.png)](https://luissalve.github.io/motion-studies/pelagic/)

Move through four layers of the ocean. The jellyfish and moving water are drawn in the browser. Pause the motion or select a depth directly. This is an artistic visualization.

## Run locally

With Node.js 20 or later and a static file server, serve `docs/` at the site root. For example, run `python -m http.server 8000 --bind 127.0.0.1 --directory docs` and open [localhost](http://127.0.0.1:8000/).

```sh
node assemble.cjs
node --test alpine-src/demo-tests/timeline.test.cjs alpine-src/demo-tests/flight.test.mjs docs/demo-tests/gallery.test.cjs docs/demo-tests/pelagic.test.cjs
```

Edit the alpine source in [alpine-src](alpine-src), then run the assembly command to regenerate its single HTML file. To build a separate offline version, provide the matching five authorized clips as `media/flight-0.mp4` through `media/flight-4.mp4` in tour order and run `node assemble.cjs --offline`. This embeds the videos in `Halden-Peaks/index.html`.

## Credits

The Halden Peaks brief supplied the layout, timing and Higgsfield scene assets. Media rights remain with their respective owners. [MP4Box 0.5.2](vendor/mp4box.LICENSE) is distributed with its license. The [Montserrat](vendor/montserrat.LICENSE), [Playfair Display](vendor/playfair-display.LICENSE) and [Manrope](docs/pelagic/manrope.LICENSE) fonts are bundled under their respective licenses.
