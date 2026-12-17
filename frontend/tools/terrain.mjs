// Convert Natural Earth SR_LR GeoTIFF and 10m coastline to a GPU data texture.
// Black = water. Land intensity encodes relief. No research data is derived from this layer.
import sharp from "sharp";
import { geoEquirectangular, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import { readFileSync, mkdirSync } from "node:fs";
const topo = JSON.parse(readFileSync("node_modules/world-atlas/land-10m.json"));
const w = 8192,
  h = w / 2;
const path = geoPath(
  geoEquirectangular()
    .scale(w / (2 * Math.PI))
    .translate([w / 2, h / 2]),
);
const d = path(feature(topo, topo.objects.land));
const svg =
  '<svg width="' +
  w +
  '" height="' +
  h +
  '" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%"/><path d="' +
  d +
  '" fill-rule="evenodd" fill="white"/></svg>';
const mask = await sharp(Buffer.from(svg)).greyscale().raw().toBuffer();
const data = await sharp(process.argv[2])
  .resize(w, h)
  .greyscale()
  .raw()
  .toBuffer();
for (let i = 0; i < mask.length; i++) mask[i] = 255 - mask[i];
let hist = new Int32Array(256);
for (let i = 0; i < data.length; i++) if (mask[i]) hist[data[i]]++;
let mid = hist.indexOf(Math.max(...hist));
console.log("relief mode", mid);
for (let i = 0; i < data.length; i++)
  data[i] = Math.round(
    (mask[i] / 255) * Math.min(255, Math.max(60, 147 + 1.75 * (data[i] - mid))),
  );
mkdirSync("public", { recursive: true });
for (const size of [w, w / 2])
  await sharp(data, { raw: { width: w, height: h, channels: 1 } })
    .resize(size)
    .webp({ quality: 92 })
    .toFile("public/terrain-" + size + ".webp");
