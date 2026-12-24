# hack::peel website

React site for hack::peel, a hackathon for high school students in Peel Region. Next event: May 2, 2027.

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
```

The page is a ride up the Hazel McCallion Line. Scrolling moves a three.js train through Event, About, History, FAQ and Sponsors. From Sponsors, at Brampton Gateway, a first-person bus trip leads to Join at The Woodlands S.S.

- `src/content.js`: event details, history, sponsors, links and FAQ
- `src/App.jsx`: section copy
- `src/line.js`: the 19 stations and cross streets, and where each section stops
- `src/glide.js`: scrolling that always lands on a stop
- `src/scene/`: the 3D world, train, bus, school, sky and camera
- `src/Skyline.jsx`: the 2D version shown while 3D loads or when WebGL is unavailable

Colours: indigo `#21164f`, marigold `#ffb81f`, coral `#ff6a55` and white. The page's are set at the top of `src/styles.css`. The logo keeps its own cyan.
