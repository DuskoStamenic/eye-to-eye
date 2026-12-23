# Eye to Eye

An endless cinematic zoom. Scroll from a man's portrait into his eye, down through cells and DNA, out into the universe, then back to Earth, Europe and Novi Sad, and to the same man again.

**[See it live](https://duskostamenic.github.io/eye-to-eye/)**

## Run it

Plain HTML, CSS and JavaScript with WebGL 2, and no build step. The images must come from a web server, so opening `index.html` straight from disk will not work:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

Scroll, drag, pinch or use the arrow keys to travel. Autoplay, sound and the ring (jump to any point in the loop) are at the bottom right.

## Files

| File | What it holds |
| --- | --- |
| `frames.js` | The ring of 22 images, and where each one holds the next |
| `app.js` | Camera, drawing, captions and controls |
| `shaders.js` | The scene and film-look shaders |
| `sound.js` | The optional sound |
| `img/` | The images |

## Image credits

- The man is fictional. He and the scenes on the quay, inside the eye and among the stars were made with an AI image model.
- The cosmic web is a computed simulation.
- Earth and Europe: NASA Blue Marble and VIIRS clouds, 20 June 2022, via NASA GIBS.
- Serbia to Novi Sad: contains modified Copernicus Sentinel-2 data, 2023 and 2024.
