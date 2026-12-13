import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Window } from "happy-dom";
import { mount } from "../src/theme.js";
import { hostAppearance } from "../src/hostAppearance.js";
import { createSyntheticSdk } from "../dev/synthetic-sdk.js";

function fixture(t, settings = {}) {
  const window = new Window({ url: "https://swiss.test/" });
  const root = window.document.createElement("div");
  window.document.body.append(root);
  const mock = createSyntheticSdk();
  mock.emit();
  const app = mount({
    root,
    sdk: mock.sdk,
    appearance: { settings },
  });
  t.after(async () => {
    app.unmount();
    await window.happyDOM.abort();
  });
  const $ = (selector) => root.querySelector(selector);
  return { window, root, mock, app, $ };
}

test("applies accent, numbers and density settings on mount and live update()", (t) => {
  const { $, root, app, mock } = fixture(t);
  const surface = $(".sws-theme");
  assert.equal(surface.dataset.accent, "braun");
  assert.equal(surface.dataset.numbers, "true");
  assert.equal(surface.dataset.density, "comfortable");
  assert.deepEqual(mock.appearances.at(-1), hostAppearance({}, false));
  assert.equal(hostAppearance({}, false).radius, 0);
  assert.equal(hostAppearance({}, false).controlRadius, 0);
  assert.equal(hostAppearance({}, false).shadow, null);

  // Cards carry sequential zero-padded index badges 01..06.
  const indices = [...root.querySelectorAll(".sws-groups .sws-index")].map(
    (node) => node.textContent,
  );
  assert.deepEqual(indices, ["01", "02", "03", "04", "05", "06"]);
  assert.equal($(".sws-index").hidden, false);

  // Live update toggles numbers off, switches accent to cobalt and compact density.
  app.update({
    settings: { accent: "cobalt", numbers: false, density: "compact" },
  });
  assert.equal(surface.dataset.accent, "cobalt");
  assert.equal(surface.dataset.numbers, "false");
  assert.equal(surface.dataset.density, "compact");
  assert.equal($(".sws-index").hidden, true);
  assert.deepEqual(
    mock.appearances.at(-1),
    hostAppearance({ accent: "cobalt" }, false),
  );

  // Switch to pure ink and re-enable numbers.
  app.update({
    settings: { accent: "ink", numbers: true, density: "comfortable" },
  });
  assert.equal(surface.dataset.accent, "ink");
  assert.equal(surface.dataset.numbers, "true");
  assert.equal($(".sws-index").hidden, false);
  assert.deepEqual(
    mock.appearances.at(-1),
    hostAppearance({ accent: "ink" }, false),
  );
});

test("typographic index strip filters services, updates ordinals and masthead badge", (t) => {
  const { $, root, mock } = fixture(t);
  assert.equal($(".sws-total-badge").textContent, "[06]");
  const stripItems = [...root.querySelectorAll(".sws-strip-item")];
  assert.equal(stripItems.length, 7);
  assert.equal(stripItems[0].getAttribute("aria-current"), "true");
  assert.equal(
    stripItems[0].querySelector(".sws-strip-count").textContent,
    "[06]",
  );

  const githubBtn = root.querySelector('.sws-strip-item[data-value="GitHub"]');
  githubBtn.click();
  assert.equal(mock.sdk.getSnapshot().library.view.serviceFilter, "GitHub");
  assert.equal(githubBtn.getAttribute("aria-current"), "true");
  assert.deepEqual(
    [...root.querySelectorAll(".sws-groups .sws-index")].map(
      (n) => n.textContent,
    ),
    ["01"],
  );

  assert.equal($(".sws-header [data-value=account-add]"), null);
});

test("stylesheets contain zero url(...) references and use 1px seamless matrix", async () => {
  for (const file of ["tokens.css", "theme.css"]) {
    const css = await readFile(
      new URL("../src/styles/" + file, import.meta.url),
      "utf8",
    );
    assert.doesNotMatch(css, /url\s*\(/i, file);
  }
  const themeCss = await readFile(
    new URL("../src/styles/theme.css", import.meta.url),
    "utf8",
  );
  assert.match(themeCss, /\.sws-theme \.sws-list \{[^}]*padding: 1px 0 0 1px;/);
  assert.match(
    themeCss,
    /\.sws-theme \.sws-card \{[^}]*margin: -1px 0 0 -1px;/,
  );
  assert.match(
    themeCss,
    /\.sws-theme \.sws-card \{[^}]*border: 1px solid var\(--sws-line\);/,
  );
});
