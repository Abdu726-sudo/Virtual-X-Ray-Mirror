# XR Studio / Virtual X-Ray Mirror

A browser-based 3D anatomy demo built with JavaScript, Three.js and MediaPipe. It is an educational visualization, not a medical tool or a scan of the viewer.

## Try it

- [Camera-free demo](https://abdu726-sudo.github.io/Virtual-X-Ray-Mirror/#demo)
- [XR Studio](https://abdu726-sudo.github.io/Virtual-X-Ray-Mirror/) — select **Start camera** for optional live tracking. Camera frames are processed in the browser.
- Expand **Advanced controls** for layer, display, tracking and fit settings.

## Run the source locally

Keep `index.html` and `favicon.png.webp` together. From the project folder on Windows:

```powershell
py -m http.server 8086 --bind 127.0.0.1
```

Open `http://127.0.0.1:8086/#demo`. Python only serves the files locally; the app logic runs in JavaScript. The app requires internet access for its external library and model assets, and a browser with WebGL. Webcam mode also requires camera permission and a secure origin such as HTTPS or localhost.

## Anatomy credits

BodyParts3D © Database Center for Life Science, licensed under CC BY-SA 2.1 Japan. The models were simplified and realigned; the rendered anatomy is approximate.
