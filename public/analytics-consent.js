(() => {
  const site = "banguiwindmills.com";
  const measurementId = "G-HXM22WWPKP";
  const preferenceKey = "banguiwindmills-analytics-v1";
  const disableFlag = "ga-disable-" + measurementId;
  const productionOrigin = "https://" + site;
  const sdkSource = location.origin === productionOrigin
    ? "https://www.googletagmanager.com/gtag/js?id=" + measurementId
    : location.protocol === "http:" && location.hostname === "127.0.0.1"
      ? "/__bangui_qa__/analytics-sdk.js"
      : null;
  const setting = document.querySelector("[data-analytics-settings]");
  const status = setting?.querySelector("[role=status]");
  const allow = setting?.querySelector("[data-analytics-allow]");
  const deny = setting?.querySelector("[data-analytics-deny]");
  let channel;
  let frame;
  let stoppedHere = false;
  let sentPageView = false;
  let suspended = false;

  try {
    channel = new BroadcastChannel(preferenceKey);
  } catch {
    // Storage events provide the normal cross-tab synchronization.
  }

  function hasConsent() {
    try {
      return !stoppedHere && localStorage.getItem(preferenceKey) === "granted";
    } catch {
      return false;
    }
  }

  function setStatus(state) {
    if (status && setting?.dataset[state]) status.textContent = setting.dataset[state];
  }

  function disableFrame() {
    try {
      const context = frame?.contentWindow;
      if (context) Reflect.set(context, disableFlag, true);
      const document = frame?.contentDocument;
      if (document?.location.pathname !== "/analytics-frame/" ||
          document.querySelector("[data-analytics-retired]")) return;
      // Block outgoing requests before the SDK receives the frame's teardown events.
      const policy = document.createElement("meta");
      policy.httpEquiv = "Content-Security-Policy";
      policy.content = "default-src 'none'; form-action 'none'";
      policy.dataset.analyticsRetired = "";
      document.head.append(policy);
    } catch {
      // A frame that has navigated away is still removed by stop().
    }
  }

  function stop() {
    disableFrame();
    frame?.remove();
    frame = undefined;
  }

  function clearAnalyticsCookies() {
    for (const name of ["_ga", "_ga_HXM22WWPKP"]) {
      const expired = name + "=; Max-Age=0; Path=/; SameSite=Lax; Secure";
      try {
        document.cookie = expired;
        document.cookie = expired + "; Domain=" + site;
      } catch {
        // Blocking cookies must not interfere with stopping the tag.
      }
    }
  }

  function sync() {
    const permitted = hasConsent();
    setStatus(permitted ? "on" : "off");
    if (!permitted || suspended) {
      stop();
      if (!permitted && location.hostname === site) clearAnalyticsCookies();
      return;
    }
    if (frame || sentPageView || !sdkSource ||
        !document.body.hasAttribute("data-analytics-page")) return;

    const container = document.createElement("iframe");
    container.hidden = true;
    container.title = "Google Analytics";
    container.referrerPolicy = "no-referrer";
    container.src = "/analytics-frame/";
    container.addEventListener("load", () => loadTag(container), { once: true });
    frame = container;
    document.body.append(container);
  }

  function loadTag(container) {
    if (frame !== container || suspended || !hasConsent()) return;
    const tagWindow = container.contentWindow;
    const tagDocument = container.contentDocument;
    if (!tagWindow || !tagDocument ||
        tagDocument.location.pathname !== "/analytics-frame/") {
      stop();
      setStatus("error");
      return;
    }

    const queue = tagWindow.dataLayer = [];
    function gtag() {
      queue.push(arguments);
    }
    tagWindow.gtag = gtag;
    gtag("consent", "default", {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });

    const tag = tagDocument.createElement("script");
    tag.async = true;
    tag.referrerPolicy = "no-referrer";
    tag.src = sdkSource;
    tag.addEventListener("load", () => {
      if (frame !== container || sentPageView || suspended) return;
      if (!hasConsent()) {
        sync();
        return;
      }
      const page = {
        page_location: location.origin + location.pathname,
        page_title: document.title,
        page_referrer: "",
      };
      sentPageView = true;
      gtag("consent", "update", { analytics_storage: "granted" });
      gtag("js", new Date());
      gtag("config", measurementId, {
        ...page,
        send_page_view: false,
        cookie_domain: location.origin === productionOrigin ? site : "none",
        cookie_path: "/",
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      });
      gtag("event", "page_view", { ...page, send_to: measurementId });
    }, { once: true });
    tag.addEventListener("error", () => {
      if (frame !== container) return;
      stop();
      setStatus("error");
    }, { once: true });
    tagDocument.head.append(tag);
  }

  allow?.addEventListener("click", () => {
    try {
      localStorage.setItem(preferenceKey, "granted");
      stoppedHere = false;
      sync();
      if (hasConsent()) channel?.postMessage("granted");
      else setStatus("error");
    } catch {
      stoppedHere = true;
      sync();
      setStatus("error");
    }
  });

  deny?.addEventListener("click", () => {
    stoppedHere = true;
    disableFrame();
    let saved = true;
    try {
      localStorage.removeItem(preferenceKey);
    } catch {
      saved = false;
    }
    sync();
    channel?.postMessage("revoked");
    if (!saved) setStatus("error");
  });

  channel?.addEventListener("message", (event) => {
    if (event.data === "revoked") {
      stoppedHere = true;
      sync();
    }
    if (event.data === "granted") {
      stoppedHere = false;
      sync();
    }
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== null && event.key !== preferenceKey) return;
    if (event.key === preferenceKey && event.newValue === "granted") stoppedHere = false;
    sync();
  });
  window.addEventListener("pagehide", () => {
    suspended = true;
    stop();
  });
  window.addEventListener("pageshow", () => {
    suspended = false;
    sync();
  });
  document.addEventListener("visibilitychange", () => {
    if (!hasConsent()) sync();
  });

  if (allow) allow.disabled = false;
  if (deny) deny.disabled = false;
  sync();
})();
