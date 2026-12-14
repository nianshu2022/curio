const { bundle } = require("@remotion/bundler"),
  {
    renderMedia,
    selectComposition,
    renderStill,
  } = require("@remotion/renderer"),
  path = require("path");
(async () => {
  const serveUrl = await bundle({
    entryPoint: path.resolve("film.jsx"),
    publicDir: path.resolve("assets"),
  });
  const options = {
    serveUrl,
    browserExecutable: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    chromiumOptions: { gl: "angle" },
  };
  const composition = await selectComposition({ ...options, id: "Curio" });
  if (process.argv[2]) {
    for (const t of process.argv.slice(2))
      await renderStill({
        ...options,
        composition,
        frame: Math.round(t * 60),
        scale: 0.35,
        output: "preview" + t + ".png",
      });
    return;
  }
  let last = -1;
  await renderMedia({
    ...options,
    composition,
    codec: "h264",
    crf: 15,
    outputLocation: "silent.mp4",
    jpegQuality: 96,
    concurrency: 5,
    onProgress: ({ progress }) => {
      let i = Math.floor(progress * 100);
      if (i !== last) {
        last = i;
        console.log(i, new Date());
      }
    },
  });
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
