
(() => {
  const $ = id => document.getElementById(id);
  const screens = [...document.querySelectorAll(".screen")];

  let supabaseClient = null;
  let currentUser = null;
  let playerProfile = null;
  let isAwake = false;
  let startupFinished = false;
  let handlingSession = false;

  function showScreen(id) {
    screens.forEach(screen => screen.classList.toggle("active", screen.id === id));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    setTimeout(() => el.classList.remove("show"), 3000);
  }

  function startup() {
    return window.SOUL_STARTUP;
  }

  function setLoading(percent, title, detail) {
    startup()?.setProgress(percent, title, detail);
  }

  function finishStartup() {
    if (startupFinished) return;
    startupFinished = true;
    startup()?.finish();
  }

  function configured() {
    const c = window.SOUL_CITY_CONFIG || {};
    return Boolean(
      c.supabaseUrl &&
      c.supabaseAnonKey &&
      !c.supabaseUrl.includes("YOUR_") &&
      !c.supabaseAnonKey.includes("YOUR_")
    );
  }

  async function waitForConnection() {
    if (startup()?.isConnected?.()) return;

    await new Promise(resolve => {
      window.addEventListener("soul-city-connection-ready", resolve, { once: true });
    });
  }

  async function verifyPlayerAccess(session) {
    const config = window.SOUL_CITY_CONFIG;

    const response = await fetch(
      config.supabaseUrl + "/functions/v1/check-player-access",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": config.supabaseAnonKey,
          "Authorization": "Bearer " + session.access_token
        },
        body: "{}",
        cache: "no-store"
      }
    );

    let result = {};
    try {
      result = await response.json();
    } catch (_) {
      result = {};
    }

    if (response.status === 403 && result.status === "blocked") {
      return { allowed: false, reason: result.reason };
    }

    if (!response.ok || result.allowed !== true) {
      throw new Error(
        result.error || "We couldn't verify your account. Please try again."
      );
    }

    return { allowed: true };
  }

  async function loadPlayerProfile(user) {
    const { data, error } = await supabaseClient
      .from("player_profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      console.error("Player profile lookup failed:", error);
      throw new Error("Your player profile could not be loaded. Please try again.");
    }

    if (data) {
      playerProfile = data;
      $("profile-display-name").textContent =
        data.player_name || user.email || "Resident";
      $("profile-details").textContent =
        `${data.age || "—"} · ${data.gender || "Not set"} · SOUL CITY resident`;

      showScreen("city-screen");
      return "existing-profile";
    }

    showScreen("profile-screen");
    return "new-profile";
  }

  async function enterWithSession(session) {
    if (handlingSession) return;
    handlingSession = true;

    try {
      currentUser = session.user;

      setLoading(48, "LOGGING IN...", "Verifying your player account...");

      const access = await verifyPlayerAccess(session);

      if (!access.allowed) {
        startup()?.restricted(access.reason);
        return;
      }

      setLoading(72, "LOADING GAME...", "Loading your player profile...");

      await loadPlayerProfile(session.user);

      setLoading(94, "FINALISING GAME...", "Preparing your city...");
      finishStartup();
    } catch (error) {
      console.error("SOUL CITY startup:", error);
      $("auth-note").textContent = error.message;
      showScreen("signin-screen");
      finishStartup();
    } finally {
      handlingSession = false;
    }
  }

  async function initialiseGame() {
    startup()?.lockLandscape?.();
    await waitForConnection();

    setLoading(28, "LOADING GAME SYSTEM...", "Preparing game services...");

    if (!configured() || !window.supabase) {
      $("auth-note").textContent =
        "SOUL CITY could not connect to its account system. Please try again later.";
      showScreen("signin-screen");
      finishStartup();
      return;
    }

    supabaseClient = window.supabase.createClient(
      window.SOUL_CITY_CONFIG.supabaseUrl,
      window.SOUL_CITY_CONFIG.supabaseAnonKey,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      }
    );

    setLoading(38, "CHECKING PLAYER SESSION...", "Checking your saved login...");

    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
      console.error("Session retrieval failed:", error);
      $("auth-note").textContent =
        "Your saved session could not be checked. Please sign in again.";
      showScreen("signin-screen");
      finishStartup();
      return;
    }

    if (data.session?.user) {
      await enterWithSession(data.session);
    } else {
      currentUser = null;
      showScreen("welcome-screen");
      setLoading(94, "READY FOR PLAYER ACCESS...", "Welcome to SOUL CITY.");
      finishStartup();
    }
  }

  // A sign-out from another tab should not leave a stale player screen open.
  function watchAuthChanges() {
    if (!supabaseClient) return;

    supabaseClient.auth.onAuthStateChange(event => {
      if (event === "SIGNED_OUT") {
        currentUser = null;
        playerProfile = null;
        showScreen("welcome-screen");
      }
    });
  }

  $("enter-btn").addEventListener("click", () => {
    showScreen("signin-screen");
  });

  $("google-btn").addEventListener("click", async () => {
    if (!supabaseClient) {
      $("auth-note").textContent =
        "The account system is not ready. Refresh the page and try again.";
      toast("Account system unavailable.");
      return;
    }

    $("google-btn").disabled = true;
    $("google-btn").textContent = "Connecting to Google...";
    $("auth-note").textContent = "Securely connecting your Google account...";

    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + window.location.pathname
      }
    });

    if (error) {
      $("google-btn").disabled = false;
      $("google-btn").innerHTML =
        '<span class="google-g">G</span> Continue with Google';
      $("auth-note").textContent = error.message;
      toast("Google sign-in could not start.");
    }
  });

  $("profile-form").addEventListener("submit", async event => {
    event.preventDefault();

    const age = Number($("player-age").value);
    const name = $("player-name").value.trim();
    const gender = $("player-gender").value;

    if (name.length < 2 || name.length > 22) {
      toast("Your player name must contain 2–22 characters.");
      return;
    }

    if (age < 13 || age > 99) {
      toast("Enter an age between 13 and 99.");
      return;
    }

    if (!currentUser || !supabaseClient) {
      toast("Your player session is missing. Please sign in again.");
      showScreen("signin-screen");
      return;
    }

    const submit = $("profile-form").querySelector('button[type="submit"]');
    submit.disabled = true;
    submit.textContent = "SAVING PROFILE...";

    playerProfile = { player_name: name, age, gender };

    const payload = {
      ...playerProfile,
      user_id: currentUser.id
    };

    const { error } = await supabaseClient
      .from("player_profiles")
      .upsert(payload, { onConflict: "user_id" });

    submit.disabled = false;
    submit.innerHTML =
      'CONTINUE TO CHARACTER CREATION <span>↗</span>';

    if (error) {
      console.error("Profile save failed:", error);
      toast("Could not save your profile. Please try again.");
      return;
    }

    $("profile-display-name").textContent = name;
    $("profile-details").textContent =
      `${age} · ${gender} · SOUL CITY resident`;

    showScreen("avatar-screen");
  });

  $("finish-avatar").addEventListener("click", () => {
    isAwake = false;
    showScreen("apartment-screen");
    $("home-actions").innerHTML =
      '<button class="primary-btn" id="wake-btn">WAKE UP <span>↑</span></button>';
    $("wake-btn").addEventListener("click", wakeUp);
  });

  function wakeUp() {
    isAwake = true;
    $("home-actions").innerHTML =
      '<button class="primary-btn" id="get-off-btn">GET OFF BED <span>↗</span></button>';

    $("get-off-btn").addEventListener("click", () => {
      $("home-actions").innerHTML =
        '<button class="primary-btn" id="enter-city-btn">LEAVE APARTMENT <span>↗</span></button>';

      $("enter-city-btn").addEventListener("click", () => {
        showScreen("city-screen");
      });

      toast("You are ready to explore your home.");
    });

    toast("Good morning. You are awake.");
  }

  $("wake-btn")?.addEventListener("click", wakeUp);

  document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => showScreen(button.dataset.go));
  });

  $("career-nav").addEventListener("click", () => showScreen("career-screen"));
  $("profile-nav").addEventListener("click", () => showScreen("profile-view-screen"));

  document.querySelectorAll("[data-career]").forEach(button => {
    button.addEventListener("click", () => {
      showScreen("career-screen");
      toast(`${button.dataset.career} career details are being developed.`);
    });
  });

  $("signout-btn").addEventListener("click", async () => {
    if (supabaseClient) {
      const { error } = await supabaseClient.auth.signOut();
      if (error) {
        toast("Could not sign out. Please try again.");
        return;
      }
    }

    currentUser = null;
    playerProfile = null;
    showScreen("welcome-screen");
  });

  initialiseGame().then(watchAuthChanges).catch(error => {
    console.error("SOUL CITY could not initialise:", error);
    $("auth-note").textContent =
      "SOUL CITY could not finish loading. Please refresh and try again.";
    showScreen("signin-screen");
    finishStartup();
  });
})();
