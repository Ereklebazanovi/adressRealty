// Loaded with `--import` by `npm test`; see `resolve.mjs` for why.
import { register } from "node:module";

register(new URL("./resolve.mjs", import.meta.url));
