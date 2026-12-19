/* ===================================================================
   EKHO — content-driven site
   All text and images below come from /content/*.json, which the
   artist edits through the CMS at /admin. Nothing here is hardcoded
   per-artwork content — edit the JSON (or use the CMS) instead.
=================================================================== */

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nl2br = s => esc(s).split(/\n{2,}|\r\n\r\n/).map(p => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");

/* ---------- image "stage" — layout wrapper only ----------
   No effects are added to the photo. Whatever the artist uploads is
   what renders, unaltered — the wrapper just handles sizing/position. */
function stage(src, alt) {
  if (!src) return "";
  return `<div class="stage">
    <img src="${esc(src)}" alt="${esc(alt)}" loading="lazy">
  </div>`;
}

async function getJSON(path) {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load ${path}`);
  return res.json();
}

let ABOUT = {}, ARTWORKS = [], SHOWS = [];

async function loadContent() {
  const [about, artworks, shows] = await Promise.all([
    getJSON("content/about.json"),
    getJSON("content/artworks.json"),
    getJSON("content/shows.json"),
  ]);
  ABOUT = about || {};
  ARTWORKS = ((artworks && artworks.items) || []).filter(a => !a.hidden);
  SHOWS = ((shows && shows.items) || []).filter(s => !s.hidden);
  renderAbout();
  renderHomeIntro();
  renderWorks();
  renderShows();
  renderContact();
  route();
}

/* ---------- about / artist ---------- */
function renderAbout() {
  $("#artist-name").innerHTML = esc(ABOUT.artist_name || "").replace(/\n/g, "<br>");
  $("#artist-photo").innerHTML = stage(ABOUT.artist_photo, ABOUT.artist_name || "Portrait of the artist");
  $("#bio").innerHTML = nl2br(ABOUT.bio);
  $("#fact-location").textContent = ABOUT.based_in || "";
  $("#fact-medium").textContent = ABOUT.medium || "";
  $("#fact-email").innerHTML = ABOUT.email ? `<a href="mailto:${esc(ABOUT.email)}">${esc(ABOUT.email)}</a>` : "";
  $("#fact-instagram").innerHTML = ABOUT.instagram ? `<a href="https://instagram.com/${esc((ABOUT.instagram || "").replace(/^@/, ""))}" target="_blank" rel="noopener">${esc(ABOUT.instagram)}</a>` : "";
  $("#home-tagline").textContent = ABOUT.tagline || "";
  $("#footer-year").textContent = `© ${new Date().getFullYear()} ${ABOUT.artist_name ? ABOUT.artist_name.replace(/\n/g, " ") : ""}`.trim();
}

function renderHomeIntro() {
  $("#philo-1").textContent = ABOUT.philosophy || "";
  $("#philo-2").innerHTML = nl2br(ABOUT.philosophy_2 || "");
  $("#intro-art").innerHTML = stage(ABOUT.intro_photo, ABOUT.artist_name || "Featured piece");

  const glimpse = ARTWORKS.slice(0, 4);
  $("#glimpse").innerHTML = glimpse.map((p, i) => {
    const n = ARTWORKS.indexOf(p) + 1;
    return `<button data-go="work-${n}" aria-label="${esc(p.title)}">${stage(p.photo, p.title)}</button>`;
  }).join("");
}

/* ---------- works ---------- */
function renderWorks() {
  $("#works-intro").textContent = ABOUT.works_intro || "";
  $("#works-count").textContent = `${ARTWORKS.length} piece${ARTWORKS.length === 1 ? "" : "s"}`;
  $("#grid").innerHTML = ARTWORKS.map((p, i) => `
    <a class="piece" href="#work-${i + 1}" data-go="work-${i + 1}">
      <div class="img">${stage(p.photo, p.title)}</div>
      <div class="cap"><span>${esc(p.title)}</span><em>${esc(p.year)}</em></div>
    </a>`).join("");
}

/* ---------- shows ---------- */
function renderShows() {
  $("#shows-intro").textContent = ABOUT.shows_intro || "";
  const featured = SHOWS.filter(s => /upcoming|on view/i.test(s.status || ""));
  const past = SHOWS.filter(s => !/upcoming|on view/i.test(s.status || ""));

  const upcomingWrap = $("#upcoming-wrap");
  if (featured.length) {
    upcomingWrap.innerHTML = featured.map(s => {
      const n = SHOWS.indexOf(s) + 1;
      return `
      <div class="feature">
        ${stage(s.photo, `${s.title} — exhibition photo`)}
        <div>
          <span class="small">${esc(s.status)}</span><span class="rule" style="margin-top:18px"></span>
          <h3>${esc(s.title)}</h3>
          <span class="small" style="opacity:.75">${esc(s.type)}</span>
          <p class="meta"><b>${esc(s.dates)}</b>${esc(s.venue)}${s.venue && s.city ? "<br>" : ""}${esc(s.city)}</p>
          ${s.link ? `<a class="btn-o" href="${esc(s.link)}" target="_blank" rel="noopener">Exhibition details ↗</a>`
                   : `<a class="btn-o" href="#" data-go="show-${n}">See exhibition details</a>`}
        </div>
      </div>`;
    }).join("");
  } else {
    upcomingWrap.innerHTML = "";
  }

  $("#past-wrap").hidden = past.length === 0;
  $("#past").innerHTML = past.map(s => {
    const n = SHOWS.indexOf(s) + 1;
    return `
    <a class="past-card" href="#show-${n}" data-go="show-${n}">
      ${stage(s.photo, `${s.title} — exhibition photo`)}
      <h4>${esc(s.title)}</h4>
      <p>${esc(s.type)}${s.type ? "<br>" : ""}${esc(s.dates)}${s.city ? "<br>" + esc(s.city) : ""}</p>
    </a>`;
  }).join("");
}

/* ---------- show detail ---------- */
function showShowDetail(n) {
  if (!SHOWS.length) return;
  n = Math.min(SHOWS.length, Math.max(1, n));
  const s = SHOWS[n - 1];
  $("#s-hero").innerHTML = stage(s.photo, `${s.title} — exhibition photo`);
  $("#s-status").textContent = s.status || "";
  $("#s-title").textContent = s.title || "";
  $("#s-type").textContent = s.type || "";
  $("#s-dates").textContent = s.dates || "";
  $("#s-venue-label").hidden = !s.venue;
  $("#s-venue").hidden = !s.venue;
  $("#s-venue").textContent = s.venue || "";
  $("#s-city").textContent = s.city || "";
  $("#s-mean").textContent = s.description || "";

  const gallery = Array.isArray(s.gallery) ? s.gallery.filter(Boolean) : [];
  $("#s-gallery").hidden = gallery.length === 0;
  $("#s-gallery").innerHTML = gallery.map(photo => `
    <div class="piece"><div class="img">${stage(photo, `${s.title} — exhibition photo`)}</div></div>`).join("");

  $("#s-ask").onclick = e => {
    e.preventDefault();
    closeSheets(() => {
      go("contact");
      const f = $("#form");
      f.subject.value = "Exhibition";
      f.message.value = `Hi ${(ABOUT.artist_name || "").split("\n")[0] || "there"}, I'd like to know more about ${s.title}.`;
    });
  };
}

/* ---------- contact ---------- */
function renderContact() {
  $("#contact-intro").textContent = ABOUT.contact_intro || "";
  const ways = [];
  if (ABOUT.email) ways.push(`<li><a href="mailto:${esc(ABOUT.email)}"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14"/><path d="M3 6l9 7 9-7"/></svg>${esc(ABOUT.email)}</a></li>`);
  if (ABOUT.phone) ways.push(`<li><a href="tel:${esc((ABOUT.phone || "").replace(/[^\d+]/g, ""))}"><svg viewBox="0 0 24 24"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 006 6L16 13l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2z"/></svg>${esc(ABOUT.phone)}</a></li>`);
  if (ABOUT.location) ways.push(`<li><a href="#contact"><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-12a7 7 0 0114 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>${esc(ABOUT.location)}</a></li>`);
  if (ABOUT.instagram) ways.push(`<li><a href="https://instagram.com/${esc((ABOUT.instagram || "").replace(/^@/, ""))}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6"/></svg>${esc(ABOUT.instagram)}</a></li>`);
  $("#contact-ways").innerHTML = ways.join("");
}

/* ---------- piece detail ---------- */
let cur = 0;
function showPiece(n, animate) {
  if (!ARTWORKS.length) return;
  n = Math.min(ARTWORKS.length, Math.max(1, n));
  cur = n;
  const p = ARTWORKS[n - 1];
  $("#d-hero").innerHTML = stage(p.photo, p.title);
  $("#d-idx").textContent = String(n).padStart(2, "0") + " / " + String(ARTWORKS.length).padStart(2, "0");
  $("#d-title").textContent = p.title;
  $("#d-dim").textContent = p.dimensions || "";
  $("#d-mat").textContent = p.materials || "";
  $("#d-year").textContent = p.year || "";
  $("#d-mean").textContent = p.description || "";

  const hasRoom = !!p.room_photo;
  $("#d-room").hidden = !hasRoom;
  if (hasRoom) {
    $("#d-room-photo").innerHTML = stage(p.room_photo, `${p.title} in a room`);
    $("#d-room-caption").textContent = p.room_caption || "";
  }

  $("#d-ask").onclick = e => {
    e.preventDefault();
    closeSheets(() => {
      go("contact");
      const f = $("#form");
      f.subject.value = "Available work";
      f.message.value = `Hi ${(ABOUT.artist_name || "").split("\n")[0] || "there"}, I'd like to know more about ${p.title}.`;
    });
  };

  if (animate) {
    const d = $("#detail");
    d.classList.remove("swap");
    void d.offsetWidth;
    d.classList.add("swap");
  }
}

/* ---------- navigation / sheet routing ---------- */
function go(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
}

// "artist" and "works" are full overlay pages, same as piece detail (work-N)
// and show detail (show-N).
const SHEET_ROUTES = new Set(["artist", "works"]);
function isSheetRoute(target) {
  return target.startsWith("work-") || target.startsWith("show-") || SHEET_ROUTES.has(target);
}

document.addEventListener("click", e => {
  const g = e.target.closest("[data-go]");
  if (g) {
    e.preventDefault();
    if (isSheetRoute(g.dataset.go)) location.hash = g.dataset.go;
    else closeSheets(() => go(g.dataset.go));
    return;
  }
  const a = e.target.closest("[data-after]");
  if (a) {
    e.preventDefault();
    if (isSheetRoute(a.dataset.after)) location.hash = a.dataset.after;
    else closeSheets(() => go(a.dataset.after));
    return;
  }
  const b = e.target.closest(".back:not([data-after])");
  if (b) {
    e.preventDefault();
    closeSheets();
  }
});

function closeSheets(after) {
  const was = document.querySelector(".sheet.open");
  if (location.hash) history.pushState("", document.title, location.pathname + location.search);
  route();
  if (after) setTimeout(after, was ? 420 : 0);
}

function route() {
  const h = location.hash.slice(1);
  const art = $("#artist"), wk = $("#work"), wks = $("#works"), sh = $("#show");
  let open = null;
  if (h === "artist") open = art;
  else if (h === "works") open = wks;
  const m = h.match(/^work-(\d+)$/);
  if (m) {
    showPiece(+m[1], wk.classList.contains("open"));
    open = wk;
  }
  const sm = h.match(/^show-(\d+)$/);
  if (sm) {
    showShowDetail(+sm[1]);
    open = sh;
  }
  [art, wk, wks, sh].forEach(s => {
    const on = s === open;
    if (on && !s.classList.contains("open")) s.scrollTop = 0;
    s.classList.toggle("open", on);
    s.setAttribute("aria-hidden", !on);
  });
  document.body.classList.toggle("locked", !!open);
  setActive(open === art ? "artist" : (open === wk || open === wks) ? "works" : (open === sh) ? "shows" : null);
}
window.addEventListener("hashchange", route);

$("#prev").onclick = () => {
  location.hash = "work-" + (cur === 1 ? ARTWORKS.length : cur - 1);
  $("#work").scrollTo({ top: 0, behavior: "smooth" });
};
$("#next").onclick = () => {
  location.hash = "work-" + (cur === ARTWORKS.length ? 1 : cur + 1);
  $("#work").scrollTo({ top: 0, behavior: "smooth" });
};
document.addEventListener("keydown", e => {
  if (!$("#work").classList.contains("open")) return;
  if (e.key === "ArrowRight") $("#next").click();
  if (e.key === "ArrowLeft") $("#prev").click();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && document.querySelector(".sheet.open")) closeSheets();
});

/* ---------- nav active state ---------- */
const navBtns = [...document.querySelectorAll(".nav ul button")];
let forced = null;
function setActive(id) {
  forced = id;
  if (id) navBtns.forEach(b => b.classList.toggle("on", b.dataset.go === id));
  else spy();
}
function spy() {
  if (forced) return;
  const y = innerHeight * 0.45;
  let act = null;
  for (const id of ["intro", "works", "shows", "contact"]) {
    const el = document.getElementById(id);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.top < y && r.bottom > y) act = id;
  }
  if (act === "shows" && document.getElementById("contact").getBoundingClientRect().top < y) act = "contact";
  navBtns.forEach(b => b.classList.toggle("on", b.dataset.go === act));
}
addEventListener("scroll", spy, { passive: true });

/* ---------- contact form: Netlify Forms AJAX submit ---------- */
function encodeForm(data) {
  return Object.keys(data).map(k => encodeURIComponent(k) + "=" + encodeURIComponent(data[k])).join("&");
}
$("#form").addEventListener("submit", e => {
  e.preventDefault();
  const f = e.target, note = $("#formnote"), btn = f.querySelector(".send");
  note.classList.remove("ok");

  if (f.company.value) return; // honeypot tripped, silently drop

  if (!f.name.value.trim() || !/\S+@\S+\.\S+/.test(f.email.value) || !f.message.value.trim()) {
    note.textContent = "Add your name, a valid email, and a message to send your inquiry.";
    return;
  }

  btn.disabled = true;
  note.textContent = "Sending…";

  fetch("/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: encodeForm({
      "form-name": "inquiry",
      name: f.name.value,
      email: f.email.value,
      subject: f.subject.value,
      message: f.message.value,
    }),
  })
    .then(() => {
      note.textContent = "Inquiry sent — thank you, Brandon will reply personally.";
      note.classList.add("ok");
      f.reset();
    })
    .catch(() => {
      note.textContent = "Something went wrong sending that. Please email brandong@ekhostudio.co directly.";
    })
    .finally(() => { btn.disabled = false; });
});

/* ---------- page 1: fluted-glass ember field ---------- */
(() => {
  const cv = $("#flutes"), ctx = cv.getContext("2d");
  const off = document.createElement("canvas"), o = off.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let W, H, dpr, run = true, t = 0, px = .5, py = .5, tx = .5, ty = .5;
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    off.width = Math.ceil(W / 4); off.height = Math.ceil(H / 4);
  }
  function field() {
    const w = off.width, h = off.height;
    o.globalCompositeOperation = "source-over";
    o.fillStyle = "#000"; o.fillRect(0, 0, w, h);
    o.globalCompositeOperation = "lighter";
    const N = 46;
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1);
      const x = w * (.5 + .36 * Math.sin(k * Math.PI * 2.1 + t * .35) + .06 * Math.sin(t * .7 + k * 9));
      const y = h * (.06 + k * .9);
      const r = Math.min(w, h) * (.13 + .06 * Math.sin(t * .9 + k * 7));
      const a = .16 + .08 * Math.sin(t * 1.3 + k * 5);
      const g = o.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,96,24,${a})`);
      g.addColorStop(.45, `rgba(200,40,6,${a * .6})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      o.fillStyle = g; o.beginPath(); o.arc(x, y, r, 0, 7); o.fill();
    }
    const gx = px * w, gy = py * h, gr = Math.min(w, h) * .28;
    const g = o.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, "rgba(255,120,40,.35)"); g.addColorStop(1, "rgba(0,0,0,0)");
    o.fillStyle = g; o.beginPath(); o.arc(gx, gy, gr, 0, 7); o.fill();
  }
  function draw() {
    field();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.imageSmoothingEnabled = true;
    const s = Math.max(5, Math.round(W / 150)) * dpr, sx = off.width / cv.width, sy = off.height / cv.height;
    for (let x = 0; x < cv.width; x += s) {
      const wob = Math.sin(x * .013 + t * .6) * 18 * dpr;
      const srcX = (x - s * .9) * sx, srcW = s * 2.6 * sx;
      ctx.drawImage(off, Math.max(0, srcX), Math.max(0, wob * sy), srcW, off.height - Math.abs(wob * sy), x, 0, s, cv.height);
    }
  }
  let lastPointerAt = -Infinity;
  function loop() {
    if (!run) return;
    t += .012;
    // Drift the glow on its own whenever there's no recent pointer input —
    // keeps it moving on touch devices and whenever the mouse sits still.
    if (t - lastPointerAt > 2) {
      tx = .5 + .32 * Math.sin(t * .09);
      ty = .5 + .24 * Math.cos(t * .07);
    }
    px += (tx - px) * .04; py += (ty - py) * .04;
    draw(); requestAnimationFrame(loop);
  }
  size();
  addEventListener("resize", () => { size(); if (reduce) draw(); });
  addEventListener("pointermove", e => { tx = e.clientX / innerWidth; ty = e.clientY / innerHeight; lastPointerAt = t; }, { passive: true });
  if (reduce) { t = 2; draw(); }
  else {
    new IntersectionObserver(([en]) => { const was = run; run = en.isIntersecting; if (run && !was) loop(); }).observe($("#home"));
    loop();
  }
})();

loadContent().catch(err => {
  console.error(err);
  $("#main").insertAdjacentHTML("afterbegin", `<p style="padding:140px var(--pad) 0;color:#ff4d12">Couldn't load site content. Check that /content/*.json exist.</p>`);
});
