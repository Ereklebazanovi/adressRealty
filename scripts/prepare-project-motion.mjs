import { spawn } from "node:child_process";
import { mkdir, stat, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";

/* Masters and two-pass logs stay in the supplied scratch directory. Explicit
 * bitrates keep the full films below GitHub and transfer budgets, while the
 * cut-free dusk aerial (149.25-155.75s), cropped below the source watermark,
 * keeps labels out of the short loop. */
const scratch = resolve(process.argv[2]);
const output = resolve("public/projects/tbilisi-boulevard");
await mkdir(output, { recursive: true });
const run = (args) => new Promise((done, fail) => {
  const process = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { windowsHide: true, stdio: "inherit" });
  process.on("error", fail);
  process.on("exit", (code) => code === 0 ? done() : fail(new Error(`ffmpeg exited ${code}`)));
});
const common = ["-c:v", "libx264", "-preset", "medium", "-profile:v", "high", "-pix_fmt", "yuv420p", "-threads", "4"];
const files = [];
async function film(source, name, width, bitrate, audio, budget) {
  const input = join(scratch, `${source}-source.mp4`);
  const log = join(scratch, name);
  const path = join(output, `${name}.mp4`);
  const video = ["-i", input, "-vf", `scale=${width}:-2`, ...common, "-b:v", `${bitrate}k`, "-maxrate", `${Math.round(bitrate * 1.3)}k`, "-bufsize", `${bitrate * 3}k`, "-passlogfile", log];
  await run([...video, "-pass", "1", "-an", "-f", "null", "NUL"]);
  await run([...video, "-pass", "2", "-c:a", "aac", "-b:a", `${audio}k`, "-movflags", "+faststart", path]);
  await measure(path, budget);
}
async function measure(path, budget) {
  const { size } = await stat(path);
  if (size > budget) throw new Error(`${path}: ${size} exceeds ${budget}`);
  files.push({ file: path.split(/[\\/]/).at(-1), bytes: size, budget });
  console.log(`${path}: ${size} bytes`);
}
if (process.argv[3] !== "--loops") await Promise.all([
  film("architecture", "architecture-v1", 1920, 1900, 128, 45_000_000),
  film("architecture", "architecture-small-v1", 1280, 1060, 96, 25_000_000),
  film("lifestyle", "lifestyle-v1", 1920, 2000, 128, 20_000_000),
  film("lifestyle", "lifestyle-small-v1", 1280, 1050, 96, 10_000_000),
]);
for (const [name, width, crf, maxrate, budget] of [["loop-v1", 1600, 22, 2800, 4_000_000], ["loop-small-v1", 960, 24, 1300, 1_500_000]]) {
  const path = join(output, `${name}.mp4`);
  await run(["-ss", "149.25", "-i", join(scratch, "architecture-source.mp4"), "-t", "6.5", "-vf", `crop=3200:1800:320:360,scale=${width}:-2`, ...common, "-crf", String(crf), "-maxrate", `${maxrate}k`, "-bufsize", `${maxrate * 2}k`, "-an", "-movflags", "+faststart", path]);
  await measure(path, budget);
}
for (const [source, time, name] of [["architecture", "149.25", "loop-poster-v1"], ["architecture", "12", "architecture-poster-v1"], ["lifestyle", "8", "lifestyle-poster-v1"]]) {
  const path = join(output, `${name}.jpg`);
  await run(["-ss", time, "-i", join(scratch, `${source}-source.mp4`), "-frames:v", "1", "-vf", `${name.startsWith("loop") ? "crop=3200:1800:320:360," : ""}scale=1600:-2`, "-q:v", "7", path]);
  await measure(path, 250_000);
}
await writeFile(join(scratch, "sizes.json"), JSON.stringify(files, null, 2));
