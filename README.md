# hack::peel website

React site for hack::peel, a hackathon for high school students in Peel Region. Next event: May 2, 2027.

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
```

The page is a ride up the Hazel McCallion Line. Scrolling moves a three.js train through five stops, from dawn at Port Credit to night at Brampton Gateway.

- `src/content.js`: event details, sponsors, links, FAQ and photo slots
- `src/App.jsx`: section copy
- `src/line.js`: the 19 stations and the five featured stops
- `src/scene/`: the 3D world, train, camera shots and time-of-day colours
- `src/Skyline.jsx`: the 2D version shown while 3D loads or when WebGL is unavailable

To add a photo, put it in `public/photos/`, then set `src` (for example `/photos/crowd.jpg`) and `alt` in `src/content.js`.
