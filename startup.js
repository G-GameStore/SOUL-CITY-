
(() => {
  const config = window.SOUL_CITY_CONFIG || {};
  const state = { progress: 0, connected: false, revealed: false, finished: false };

  const layer = document.createElement("div");
  layer.id = "startup-layer";
  layer.innerHTML = `
    <div class="startup-top">
      <div class="startup-brand">
        <img src="assets/soul-city-mark.svg" alt="SOUL CITY">
        <span>SOUL CITY</span>
      </div>
      <span class="startup-system">WORLD SYSTEM</span>
    </div>

    <div class="startup-copy">
      <p class="eyebrow">YOUR LIFE. YOUR CHOICES. ONE CITY.</p>
      <h1>LIVE YOUR<br><em>OTHER LIFE.</em></h1>
      <p>Enter a living anime world where every player has a story to create.</p>
      <p class="startup-microcopy">ONLINE WORLD • LIFE SIMULATION • PLAYER-DRIVEN</p>
    </div>

    <div class="startup-logo-stage">
      <img src="assets/soul-city-mark.svg" alt="SOUL CITY logo">
    </div>

    <div class="startup-bottom">
      <div class="startup-status-row">
        <span id="startup-message">LOADING...</span>
        <span id="startup-percent">0%</span>
      </div>
      <div class="startup-track"><div id="startup-progress"></div></div>
      <div class="startup-hint" id="startup-hint">Checking connection...</div>
    </div>

    <div class="startup-dialog" id="startup-dialog">
      <div class="startup-dialog-card">
        <h2 id="startup-dialog-title">Connection check</h2>
        <p id="startup-dialog-message"></p>
        <div class="startup-dialog-actions" id="startup-dialog-actions"></div>
      </div>
    </div>
  `;
  document.body.appendChild(layer);

  const rotate = document.createElement("div");
  rotate.id = "startup-rotate";
  rotate.innerHTML = `<div><strong>Please rotate your device to landscape.</strong><p>SOUL CITY is designed to be played in landscape mode. Turn your device sideways to continue.</p></div>`;
  document.body.appendChild(rotate);

  const $ = id => document.getElementById(id);
  const message = $("startup-message");
  const hint = $("startup-hint");
  const bar = $("startup-progress");
  const percent = $("startup-percent");
  const dialog = $("startup-dialog");

  function setProgress(value, text, detail) {
    const next = Math.max(state.progress, Math.min(99, Number(value) || 0));
    state.progress = next;
    bar.style.width = next + "%";
    percent.textContent = Math.round(next) + "%";
    if (text) message.textContent = text;
    if (detail !== undefined) hint.textContent = detail;
  }

  function showDialog(title, body, buttons) {
    $("startup-dialog-title").textContent = title;
    $("startup-dialog-message").textContent = body;
    const actions = $("startup-dialog-actions");
    actions.replaceChildren();
    buttons.forEach(item => {
      const button = document.createElement("button");
      button.textContent = item.label;
      if (item.secondary) button.className = "secondary";
      button.addEventListener("click", item.action);
      actions.appendChild(button);
    });
    dialog.classList.add("show");
  }

  function closeDialog() { dialog.classList.remove("show"); }

  async function testConnection() {
    if (navigator.onLine === false) return { ok: false, offline: true };

    const started = performance.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);

    try {
      if (!config.supabaseUrl || !config.supabaseAnonKey) {
        throw new Error("Supabase connection settings are missing.");
      }
      const response = await fetch(config.supabaseUrl + "/auth/v1/health", {
        method: "GET",
        headers: { apikey: config.supabaseAnonKey },
        cache: "no-store",
        signal: controller.signal
      });
      const elapsed = performance.now() - started;
      if (!response.ok) throw new Error("Connection service returned " + response.status);
      return { ok: true, poor: elapsed > 1800, elapsed };
    } catch (error) {
      return {
        ok: false,
        offline: navigator.onLine === false,
        error: error.name === "AbortError" ? "The connection timed out." : error.message
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  async function waitForConnection() {
    setProgress(8, "LOADING...", "Checking connection...");
    while (!state.connected) {
      const result = await testConnection();

      if (result.ok && !result.poor) {
        state.connected = true;
        setProgress(18, "CONNECTION CHECKED", "Preparing SOUL CITY...");
        return;
      }

      if (result.ok && result.poor) {
        await new Promise(resolve => {
          showDialog(
            "Poor connection",
            "Your connection is responding slowly. You can continue, but some game features may take longer to load.",
            [
              { label: "Continue", action: () => { closeDialog(); resolve(); } },
              { label: "Exit", secondary: true, action: () => window.close() }
            ]
          );
        });
        state.connected = true;
        setProgress(18, "CONNECTION CHECKED", "Continuing with a slow connection...");
        return;
      }

      if (result.offline) {
        await new Promise(resolve => {
          showDialog(
            "You're offline",
            "SOUL CITY needs an internet connection to verify your player account. Reconnect to continue.",
            [
              {
                label: "Reconnect",
                action: async () => {
                  closeDialog();
                  hint.textContent = "Checking connection again...";
                  const retry = await testConnection();
                  if (retry.ok) {
                    state.connected = true;
                    resolve();
                  } else {
                    showDialog(
                      "Still disconnected",
                      "The connection is not available yet. Please reconnect and try again.",
                      [{ label: "Try again", action: () => { closeDialog(); resolveRetry(); } }]
                    );
                  }
                }
              },
              { label: "Exit", secondary: true, action: () => window.close() }
            ]
          );
          function resolveRetry() { resolve(); }
        });
        if (!state.connected) continue;
      } else {
        await new Promise(resolve => {
          showDialog(
            "Connection unavailable",
            (result.error || "The game server could not be reached.") + " Check your internet connection and try again.",
            [
              { label: "Try again", action: () => { closeDialog(); resolve(); } },
              { label: "Exit", secondary: true, action: () => window.close() }
            ]
          );
        });
      }
    }
  }

  function reveal() {
    if (state.revealed) return;
    state.revealed = true;
    layer.classList.add("is-revealing");
    setProgress(22, "LOADING SOUL CITY...", "Preparing the world...");
  }

  function finish() {
    if (state.finished) return;
    state.finished = true;
    state.progress = 100;
    bar.style.width = "100%";
    percent.textContent = "100%";
    message.textContent = "LOADING COMPLETE";
    hint.textContent = "Welcome to SOUL CITY.";
    setTimeout(() => layer.classList.add("is-finished"), 450);
  }

  function restricted(reason) {
    showDialog(
      "Account Restricted",
      reason || "Your account is currently restricted from entering SOUL CITY. Contact support if you believe this is a mistake.",
      [{ label: "Exit", action: () => window.close() }]
    );
    message.textContent = "ACCOUNT RESTRICTED";
    hint.textContent = "Access verification stopped.";
  }

  async function lockLandscape() {
    try {
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock("landscape");
      }
    } catch (_) {
      // The browser may require a user gesture. The portrait screen remains active.
    }
    updateOrientation();
  }

  function updateOrientation() {
    const portrait = window.matchMedia("(orientation: portrait)").matches;
    rotate.classList.toggle("show", portrait);
  }

  window.addEventListener("resize", updateOrientation);
  window.addEventListener("orientationchange", updateOrientation);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) updateOrientation();
  });

  window.SOUL_STARTUP = {
    setProgress,
    waitForConnection,
    isConnected: () => state.connected,
    reveal,
    finish,
    restricted,
    lockLandscape,
    showStatus: (text, detail) => setProgress(state.progress, text, detail)
  };

  lockLandscape();
  updateOrientation();
  waitForConnection().then(() => {
    reveal();
    window.dispatchEvent(new CustomEvent("soul-city-connection-ready"));
  });
})();
