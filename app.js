(() => {
  const $ = (id) => document.getElementById(id);
  const screens = [...document.querySelectorAll(".screen")];
  let supabaseClient = null;
  let currentUser = null;
  let playerProfile = null;
  let isAwake = false;

  function showScreen(id) {
    screens.forEach(s => s.classList.toggle("active", s.id === id));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function toast(message) {
    const el = $("toast"); el.textContent = message; el.classList.add("show");
    setTimeout(() => el.classList.remove("show"), 2600);
  }
  function configured() {
    const c = window.SOUL_CITY_CONFIG || {};
    return c.supabaseUrl && c.supabaseAnonKey &&
      !c.supabaseUrl.includes("YOUR_") && !c.supabaseAnonKey.includes("YOUR_");
  }
  if (window.supabase && configured()) {
    supabaseClient = window.supabase.createClient(
      window.SOUL_CITY_CONFIG.supabaseUrl,
      window.SOUL_CITY_CONFIG.supabaseAnonKey
    );
    supabaseClient.auth.getSession().then(({data}) => {
      if (data.session) loadProfile(data.session.user);
    });
    supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (session?.user) loadProfile(session.user);
      else currentUser = null;
    });
  }

  async function loadProfile(user) {
    currentUser = user;
    if (!supabaseClient) return;
    const { data, error } = await supabaseClient
      .from("player_profiles").select("*").eq("user_id", user.id).maybeSingle();
    if (error) { console.warn("Profile lookup:", error.message); return; }
    if (data) {
      playerProfile = data;
      $("hello-name").innerHTML = `Welcome to the <em>city.</em>`;
      $("profile-display-name").textContent = data.player_name || user.email || "Resident";
      $("profile-details").textContent = `${data.age || "—"} · ${data.gender || "Not set"} · SOUL CITY resident`;
      showScreen("city-screen");
    } else {
      showScreen("profile-screen");
    }
  }

  $("enter-btn").addEventListener("click", () => showScreen("signin-screen"));
  $("google-btn").addEventListener("click", async () => {
    if (!supabaseClient) {
      $("auth-note").textContent = "Supabase is not connected yet. Add your project URL and publishable key in config.js, then enable Google provider in Supabase Auth.";
      toast("Connect Supabase to enable sign-in."); return;
    }
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + window.location.pathname }
    });
    if (error) toast(error.message);
  });

  $("profile-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const age = Number($("player-age").value);
    if (age < 13 || age > 99) { toast("Enter an age between 13 and 99."); return; }
    playerProfile = {
      player_name: $("player-name").value.trim(),
      age,
      gender: $("player-gender").value
    };
    if (currentUser && supabaseClient) {
      const payload = { ...playerProfile, user_id: currentUser.id };
      const { error } = await supabaseClient.from("player_profiles").upsert(payload, { onConflict: "user_id" });
      if (error) { toast("Could not save profile: " + error.message); return; }
    }
    showScreen("avatar-screen");
  });

  $("finish-avatar").addEventListener("click", () => {
    isAwake = false;
    showScreen("apartment-screen");
    $("home-actions").innerHTML = '<button class="primary-btn" id="wake-btn">WAKE UP <span>↑</span></button>';
    $("wake-btn").addEventListener("click", wakeUp);
  });
  function wakeUp() {
    isAwake = true;
    $("home-actions").innerHTML = '<button class="primary-btn" id="get-off-btn">GET OFF BED <span>↗</span></button>';
    $("get-off-btn").addEventListener("click", () => {
      $("home-actions").innerHTML = '<button class="primary-btn" id="enter-city-btn">LEAVE APARTMENT <span>↗</span></button>';
      $("enter-city-btn").addEventListener("click", () => showScreen("city-screen"));
      toast("You are ready to explore your home.");
    });
    toast("Good morning. You are awake.");
  }
  $("wake-btn")?.addEventListener("click", wakeUp);

  document.querySelectorAll("[data-go]").forEach(btn => btn.addEventListener("click", () => showScreen(btn.dataset.go)));
  $("career-nav").addEventListener("click", () => showScreen("career-screen"));
  $("profile-nav").addEventListener("click", () => showScreen("profile-view-screen"));
  document.querySelectorAll("[data-career]").forEach(btn => btn.addEventListener("click", () => {
    showScreen("career-screen"); toast(`${btn.dataset.career} career details are being developed.`);
  }));
  $("signout-btn").addEventListener("click", async () => {
    if (supabaseClient) await supabaseClient.auth.signOut();
    currentUser = null; playerProfile = null; showScreen("welcome-screen");
  });
})(); 
