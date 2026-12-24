# hack::peel website

React site for hack::peel, a hackathon for high school students in Peel Region. Next event: May 2, 2027.

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
```

The page is a ride up the Hazel McCallion Line. Scrolling moves a three.js train through six sections: Event, About, History, FAQ, Sponsors and Join.

- `src/content.js`: event details, history, sponsors, links and FAQ
- `src/App.jsx`: section copy
- `src/line.js`: the 19 stations and cross streets and the six that hold a section
- `src/scene/`: the 3D world, train, sky and camera shots
- `src/Skyline.jsx`: the 2D version shown while 3D loads or when WebGL is unavailable

Colours come from the logo: navy `#0b1f3a`, cyan `#00d9ff` and white. They are set at the top of `src/styles.css`.
