import { buildMenu, labelOverrides } from "./menu.js";
import { themeText, hostText } from "./i18n.js";
import { hostAppearance } from "./hostAppearance.js";
import { iconFor, labelButton, setAvatar, setCode } from "./visuals.js";

/* Swiss Grid (swiss-for-2fa): International Typographic Style & Dieter Rams
   Braun minimalist frontend for 2FA with 1px architectural hairline matrix,
   square corners, typographic service strip and
   tabular index badges. */

const accountMenu = [
  ["qr", "cardMenuQRCode"],
  ["uri", "cardMenuCopyURI"],
  ["link", "cardMenuCopyLink"],
  ["edit", "cardMenuEdit"],
  ["delete", "cardMenuDelete"],
];
const modes = [
  ["grouped", "viewModeGrouped"],
  ["flat", "viewModeFlat"],
];
const sorts = [
  ["oldest-first", "sortOldestFirst"],
  ["newest-first", "sortNewestFirst"],
  ["name-asc", "sortServiceNameAsc"],
  ["name-desc", "sortServiceNameDesc"],
  ["account-asc", "sortAccountNameAsc"],
  ["account-desc", "sortAccountNameDesc"],
];
const groupSorts = [
  ["name-asc", "groupSortNameAsc"],
  ["name-desc", "groupSortNameDesc"],
];
const actions = {
  login: ["host", "login", "loginSubmitBtn"],
  retry: ["refresh", "", "retry"],
  add: ["host", "account-add", "emptyAddBtn"],
  clear: ["clear", "", "searchClearAriaLabel"],
  hidden: ["host", "hidden-accounts", "pageHiddenAccounts"],
  queue: ["host", "offline-queue", "offlineQueueView"],
  queueRetry: ["host", "offline-queue-status-retry", "restoreRefresh"],
  update: ["reload", "update", "update"],
};
const reasons = {
  "authentication-required": "loginSubmitBtn",
  "write-busy-reclick": "coreHotpWriteBusy",
  offline: "coreHotpCopyOffline",
  "clipboard-failed": "copyFailed",
  "reservation-rejected": "coreHotpRejected",
  "operation-pending-account-changed": "coreHotpAccountChangedPending",
  "counter-limit": "coreHotpLimit",
  "reconciliation-failed": "coreHotpReconcileFailed",
  "not-ready": "coreCodeUpdating",
  "stale-target": "coreCodeUpdating",
  expired: "coreCodeUpdating",
  "clock-changed": "coreCodeUpdating",
};
const hotpStates = {
  pending: "coreHotpStatePending",
  confirmed: "coreHotpStateConfirmed",
  rejected: "coreHotpStateRejected",
  copied: "coreHotpStateCopied",
  failed: "coreHotpStateFailed",
};
const validAccents = new Set(["braun", "cobalt", "ink"]);

function resolved(operation) {
  if (
    operation.status !== "settled" ||
    operation.clipboard !== "copied" ||
    operation.reservation !== "confirmed" ||
    (operation.reason === "local-refresh-failed" &&
      operation.reconciliation !== "succeeded")
  )
    return false;
  return (
    (operation.localCommit === "committed" &&
      operation.recovery === "none" &&
      ["not-needed", "succeeded"].includes(operation.reconciliation)) ||
    (operation.reconciliation === "succeeded" &&
      operation.recovery === "reconciled")
  );
}

const padIndex = (num) => String(num).padStart(2, "0");

let sequence = 0;

export function mount({ root, sdk, appearance = {}, signal }) {
  if (!root || !sdk || signal?.aborted) return { update() {}, unmount() {} };
  const document = root.ownerDocument;
  const icon = (name) => iconFor(document, name);
  const window = document.defaultView;
  const route = "#/theme/swiss-for-2fa/";
  const events = new window.AbortController();
  const listen = (target, type, handler) =>
    target.addEventListener(type, handler, { signal: events.signal });
  let live = true;
  let snapshot = sdk.getSnapshot();
  let settings = {};
  let lang = "en";
  let openMenu = null;
  let lastMenu = "";
  let lastAppearance = "";
  let noticeTimer = null;
  let noticeGeneration = 0;
  const cards = new Map();
  const sections = new Map();
  const stripItems = new Map();
  const stateRows = new Map();
  const operationRows = new Map();
  const menuGroups = new Map();
  const menuEntries = new Map();
  const text = (key, params) => themeText(lang, key, params);
  const t = (key, params) => hostText(sdk, key, params);

  function h(tag, attributes = {}, ...children) {
    const [name, ...classes] = tag.split(".");
    const node = document.createElement(name);
    if (classes.length) node.className = classes.join(" ");
    for (const [key, value] of Object.entries(attributes))
      if (/^(data-|aria-|role$)/.test(key)) node.setAttribute(key, value);
      else node[key] = value;
    node.append(...children);
    return node;
  }
  const button = (classes, action, value = "", ...children) =>
    h(
      "button." + classes,
      { type: "button", "data-action": action, "data-value": value },
      ...children,
    );
  function setText(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }
  function syncChildren(parent, nodes) {
    nodes.forEach((node, index) => {
      if (parent.children[index] !== node)
        parent.insertBefore(node, parent.children[index] || null);
    });
    while (parent.children.length > nodes.length)
      parent.lastElementChild.remove();
  }
  function keepFocus(node) {
    if (!snapshot.host.dialogOpen && node.contains(document.activeElement))
      manage.focus({ preventScroll: true });
  }
  function setAction(node, [action = "", value = "", labelKey] = []) {
    if (!action) keepFocus(node);
    node.hidden = !action;
    Object.assign(node.dataset, { action, value });
    setText(node, labelKey ? t(labelKey) : "");
  }
  const translate = (choices) => choices.map(([id, key]) => [id, t(key)]);
  function field(setting) {
    const title = h("span.sws-field-label");
    const input = h("select.sws-select", { "data-setting": setting });
    return { title, input, label: h("label.sws-field", {}, title, input) };
  }
  function fillField(control, title, choices, value) {
    setText(control.title, title);
    const signature = JSON.stringify(choices);
    if (control.input.dataset.choices !== signature) {
      control.input.replaceChildren(
        ...choices.map(([id, label]) =>
          h("option", { value: id, textContent: label }),
        ),
      );
      control.input.dataset.choices = signature;
    }
    if (control.input.value !== value) control.input.value = value;
  }

  // ---- Grid-Ruled Architectural Masthead ----
  const totalBadge = h("span.sws-total-badge");
  const brandCell = h(
    "div.sws-brand-cell",
    {},
    h("span.sws-brand-mark", { "aria-hidden": "true" }),
    h("h1.sws-brand", { textContent: "2FA" }),
    totalBadge,
  );
  const search = h("input.sws-search-input", {
    type: "search",
    autocomplete: "off",
    spellcheck: false,
    "data-lpignore": "true",
    "data-1p-ignore": "true",
    "data-bwignore": "true",
  });
  const clear = button("sws-icon-button.sws-search-clear", "clear", "", "×");
  const searchForm = h("form.sws-search", { role: "search" }, search, clear);
  const manage = button("sws-button.sws-manage-cell", "route");
  const header = h(
    "header.sws-header",
    {},
    h("div.sws-header-grid", {}, brandCell, searchForm, manage),
  );

  searchForm.prepend(icon("search"));
  clear.replaceChildren(icon("x"));
  const notice = h("p.sws-notice", { role: "status", hidden: true });
  const states = h("section.sws-states");
  const operationsTitle = h("h2.sws-panel-title");
  const operations = h("section.sws-panel.sws-operations");

  // Horizontal Typographic Index Strip
  const indexStrip = h("nav.sws-index-strip");

  const service = field("service");
  service.label.classList.add("sws-field-service");
  const mode = field("mode");
  const sort = field("sort");
  const groupSort = field("groupSort");
  const optionsLabel = h("span.sws-options-label");
  const optionsButton = h(
    "summary.sws-options",
    {},
    icon("arrow-up-down"),
    optionsLabel,
  );
  const fields = h(
    "div.sws-fields",
    {},
    mode.label,
    sort.label,
    groupSort.label,
  );
  const toolbar = h("details.sws-toolbar", {}, optionsButton, fields);
  function dismissOptions(event) {
    if (toolbar.open && !toolbar.contains(event.target)) toolbar.open = false;
  }
  listen(document, "pointerdown", dismissOptions);
  listen(document, "focusin", dismissOptions);
  listen(toolbar, "keydown", (event) => {
    if (event.key === "Escape" && toolbar.open && !event.isComposing) {
      toolbar.open = false;
      optionsButton.focus();
      event.preventDefault();
    }
  });
  const viewButtons = modes.map(([value]) => button("sws-view", "view", value));
  const switcher = h("div.sws-switcher", { role: "group" }, ...viewButtons);
  mode.label.hidden = true;
  const accountsTitle = h("h2.sws-sr-only", { tabIndex: -1 });
  const found = h("p.sws-found");
  const emptyTitle = h("h3.sws-empty-title");
  const emptyText = h("p");
  const emptyAction = button("sws-button.is-primary", "refresh");
  const empty = h("div.sws-empty", {}, emptyTitle, emptyText, emptyAction);
  const groupList = h("div.sws-groups");
  const accountsPage = h(
    "section.sws-page",
    {},
    accountsTitle,
    h("div.sws-navigation", {}, indexStrip, service.label, switcher, toolbar),
    found,
    empty,
    groupList,
  );

  const manageTitle = h("h2.sws-page-title", { tabIndex: -1 });
  const menu = h("div.sws-menu");
  const scheme = button("sws-menu-entry", "scheme");
  const managePage = h("section.sws-page", { hidden: true }, manageTitle, menu);

  const version = h("span.sws-version");
  const external = { target: "_blank", rel: "noopener noreferrer" };
  const update = h("a.sws-link.sws-update", external);
  const links = [
    ["documentation", "pageDocumentation", "book-open"],
    ["extension", "pageBrowserExtension", "puzzle"],
    ["feedback", "pageFeedback", "message-square"],
    ["source", "aboutSourceCode", "code-xml"],
  ].map(([key, labelKey, glyph]) => ({
    key,
    labelKey,
    glyph,
    node:
      key === "extension"
        ? button("sws-link", "host", key)
        : h("a.sws-link", external),
  }));
  const footer = h(
    "footer.sws-footer",
    {},
    h("nav.sws-footer-links", {}, ...links.map((link) => link.node)),
    h("div.sws-footer-head", {}, version, update),
  );
  const main = h(
    "main.sws-main",
    {},
    notice,
    states,
    operations,
    accountsPage,
    managePage,
  );
  const surface = h("div.sws-theme", {}, header, main, footer);
  root.append(surface);

  // Clear the animation after it settles, without forcing layout on each card.
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  function finishCodeAnimation({ target }) {
    if (target.classList.contains("sws-code-value")) {
      target.classList.remove("is-new");
    }
  }
  listen(surface, "animationend", finishCodeAnimation);
  listen(surface, "animationcancel", finishCodeAnimation);

  const account = (id) =>
    snapshot.library.accounts.find((item) => item.ref.id === id);

  // ---- Messages and command results ----
  function say(message, kind = "info") {
    window.clearTimeout(noticeTimer);
    setText(notice, message);
    notice.dataset.kind = kind;
    notice.hidden = !message;
    if (message)
      noticeTimer = window.setTimeout(
        () => (notice.hidden = true),
        kind === "error" ? 8000 : 4000,
      );
  }
  function explain(reason) {
    if (reasons[reason]) return t(reasons[reason]);
    return text(/unavailable/.test(reason) ? "unavailable" : "failed");
  }
  function facts(operation) {
    const state = (value) => t(hotpStates[value] || "coreHotpStateUnknown");
    let attention = t("coreHotpReconcile");
    if (operation.reconciliation === "running") attention = text("waiting");
    else if (
      operation.reconciliation === "failed" ||
      operation.recovery === "retry-reconcile"
    )
      attention = t("coreHotpReconcileFailed");
    else if (
      operation.clipboard === "failed" &&
      operation.reservation === "confirmed"
    )
      attention = t("coreHotpCopyFailedAdvanced");
    else if (resolved(operation)) attention = "";
    return [
      t("coreHotpClipboardState", { state: state(operation.clipboard) }),
      t("coreHotpReservationState", { state: state(operation.reservation) }),
      attention,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  function observe(promise, success = "", operationId = null) {
    const session = snapshot.epochs.session;
    const generation = ++noticeGeneration;
    Promise.resolve(promise).then(
      (result) => {
        if (
          !live ||
          generation !== noticeGeneration ||
          snapshot.epochs.session !== session ||
          /invalidated/.test(result?.reason)
        )
          return;
        const checked = snapshot.host.operations?.find(
          (operation) => operation.operationId === operationId,
        );
        const kind = (done) => (done ? "info" : "error");
        if (checked && result?.status === "committed")
          say(facts(checked), kind(resolved(checked)));
        else if (result?.reservation && result.reservation !== "not-attempted")
          say(facts(result), kind(resolved(result)));
        else if (result?.clipboard === "copied") say(success);
        else if (result?.clipboard) say(explain(result.reason), "error");
        else if (["rejected", "unknown"].includes(result?.status))
          say(explain(result.reason), "error");
        else if (success && ["committed", "loaded"].includes(result?.status))
          say(success);
      },
      () => live && say(text("failed"), "error"),
    );
  }
  function host(request, trigger) {
    closeMenu(false);
    const stable = [header, managePage, footer].some((part) =>
      part.contains(trigger),
    );
    const card = cards.get(trigger.closest("[data-account]")?.dataset.account);
    const returnFocus = card?.trigger || (stable ? trigger : manage);
    const flow = sdk.host.open(request, { returnFocus });
    if (flow.status === "rejected") return say(explain(flow.reason), "error");
    observe(flow.closed);
    flow.closed.then(() => {
      const active = document.activeElement;
      if (
        live &&
        !snapshot.host.dialogOpen &&
        (!active || active === document.body)
      )
        (managePage.hidden ? accountsTitle : manageTitle).focus();
    });
  }
  function copy(id, slot) {
    const read = sdk.otp.readCopyTarget(id, slot);
    if (read.status !== "ready") return say(explain(read.reason), "error");
    const card = cards.get(id);
    if (card) {
      card.code.classList.remove("is-new");
      setCode(slot === "next" ? card.nextValue : card.code, read.target.value);
    }
    const name = account(id)?.service.label || "";
    const key = slot === "next" ? "coreCopiedNextService" : "coreCopiedService";
    observe(sdk.otp.copy(read.target), t(key, { name }));
  }

  // ---- Horizontal Typographic Index Strip ----
  function renderIndexStrip() {
    const signedOut = snapshot.session.state === "logged-out";
    if (signedOut) keepFocus(indexStrip);
    indexStrip.hidden = signedOut;
    totalBadge.hidden = signedOut;
    if (signedOut) return;
    const { view } = snapshot.library;
    setText(totalBadge, `[${padIndex(view.total)}]`);
    indexStrip.setAttribute("aria-label", t("appearanceServiceNavigation"));
    const activeFilter = view.serviceFilter || "";
    const entries = [
      { key: "", label: text("all"), count: view.total },
      ...view.services.map((item) => ({
        key: item.groupId,
        label: item.label,
        count: item.count,
      })),
    ];
    const shownKeys = new Set(entries.map((entry) => entry.key));
    for (const [key, item] of stripItems) {
      if (!shownKeys.has(key)) {
        keepFocus(item.node);
        stripItems.delete(key);
      }
    }
    const nodes = entries.map(({ key, label, count }) => {
      let item = stripItems.get(key);
      if (!item) {
        const nameNode = h("span.sws-strip-name");
        const countNode = h("span.sws-strip-count");
        const node = button(
          "sws-strip-item",
          "filter",
          key,
          nameNode,
          countNode,
        );
        stripItems.set(key, (item = { node, nameNode, countNode }));
      }
      setText(item.nameNode, label);
      setText(item.countNode, `[${padIndex(count)}]`);
      const active = activeFilter === key;
      item.node.classList.toggle("is-active", active);
      if (active) item.node.setAttribute("aria-current", "true");
      else item.node.removeAttribute("aria-current");
      return item.node;
    });
    syncChildren(indexStrip, nodes);
  }

  // ---- Account cards ----
  function createCard(id) {
    const card = {
      index: h("span.sws-index", { "aria-hidden": "true" }),
      icon: h("span.sws-avatar", { "aria-hidden": "true" }),
      service: h("h3.sws-service"),
      label: h("p.sws-account"),
      trigger: button(
        "sws-icon-button.sws-menu-trigger",
        "menu",
        "",
        icon("ellipsis"),
      ),
      actions: h("div.sws-account-menu", { id: "sws-menu-" + ++sequence }),
      items: accountMenu.map(([action]) =>
        button(
          "sws-menu-item" + (action === "delete" ? ".is-danger" : ""),
          action,
        ),
      ),
      code: h("span.sws-code-value"),
      nextLabel: h("span.sws-next-label"),
      nextValue: h("span.sws-next-value"),
      time: h("span.sws-time"),
      fill: h("span.sws-progress-fill"),
      status: h("p.sws-code-status"),
      account: null,
      previous: "",
    };
    card.actions.hidden = true;
    card.actions.append(...card.items);
    card.trigger.setAttribute("aria-expanded", "false");
    card.trigger.setAttribute("aria-controls", card.actions.id);
    card.copyButton = button("sws-code", "copy", "", card.code, icon("copy"));
    card.next = button(
      "sws-next",
      "next",
      "",
      icon("arrow-right"),
      card.nextLabel,
      card.nextValue,
    );
    card.progress = h("div.sws-progress", { "aria-hidden": "true" }, card.fill);
    card.node = h(
      "article.sws-card",
      { "data-account": id },
      h(
        "div.sws-card-head",
        {},
        card.index,
        card.icon,
        h("div.sws-names", {}, card.service, card.label),
        card.trigger,
        card.actions,
      ),
      card.copyButton,
      h("div.sws-card-meta", {}, card.next, card.time),
      card.progress,
      card.status,
    );
    return card;
  }
  function updateCard(card, item, animate) {
    const name = item.service.label;
    card.account = item;
    card.node.dataset.type = item.type;
    card.node.dataset.digits = String(item.digits);
    card.index.hidden = settings.numbers === false;
    setText(card.service, name);
    setText(card.label, item.accountLabel);
    card.service.title = name;
    card.label.title = item.accountLabel;
    card.label.hidden = !item.accountLabel;
    setAvatar(card.icon, item.service);
    card.trigger.setAttribute(
      "aria-label",
      `${t("cardMenuTriggerTitle")} · ${name} ${item.accountLabel}`,
    );
    card.trigger.title = card.trigger.getAttribute("aria-label");
    card.items.forEach((entry, index) =>
      setText(entry, t(accountMenu[index][1])),
    );
    const value = item.otp.current?.value || "······";
    if (card.previous && card.previous !== value) {
      card.code.classList.toggle("is-new", animate && card.code.isConnected);
    }
    card.previous = value;
    setCode(card.code, value);
    const availability = item.otp.current?.copyAvailability;
    card.copyButton.disabled = availability !== "ready";
    card.copyButton.setAttribute(
      "aria-label",
      `${t("copyOtpBtnAriaLabel")} · ${name} ${item.accountLabel}`,
    );
    card.next.hidden = card.progress.hidden = item.type === "HOTP";
    card.next.disabled = item.otp.next?.copyAvailability !== "ready";
    card.next.setAttribute(
      "aria-label",
      `${t("copyNextOtpBtnTitle")} · ${name} ${item.accountLabel}`,
    );
    card.copyButton.title = t("copyOtpBtnAriaLabel");
    card.next.title = t("copyNextOtpBtnTitle");
    setText(card.nextLabel, text("next"));
    setCode(card.nextValue, item.otp.next?.value || "······");
    const operation = item.otp.operation;
    const status =
      operation && !resolved(operation)
        ? facts(operation)
        : availability === "offline"
          ? t("coreHotpCopyOffline")
          : availability === "ready"
            ? ""
            : text("waiting");
    setText(card.status, status);
    card.status.hidden = !status;
  }
  function renderTime() {
    const now = sdk.clock.now();
    for (const card of cards.values()) {
      const item = card.account;
      if (item.type === "HOTP") {
        card.node.dataset.expiring = "false";
        setText(card.time, `${t("transferCounter")} ${item.counter}`);
        continue;
      }
      const until = item.otp.current?.validUntil;
      const seconds =
        typeof now === "number" && until
          ? Math.max(0, Math.ceil((until - now) / 1000))
          : null;
      setText(
        card.time,
        seconds === null ? text("waiting") : text("secondsLeft", { seconds }),
      );
      card.node.dataset.expiring = String(seconds !== null && seconds <= 5);
      const share = seconds === null ? 0 : Math.min(1, seconds / item.period);
      card.fill.style.transform = `scaleX(${share})`;
      if (seconds === 0) card.copyButton.disabled = true;
    }
  }
  function renderAccounts() {
    const { accounts, view } = snapshot.library;
    const animate =
      surface.dataset.otpAnimation !== "none" &&
      surface.dataset.reducedMotion !== "true" &&
      !reducedMotion?.matches;
    const ids = new Set(accounts.map((item) => item.ref.id));
    for (const [id, card] of cards)
      if (!ids.has(id)) {
        if (openMenu === card) closeMenu(false);
        keepFocus(card.node);
        cards.delete(id);
      }
    for (const item of accounts) {
      let card = cards.get(item.ref.id);
      if (!card) cards.set(item.ref.id, (card = createCard(item.ref.id)));
      if (
        openMenu === card &&
        card.account.ref.generation !== item.ref.generation
      )
        closeMenu(false);
      updateCard(card, item, animate);
    }
    const groups =
      view.mode === "grouped" && view.groups.length
        ? view.groups
        : [{ groupId: "", label: "", ids: view.resultIds }];
    let ordinal = 0;
    const nodes = groups.map(({ groupId, label, ids }) => {
      let section = sections.get(groupId);
      if (!section) {
        const title = h("h3.sws-group-title");
        const list = h("div.sws-list");
        section = {
          title,
          list,
          node: h("section.sws-group", {}, title, list),
        };
        sections.set(groupId, section);
      }
      setText(section.title, label);
      section.title.hidden = !label;
      const groupCards = ids
        .map((id) => {
          const card = cards.get(id);
          if (!card) return null;
          setText(card.index, padIndex(++ordinal));
          return card.node;
        })
        .filter(Boolean);
      syncChildren(section.list, groupCards);
      return section.node;
    });
    syncChildren(groupList, nodes);
    for (const id of sections.keys())
      if (!groups.some((group) => group.groupId === id)) sections.delete(id);
    const { library, session } = snapshot;
    const filtered = Boolean(view.query || view.serviceFilter);
    const failure = t(library.errorKey || "coreConnectionFailed");
    let block = null;
    if (session.state === "logged-out")
      block = [text("signedOut"), "", actions.login];
    else if (library.state === "loading") block = [t("loadingSecrets"), ""];
    else if (library.state === "error")
      block = [t("coreReadTitle"), failure, actions.retry];
    else if (!view.found && filtered)
      block = [t("searchNoMatch"), t("searchNoMatchDesc"), actions.clear];
    else if (!view.found)
      block = [t("emptyTitle"), t("emptyDesc"), actions.add];
    empty.hidden = !block;
    groupList.hidden = found.hidden = Boolean(block);
    found.hidden ||= !filtered;
    const counts = { found: view.found, total: view.total };
    setText(found, t("searchFoundCount", counts));
    setText(emptyTitle, block?.[0] || "");
    setText(emptyText, block?.[1] || "");
    emptyText.hidden = !block?.[1];
    setAction(emptyAction, block?.[2]);
    renderTime();
  }

  // ---- Status rows ----
  function renderStates() {
    const { library, queue, session, clock } = snapshot;
    const changes = queue.operations?.length || 0;
    const hidden = library.hidden.count;
    const failure = t(library.errorKey || "coreConnectionFailed");
    const rows = [];
    const add = (...row) => rows.push(row);
    if (sdk.identity?.mode === "preview") add("preview", text("preview"));
    if (session.state === "unconfirmed")
      add("session", text("unconfirmed"), actions.login);
    if (!snapshot.connectivity.onlineHint) add("offline", text("offline"));
    if (library.source === "local" && library.refreshState === "idle")
      add("local", text("localCopy"));
    if (library.refreshState === "error" && library.state !== "error")
      add("refresh-error", failure, actions.retry);
    if (clock.status === "local") add("clock", t("clockWarningText"));
    if (hidden) {
      const message = t("coreInvalidRecordsHidden", { count: hidden });
      add("hidden", message, actions.hidden);
    }
    if (changes) {
      const count = t("offlineQueueCount", { count: changes });
      const message = queue.authRequired
        ? t("offlineQueueAwaitingLogin")
        : count;
      add("queue", message, actions.queue);
    }
    if (queue.unavailable)
      add("queue-error", t("offlineQueueUnavailable"), actions.queueRetry);
    if (snapshot.host.updateAvailable || snapshot.host.versionMismatch)
      add("update", text("updateReady"), actions.update);
    for (const [key, row] of stateRows)
      if (!rows.some(([shown]) => shown === key)) {
        keepFocus(row.node);
        stateRows.delete(key);
      }
    const nodes = rows.map(([key, message, action]) => {
      let row = stateRows.get(key);
      if (!row) {
        const words = h("span");
        const control = button("sws-button", "");
        const node = h("div.sws-state", { "data-state": key }, words, control);
        stateRows.set(key, (row = { words, control, node }));
      }
      setText(row.words, message);
      setAction(row.control, action);
      return row.node;
    });
    syncChildren(states, nodes);
    states.hidden = rows.length === 0;
  }

  function renderOperations() {
    const records = (snapshot.host.operations || []).filter(
      (operation) => operation.type === "hotp" && !resolved(operation),
    );
    if (!records.length) keepFocus(operations);
    operations.hidden = records.length === 0;
    setText(operationsTitle, t("coreHotpOperationTitle"));
    const nodes = records.map((operation) => {
      const id = operation.operationId;
      let row = operationRows.get(id);
      if (!row) {
        const name = h("strong");
        const words = h("span");
        const check = button("sws-button", "reconcile", id);
        const recover = button("sws-button", "reload", "recovery");
        row = { name, words, check, recover };
        row.node = h("div.sws-row", {}, name, words, check, recover);
        operationRows.set(id, row);
      }
      const name = account(String(operation.accountId))?.service.label;
      setText(row.name, name || "HOTP");
      setText(row.words, facts(operation));
      setText(row.check, t("coreHotpReconcile"));
      row.check.disabled = operation.reconciliation === "running";
      setText(row.recover, t("coreHotpRecoveryReload"));
      row.recover.hidden = operation.recovery !== "reload-required";
      return row.node;
    });
    for (const id of operationRows.keys())
      if (!records.some((operation) => operation.operationId === id))
        operationRows.delete(id);
    syncChildren(operations, [operationsTitle, ...nodes]);
  }

  // ---- Management page ----
  function renderMenu() {
    const groups = buildMenu(sdk.host.listActions(), {
      session: snapshot.session.state,
      installAvailable: snapshot.host.installAvailable,
    });
    const dark = snapshot.preferences.resolvedTheme === "dark";
    const signature = JSON.stringify([lang, dark, groups]);
    if (signature === lastMenu) return;
    lastMenu = signature;
    setText(scheme, t(dark ? "themeLight" : "themeDark"));
    const nodes = groups
      .filter(({ entries }) => entries.length)
      .map(({ group, entries }) => {
        let section = menuGroups.get(group);
        if (!section) {
          const title = h("h3.sws-menu-title");
          const list = h("div.sws-menu-list");
          section = {
            title,
            list,
            node: h("section.sws-menu-group", {}, title, list),
          };
          menuGroups.set(group, section);
        }
        setText(
          section.title,
          text("group" + group[0].toUpperCase() + group.slice(1)),
        );
        syncChildren(section.list, entries.map(menuEntry));
        return section.node;
      });
    const shown = new Set(
      groups.flatMap(({ entries }) => entries.map((entry) => entry.actionId)),
    );
    for (const [id, entry] of menuEntries)
      if (!shown.has(id)) {
        keepFocus(entry.node);
        menuEntries.delete(id);
      }
    syncChildren(menu, nodes);
  }
  function menuEntry(action) {
    if (action.actionId === "scheme") return scheme;
    let entry = menuEntries.get(action.actionId);
    if (!entry) {
      const label = h("span");
      const reason = h("small.sws-reason");
      const node = button(
        "sws-menu-entry",
        "host",
        action.actionId,
        label,
        reason,
      );
      menuEntries.set(action.actionId, (entry = { node, label, reason }));
    }
    setText(entry.label, t(labelOverrides[action.actionId] || action.labelKey));
    entry.node.disabled = !action.enabled;
    setText(entry.reason, action.enabled ? "" : explain(action.reason));
    entry.reason.hidden = action.enabled;
    return entry.node;
  }

  function renderAbout() {
    const about = snapshot.host.about;
    footer.hidden = !about;
    if (!about) return;
    setText(version, `2FA v${about.version}`);
    update.hidden = !(about.latestVersion && about.links.releases);
    if (!update.hidden) {
      update.href = about.links.releases;
      const newer = { version: `v${about.latestVersion}` };
      labelButton(
        update,
        "circle-arrow-up",
        t("versionUpdateAvailable", newer),
      );
    }
    const extension = sdk.host
      .listActions()
      .find((action) => action.actionId === "extension");
    for (const { key, labelKey, glyph, node } of links) {
      labelButton(node, glyph, t(labelKey));
      if (key === "extension") {
        node.hidden = !extension;
        node.disabled = !extension?.enabled;
        if (node.disabled && extension) node.title = explain(extension.reason);
      } else {
        node.hidden = !about.links[key];
        if (about.links[key]) node.href = about.links[key];
      }
    }
  }

  function renderToolbar() {
    const { view } = snapshot.library;
    const flat = view.mode === "flat";
    search.placeholder = t("searchInputPlaceholder");
    search.setAttribute("aria-label", t("searchInputAriaLabel"));
    clear.setAttribute("aria-label", t("searchClearAriaLabel"));
    clear.title = t("searchClearAriaLabel");
    if (document.activeElement !== search) search.value = view.query;
    if (!view.query && document.activeElement === clear) search.focus();
    clear.hidden = !view.query;
    if (snapshot.session.state === "logged-out") keepFocus(toolbar);
    toolbar.hidden = snapshot.session.state === "logged-out";
    if (toolbar.hidden || snapshot.host.dialogOpen) toolbar.open = false;
    setText(optionsLabel, t(flat ? "sortModeFlatLabel" : "sortModeLabel"));
    optionsButton.setAttribute("aria-label", optionsLabel.textContent);
    optionsButton.title =
      optionsLabel.textContent +
      " · " +
      t(flat ? "sortModeFlatLabel" : "sortModeLabel");
    syncSearch();
    service.label.hidden =
      toolbar.hidden || (view.services.length < 2 && !view.serviceFilter);
    const services = view.services.map((item) => [
      item.groupId,
      `${item.label} (${item.count})`,
    ]);
    services.unshift(["", t("appearanceAllServices")]);
    const serviceTitle = t("appearanceServiceNavigation");
    fillField(service, serviceTitle, services, view.serviceFilter || "");
    service.input.setAttribute("aria-label", serviceTitle);
    fillField(mode, t("viewModeLabel"), translate(modes), view.mode);
    switcher.hidden = toolbar.hidden;
    switcher.setAttribute("aria-label", t("viewModeLabel"));
    viewButtons.forEach((node, i) => {
      const [id, key] = modes[i];
      node.setAttribute("aria-pressed", String(view.mode === id));
      labelButton(node, i ? "layout-grid" : "list-filter", t(key));
    });
    const sortTitle = t(flat ? "sortModeFlatLabel" : "sortModeLabel");
    const sortChoices = sorts.filter(([id]) => flat || !id.startsWith("name"));
    const sortValue = flat ? view.flatSort : view.groupedItemSort;
    fillField(sort, sortTitle, translate(sortChoices), sortValue);
    groupSort.label.hidden = flat;
    const groupTitle = t("groupSortLabel");
    fillField(groupSort, groupTitle, translate(groupSorts), view.groupSort);
  }

  function render(next) {
    if (!live) return;
    if (next.epochs.session !== snapshot.epochs.session) say("");
    if (next.epochs.session !== snapshot.epochs.session || next.host.dialogOpen)
      closeMenu(false);
    snapshot = next;
    lang = next.preferences.resolvedLanguage || "en";
    surface.lang = lang;
    surface.dataset.reducedMotion = String(
      next.preferences.reducedMotion === true,
    );
    surface.dataset.otpAnimation = next.preferences.otpAnimation || "none";
    setText(accountsTitle, text("accounts"));
    setText(manageTitle, text("manage"));
    labelButton(
      manage,
      managePage.hidden ? "settings-2" : "arrow-left",
      text(managePage.hidden ? "manage" : "back"),
    );
    syncHostAppearance();
    renderToolbar();
    renderIndexStrip();
    renderAccounts();
    renderStates();
    renderOperations();
    renderMenu();
    renderAbout();
  }

  function applySettings(next) {
    settings = next?.settings || {};
    surface.dataset.accent = validAccents.has(settings.accent)
      ? settings.accent
      : "braun";
    surface.dataset.numbers = String(settings.numbers !== false);
    surface.dataset.density =
      settings.density === "compact" ? "compact" : "comfortable";
  }

  function syncHostAppearance() {
    if (typeof sdk.host.setAppearance !== "function") return;
    const dark = snapshot.preferences.resolvedTheme === "dark";
    const tokens = hostAppearance(settings, dark);
    const serialized = JSON.stringify(tokens);
    if (serialized === lastAppearance) return;
    lastAppearance = serialized;
    sdk.host.setAppearance(tokens);
  }

  // ---- Account menu ----
  function closeMenu(restoreFocus = true) {
    if (!openMenu) return;
    const card = openMenu;
    openMenu = null;
    card.actions.hidden = true;
    card.node.dataset.menuOpen = "false";
    card.trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus && card.trigger.isConnected) card.trigger.focus();
  }
  function toggleMenu(card) {
    if (openMenu === card) return closeMenu();
    closeMenu(false);
    openMenu = card;
    card.actions.hidden = false;
    // Keep the last account's menu clear of the screen edge and sticky controls.
    const menuRect = card.actions.getBoundingClientRect();
    const triggerRect = card.trigger.getBoundingClientRect();
    const available = window.innerHeight - triggerRect.bottom - 12;
    card.actions.dataset.above = String(
      available < menuRect.height &&
        triggerRect.top >
          menuRect.height + header.getBoundingClientRect().bottom + 8,
    );
    card.node.dataset.menuOpen = "true";
    card.trigger.setAttribute("aria-expanded", "true");
  }

  // ---- Pages ----
  function syncSearch() {
    const hide = !managePage.hidden || snapshot.session.state === "logged-out";
    if (hide) keepFocus(searchForm);
    searchForm.hidden = hide;
  }
  let listScroll = 0;
  function showPage(focus = false) {
    const managing = window.location.hash === route + "manage";
    const switching = managing !== accountsPage.hidden;
    if (switching && managing) listScroll = window.scrollY;
    const leaving = managing ? accountsPage : managePage;
    const move =
      focus || (!leaving.hidden && leaving.contains(document.activeElement));
    managePage.hidden = !managing;
    accountsPage.hidden = managing;
    syncSearch();
    labelButton(
      manage,
      managing ? "arrow-left" : "settings-2",
      text(managing ? "back" : "manage"),
    );
    if (managing) {
      toolbar.open = false;
      closeMenu(false);
    }
    if (switching)
      window.scrollTo({ top: managing ? 0 : listScroll, behavior: "instant" });
    if (move && !snapshot.host.dialogOpen)
      (managing ? manageTitle : accountsTitle).focus({ preventScroll: true });
  }

  // ---- Events ----
  function onClick(event) {
    const trigger = event.target.closest?.("[data-action]");
    if (!live || !trigger || !surface.contains(trigger) || trigger.disabled)
      return;
    const { action, value } = trigger.dataset;
    const id = trigger.closest("[data-account]")?.dataset.account;
    const item = id && account(id);
    if (action !== "menu" && !trigger.closest(".sws-account-menu"))
      closeMenu(false);
    if (action === "copy" || action === "next")
      copy(id, action === "next" ? "next" : "current");
    else if (action === "view") sdk.view.setMode(value);
    else if (action === "filter") sdk.view.setServiceFilter(value || null);
    else if (action === "menu") toggleMenu(cards.get(id));
    else if (["qr", "edit", "delete"].includes(action)) {
      if (item) host({ kind: "account-" + action, account: item.ref }, trigger);
    } else if (action === "uri" || action === "link") {
      closeMenu();
      const name = item?.service.label;
      if (action === "uri" && item)
        observe(
          sdk.accounts.copyURI(item.ref),
          t("coreCopiedUriService", { name }),
        );
      else if (item)
        observe(
          sdk.accounts.copyShareLink(item.ref),
          t("coreCopiedLinkService", { name }),
        );
    } else if (action === "host") {
      const descriptors = sdk.host.listActions();
      const known = descriptors.find((entry) => entry.actionId === value);
      host(known?.request || { kind: value }, trigger);
    } else if (action === "scheme") {
      const dark = snapshot.preferences.resolvedTheme === "dark";
      observe(sdk.preferences.set({ theme: dark ? "light" : "dark" }));
    } else if (action === "refresh") observe(sdk.accounts.refresh());
    else if (action === "reconcile")
      observe(sdk.otp.reconcile(value), "", value);
    else if (action === "reload") observe(sdk.lifecycle.requestReload(value));
    else if (action === "clear") {
      sdk.view.setQuery("");
      sdk.view.setServiceFilter(null);
      search.value = "";
      search.focus();
    } else if (action === "route") {
      window.location.hash =
        route + (managePage.hidden ? "manage" : "accounts");
      showPage(true);
    }
  }
  function onKeyDown(event) {
    if (snapshot.host.dialogOpen || event.isComposing) return;
    const target = event.target;
    const list = target.closest(".sws-account-menu");
    if (event.key === "Escape" && openMenu) {
      event.preventDefault();
      closeMenu();
    } else if (
      target.dataset.action === "menu" &&
      /^Arrow(Up|Down)$/.test(event.key)
    ) {
      event.preventDefault();
      const card = cards.get(target.closest("[data-account]").dataset.account);
      if (openMenu !== card) toggleMenu(card);
      card.actions.querySelector("button")?.focus();
    } else if (list && /^(Arrow(Up|Down)|Home|End)$/.test(event.key)) {
      event.preventDefault();
      const items = [...list.querySelectorAll("button:not(:disabled)")];
      const at = items.indexOf(target);
      const to = { Home: 0, End: -1, ArrowDown: at + 1, ArrowUp: at - 1 };
      items.at(to[event.key] % items.length)?.focus();
    }
  }
  listen(surface, "click", onClick);
  listen(surface, "keydown", onKeyDown);
  listen(searchForm, "submit", (event) => event.preventDefault());
  listen(search, "input", (event) => {
    if (!event.isComposing) sdk.view.setQuery(search.value);
  });
  listen(search, "compositionend", () => sdk.view.setQuery(search.value));
  listen(accountsPage, "change", ({ target }) => {
    const { setting } = target.dataset;
    const flat = snapshot.library.view.mode === "flat";
    if (setting === "service") sdk.view.setServiceFilter(target.value || null);
    else if (setting === "mode") sdk.view.setMode(target.value);
    else if (setting === "groupSort")
      sdk.view.setSort({ groupSort: target.value });
    else
      sdk.view.setSort({
        [flat ? "flatSort" : "groupedItemSort"]: target.value,
      });
  });
  const outside = ({ target }) =>
    openMenu && !openMenu.node.contains(target) && closeMenu(false);
  listen(document, "pointerdown", outside);
  listen(document, "focusin", outside);
  listen(window, "hashchange", () => showPage(false));

  applySettings(appearance);
  showPage(false);
  const unsubscribe = sdk.subscribe(render);
  const timer = window.setInterval(() => live && renderTime(), 250);

  function unmount() {
    if (!live) return;
    live = false;
    unsubscribe();
    events.abort();
    window.clearInterval(timer);
    window.clearTimeout(noticeTimer);
    signal?.removeEventListener("abort", unmount);
    surface.remove();
    cards.clear();
  }
  signal?.addEventListener("abort", unmount, { once: true });
  return {
    update(next) {
      if (!live) return;
      applySettings(next);
      render(snapshot);
    },
    unmount,
  };
}
