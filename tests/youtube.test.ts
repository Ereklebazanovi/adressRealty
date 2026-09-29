import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { youtubeEmbedUrl, youtubeIdOf } from "@/lib/youtube";

/* A broker pastes whatever the share button gave them; one id comes out. */

const ID = "dQw4w9WgXcQ";

describe("youtubeIdOf", () => {
  it("reads every link shape YouTube hands out", () => {
    for (const input of [
      ID,
      `https://www.youtube.com/watch?v=${ID}`,
      `https://youtube.com/watch?v=${ID}&t=42s`,
      `https://m.youtube.com/watch?v=${ID}`,
      `https://youtu.be/${ID}`,
      `https://youtu.be/${ID}?si=abcdef`,
      `youtu.be/${ID}`,
      `https://www.youtube.com/shorts/${ID}`,
      `https://www.youtube.com/embed/${ID}`,
      `https://www.youtube-nocookie.com/embed/${ID}`,
      `https://www.youtube.com/live/${ID}`,
      `  https://youtu.be/${ID}  `,
    ]) {
      assert.equal(youtubeIdOf(input), ID, input);
    }
  });

  it("answers empty for anything that is not a YouTube video", () => {
    for (const input of [
      "",
      "not a link",
      "https://vimeo.com/123456789",
      "https://drive.google.com/file/d/1abc/view",
      `https://evil.test/watch?v=${ID}`,
      "https://www.youtube.com/watch?v=short",
      "https://www.youtube.com/@adressrealty",
    ]) {
      assert.equal(youtubeIdOf(input), "", input);
    }
  });

  it("embeds from the no-cookie host", () => {
    assert.match(youtubeEmbedUrl(ID), /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
  });
});
