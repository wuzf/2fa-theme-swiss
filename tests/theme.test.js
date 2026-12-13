import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Window } from "happy-dom";
import { mount } from "../src/theme.js";
import { hostAppearance } from "../src/hostAppearance.js";
import { createSyntheticSdk } from "../dev/synthetic-sdk.js";

function fixture(t, setup = () => {}) {
  const window = new Window({ url: "https://template.test/" });
  const root = window.document.createElement("div");
  window.document.body.append(root);
  const mock = createSyntheticSdk();
  setup(mock.state, mock);
  mock.emit();
  const controller = new window.AbortController();
  const app = mount({
    root,
    sdk: mock.sdk,
    appearance: { settings: {} },
    signal: controller.signal,
  });
  t.after(async () => {
    app.unmount();
    await window.happyDOM.abort();
  });
  const $ = (selector) => root.querySelector(selector);
  const opened = () =>
    mock.calls.filter((call) => call.method === "host.open").at(-1)?.value;
  return { window, root, mock, app, controller, $, opened };
}
const shown = (root) =>
  [...root.querySelectorAll(".sws-groups .sws-card")].map(
    (card) => card.dataset.account,
  );

test("lists only view.resultIds, grouped by service or flat", (t) => {
  const { root, mock } = fixture(t);
  assert.equal(root.querySelectorAll(".sws-group").length, 6);
  mock.sdk.view.setMode("flat");
  assert.equal(root.querySelectorAll(".sws-group").length, 1);
  assert.deepEqual(shown(root), mock.sdk.getSnapshot().library.view.resultIds);
  mock.sdk.view.setSort({ flatSort: "newest-first" });
  assert.deepEqual(shown(root), mock.sdk.getSnapshot().library.view.resultIds);
  assert.equal(shown(root)[0], "unicode");
});

test("searching goes through sdk.view and an empty result offers to clear it", (t) => {
  const { $, root, mock, window } = fixture(t);
  const search = $(".sws-search-input");
  search.value = "git";
  search.dispatchEvent(new window.Event("input"));
  assert.equal(mock.sdk.getSnapshot().library.view.query, "git");
  assert.deepEqual(shown(root), ["github"]);
  mock.sdk.view.setQuery("nothing here");
  assert.equal($(".sws-empty").hidden, false);
  assert.equal($(".sws-empty button").dataset.action, "clear");
  $(".sws-empty button").click();
  assert.equal(mock.sdk.getSnapshot().library.view.query, "");
  assert.equal($(".sws-empty").hidden, true);
});

test("copying hands the exact SDK ticket back and says what was copied", async (t) => {
  const { $, mock } = fixture(t);
  $('[data-account="github"] [data-action="next"]').click();
  assert.deepEqual(mock.calls.at(-1), {
    method: "otp.copy",
    value: { accountId: "github", slot: "next", value: "723021" },
  });
  await new Promise((resolve) => setTimeout(resolve));
  assert.equal($(".sws-notice").hidden, false);
  assert.match($(".sws-notice").textContent, /GitHub/);
});

test("each state shows its message and the host action that resolves it", (t) => {
  const cases = [
    [
      "loading",
      (s) => ((s.library.state = "loading"), (s.library.accounts = [])),
    ],
    ["empty", (s) => (s.library.accounts = [])],
    ["error", (s) => ((s.library.state = "error"), (s.library.accounts = []))],
    [
      "signed-out",
      (s) => ((s.session.state = "logged-out"), (s.library.accounts = [])),
    ],
  ];
  const expected = {
    loading: undefined,
    empty: ["host", "account-add"],
    error: ["refresh", ""],
    "signed-out": ["host", "login"],
  };
  for (const [name, setup] of cases) {
    const { $ } = fixture(t, setup);
    const action = $(".sws-empty button");
    assert.equal($(".sws-empty").hidden, false, name);
    assert.equal($(".sws-groups").hidden, true, name);
    assert.deepEqual(
      action.hidden ? undefined : [action.dataset.action, action.dataset.value],
      expected[name],
      name,
    );
    assert.equal($(".sws-search").hidden, name === "signed-out", name);
    assert.equal($(".sws-toolbar").hidden, name === "signed-out", name);
  }
});

test("signing out takes the search away without losing focus; signing in brings it back", (t) => {
  const { $, mock, window } = fixture(t);
  $(".sws-search-input").focus();
  mock.state.session.state = "logged-out";
  mock.emit();
  assert.equal($(".sws-search").hidden, true);
  assert.equal($(".sws-toolbar").hidden, true);
  assert.ok(window.document.activeElement === $('[data-action="route"]'));
  assert.equal($(".sws-empty button").dataset.value, "login");
  mock.state.session.state = "authenticated";
  mock.emit();
  assert.equal($(".sws-search").hidden, false);
  assert.equal($(".sws-toolbar").hidden, false);
  $('[data-action="route"]').click();
  assert.equal($(".sws-search").hidden, true);
});

test("status rows: unconfirmed session, offline queue, hidden accounts, update", (t) => {
  const { $, mock, opened } = fixture(t, (state) => {
    state.session.state = "unconfirmed";
    state.connectivity.onlineHint = false;
    state.queue.operations = [{ operationId: "q1", name: "GitHub" }];
    state.library.hidden = { count: 2, records: [] };
    state.host.updateAvailable = true;
  });
  const keys = [...$(".sws-states").children].map((row) => row.dataset.state);
  assert.deepEqual(keys, [
    "preview",
    "session",
    "offline",
    "hidden",
    "queue",
    "update",
  ]);
  assert.equal($('[data-state="offline"] span').textContent, "Offline");
  assert.equal($('[data-state="offline"] button').hidden, true);
  for (const [key, value] of [
    ["session", "login"],
    ["hidden", "hidden-accounts"],
    ["queue", "offline-queue"],
  ]) {
    $(`[data-state="${key}"] button`).click();
    assert.deepEqual(opened().request, { kind: value });
  }
  assert.ok($('.sws-menu-entry[data-value="logout"]'));
  $('[data-state="update"] button').click();
  assert.deepEqual(mock.calls.at(-1), {
    method: "lifecycle.requestReload",
    value: "update",
  });
});

test("the account menu works with the keyboard and host dialogs return focus", (t) => {
  const { $, window, opened } = fixture(t);
  const trigger = $('[data-account="google"] [data-action="menu"]');
  const key = (target, name) =>
    target.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: name, bubbles: true }),
    );
  trigger.focus();
  key(trigger, "ArrowDown");
  const menu = $('[data-account="google"] .sws-account-menu');
  assert.equal(menu.hidden, false);
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  assert.ok(window.document.activeElement === menu.firstElementChild);
  key(menu.firstElementChild, "End");
  assert.ok(window.document.activeElement === menu.lastElementChild);
  key(menu.lastElementChild, "Escape");
  assert.equal(menu.hidden, true);
  assert.ok(window.document.activeElement === trigger);
  $('[data-account="google"] [data-action="edit"]').click();
  assert.deepEqual(opened().request, {
    kind: "account-edit",
    account: { id: "google", generation: 1 },
  });
  assert.ok(opened().options.returnFocus === trigger);
});

test("the Manage page opens through the theme's own route and back", (t) => {
  const { $, window } = fixture(t);
  $('[data-action="route"]').click();
  assert.equal(window.location.hash, "#/theme/swiss-for-2fa/manage");
  assert.equal($(".sws-menu").closest(".sws-page").hidden, false);
  assert.ok(window.document.activeElement === $(".sws-page-title"));
  $('[data-action="route"]').click();
  assert.equal(window.location.hash, "#/theme/swiss-for-2fa/accounts");
  assert.equal($(".sws-menu").closest(".sws-page").hidden, true);
});

test("follows the host language and colours the host dialogs once per scheme", async (t) => {
  const { $, mock } = fixture(t);
  assert.equal($(".sws-theme").lang, "en");
  await mock.sdk.preferences.set({ language: "ja" });
  assert.equal($(".sws-theme").lang, "ja");
  assert.equal($('[data-action="route"]').textContent, "管理");
  assert.deepEqual(mock.appearances, [hostAppearance({}, false)]);
  await mock.sdk.preferences.set({ theme: "dark" });
  mock.emit();
  assert.deepEqual(mock.appearances, [
    hostAppearance({}, false),
    hostAppearance({}, true),
  ]);
});

test("unmounting, or aborting the signal, removes everything", (t) => {
  const { root, mock, controller, app } = fixture(t);
  assert.equal(mock.listeners, 1);
  controller.abort();
  assert.equal(root.children.length, 0);
  assert.equal(mock.listeners, 0);
  app.unmount();
});

test("the stylesheet palette matches src/hostAppearance.js", async () => {
  const css = await readFile(
    new URL("../src/styles/tokens.css", import.meta.url),
    "utf8",
  );
  const block = (selector) =>
    css.slice(css.indexOf(selector + " {")).split("}")[0];
  for (const [selector, dark] of [
    [".sws-theme", false],
    ['[data-theme="dark"] .sws-theme', true],
  ]) {
    const tokens = hostAppearance({}, dark);
    const variables = [
      ...block(selector).matchAll(/--sws-([\w-]+):\s*([^;]+);/g),
    ];
    let compared = 0;
    for (const [, name, value] of variables) {
      const key = name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
      if (typeof tokens[key] !== "string") continue;
      assert.equal(value.trim(), tokens[key], `${selector} --sws-${name}`);
      compared += 1;
    }
    assert.ok(compared >= 17, `${selector}: ${compared} colours compared`);
  }
});

test("the stylesheets keep the accessibility basics", async () => {
  const css = (
    await Promise.all(
      ["tokens.css", "theme.css"].map((file) =>
        readFile(new URL("../src/styles/" + file, import.meta.url), "utf8"),
      ),
    )
  ).join("\n");
  assert.match(css, /\.sws-theme \[hidden\] \{\s*display: none !important;/);
  assert.match(css, /\.sws-theme :focus-visible \{\s*outline:/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /--sws-touch: 44px;/);
  assert.match(css, /\.sws-names \{[^}]*min-width: 0;/);
  assert.match(css, /text-overflow: ellipsis;/);
  assert.match(
    css,
    /\.sws-theme \.sws-field \{[^}]*grid-template-columns: minmax\(0, 1fr\);/,
  );
  assert.match(css, /\.sws-theme \.sws-select \{[^}]*\n\s+width: 100%;/);
});
