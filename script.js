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

/* ---------- slideshow — used for piece room photos and show galleries ----------
   1 photo: static. 2+ photos: cross-fades back and forth (ping-pong,
   not a loop) every 3s. Clicking an arrow stops the auto-advance for
   good. Each container tracks its own timer, so multiple slideshows
   on the page (or re-mounting the same one) never fight over one.
   `labels` is optional: one {title, n} per photo (n = piece number for
   data-go="work-n"), used only by the home page's mixed-piece slideshow
   so a visitor can see and open whichever piece is currently showing.
   `allowFullscreen` adds a button that opens the current photo set in
   the shared full-screen viewer (see mountLightbox below). */
function mountSlideshow(container, photos, alt, labels, allowFullscreen) {
  clearInterval(container._slideTimer);
  container._slideTimer = null;
  photos = (photos || []).filter(Boolean);
  if (!photos.length) { container.innerHTML = ""; return; }

  const caption = i => (labels && labels[i])
    ? `<a class="slide-caption" href="#work-${labels[i].n}" data-go="work-${labels[i].n}">${esc(labels[i].title)}</a>` : "";
  const expandIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg>`;
  const expandBtn = allowFullscreen
    ? `<button type="button" class="fullscreen-btn" aria-label="View full screen">${expandIcon}</button>` : "";

  if (photos.length === 1) {
    container.innerHTML = `<div class="stage"><img src="${esc(photos[0])}" alt="${esc(alt)}" loading="lazy">${caption(0)}${expandBtn}</div>`;
    if (allowFullscreen) {
      container.querySelector(".fullscreen-btn").onclick = () => lightbox.open(photos, alt, 0);
    }
    return;
  }

  const arrow = `<svg viewBox="0 0 22 10" fill="none" stroke="currentColor"><path d="M0 5h20M16 1l4 4-4 4"/></svg>`;
  container.innerHTML = `<div class="room-slides">
    ${photos.map((src, i) => `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" class="${i === 0 ? "active" : ""}">`).join("")}
    <button type="button" class="room-nav prev" aria-label="Previous photo">${arrow}</button>
    <button type="button" class="room-nav next" aria-label="Next photo">${arrow}</button>
    ${caption(0)}
    ${expandBtn}
  </div>`;

  const imgs = [...container.querySelectorAll(".room-slides img")];
  const captionEl = container.querySelector(".slide-caption");
  let idx = 0, dir = 1;
  function show(next) {
    imgs[idx].classList.remove("active");
    imgs[next].classList.add("active");
    idx = next;
    if (captionEl && labels && labels[idx]) {
      captionEl.textContent = labels[idx].title;
      captionEl.setAttribute("href", `#work-${labels[idx].n}`);
      captionEl.setAttribute("data-go", `work-${labels[idx].n}`);
    }
  }
  function tick() {
    let next = idx + dir;
    if (next >= imgs.length || next < 0) { dir *= -1; next = idx + dir; }
    show(next);
  }
  function manual(delta) {
    clearInterval(container._slideTimer);
    container._slideTimer = null;
    show((idx + delta + imgs.length) % imgs.length);
  }
  container.querySelector(".room-nav.prev").addEventListener("click", () => manual(-1));
  container.querySelector(".room-nav.next").addEventListener("click", () => manual(1));
  container._slideTimer = setInterval(tick, 3000);
  if (allowFullscreen) {
    container.querySelector(".fullscreen-btn").onclick = () => lightbox.open(photos, alt, idx);
  }
}

/* ---------- fullscreen photo viewer ----------
   One shared overlay reused by every slideshow that opts in (currently
   piece detail pages). Opens on whichever photo was active, loops
   prev/next like the slideshows do, closes on the X, backdrop click,
   or Escape. */
function mountLightbox() {
  const el = $("#lightbox");
  const imgEl = $("#lightbox-img");
  let photos = [], alt = "", idx = 0;
  function render() { imgEl.src = photos[idx]; imgEl.alt = alt; }
  function open(list, altText, startIdx) {
    photos = list; alt = altText; idx = startIdx || 0;
    render();
    el.classList.toggle("has-multiple", photos.length > 1);
    el.classList.add("open");
    el.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("lightbox-locked");
  }
  function close() {
    el.classList.remove("open");
    el.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("lightbox-locked");
  }
  function step(delta) { idx = (idx + delta + photos.length) % photos.length; render(); }
  $("#lightbox-close").onclick = close;
  $("#lightbox-prev").onclick = () => step(-1);
  $("#lightbox-next").onclick = () => step(1);
  el.addEventListener("click", e => { if (e.target === el) close(); });
  document.addEventListener("keydown", e => {
    if (!el.classList.contains("open")) return;
    if (e.key !== "Escape" && e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.stopImmediatePropagation();
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") step(-1);
    else step(1);
  });
  return { open, close, isOpen: () => el.classList.contains("open") };
}
const lightbox = mountLightbox();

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
  {
    const alt = ABOUT.artist_name || "Portrait of the artist";
    const mobileSrc = ABOUT.artist_photo_mobile || ABOUT.artist_photo;
    $("#artist-photo").innerHTML = `<div class="stage">
      <img class="photo-desktop" src="${esc(ABOUT.artist_photo)}" alt="${esc(alt)}" loading="lazy">
      <img class="photo-mobile" src="${esc(mobileSrc)}" alt="${esc(alt)}" loading="lazy">
    </div>`;
  }
  $("#bio-intro").innerHTML = nl2br(ABOUT.bio);
  $("#bio-rest").innerHTML = "";
  $("#fact-location").textContent = ABOUT.based_in || "";
  $("#fact-medium").textContent = ABOUT.medium || "";
  $("#fact-email").innerHTML = ABOUT.email ? `<a href="mailto:${esc(ABOUT.email)}">${esc(ABOUT.email)}</a>` : "";
  $("#fact-instagram").innerHTML = ABOUT.instagram ? `<a href="https://instagram.com/${esc((ABOUT.instagram || "").replace(/^@/, ""))}" target="_blank" rel="noopener">${esc(ABOUT.instagram)}</a>` : "";
  $("#footer-year").textContent = `© ${new Date().getFullYear()} ${ABOUT.artist_name ? ABOUT.artist_name.replace(/\n/g, " ") : ""}`.trim();
}

function renderHomeIntro() {
  $("#philo-1").textContent = ABOUT.philosophy || "";
  $("#philo-2").innerHTML = nl2br(ABOUT.philosophy_2 || "");

  // Home page preview row — driven by each piece's "Feature on home page"
  // checkbox in the CMS. More than 4 checked: only the first 4 (in Pieces
  // list order) are used. Fewer than 4: other pieces fill the rest.
  let glimpse = ARTWORKS.filter(p => p.featured_home).slice(0, 4);
  if (glimpse.length < 4) {
    glimpse = glimpse.concat(ARTWORKS.filter(p => !glimpse.includes(p))).slice(0, 4);
  }

  // Home hero art: a slideshow of pieces in a room, not the artist's own
  // portrait — gives a sense of the work in a home. Driven by each room
  // photo's own "Show in home page slideshow" checkbox in the CMS, across
  // every piece — independent of which pieces are featured above. Each
  // photo is labeled with its piece's name, linking to that piece, since
  // the slideshow can mix photos from several different pieces.
  let homeRoomPhotos = [], homeRoomLabels = [];
  ARTWORKS.forEach(p => {
    const n = ARTWORKS.indexOf(p) + 1;
    (Array.isArray(p.room_photos) ? p.room_photos : []).forEach(rp => {
      if (rp && rp.image && rp.home_slideshow) {
        homeRoomPhotos.push(rp.image);
        homeRoomLabels.push({ title: p.title, n });
      }
    });
  });
  // Nothing picked yet (e.g. brand new setup): fall back to the featured
  // pieces' room photos so the home page is never left without a hero.
  if (!homeRoomPhotos.length) {
    glimpse.forEach(p => {
      const n = ARTWORKS.indexOf(p) + 1;
      (Array.isArray(p.room_photos) ? p.room_photos : []).forEach(rp => {
        if (rp && rp.image) { homeRoomPhotos.push(rp.image); homeRoomLabels.push({ title: p.title, n }); }
      });
    });
  }
  mountSlideshow($("#intro-art"), homeRoomPhotos, "A piece from the collection, in a home", homeRoomLabels);

  $("#glimpse").innerHTML = glimpse.map((p, i) => {
    const n = ARTWORKS.indexOf(p) + 1;
    return `<button data-go="work-${n}" aria-label="${esc(p.title)}">${stage(p.photo, p.title)}<span class="glimpse-title">${esc(p.title)}</span></button>`;
  }).join("");

  $("#meet-artist-photo").innerHTML = stage(ABOUT.intro_photo, ABOUT.artist_name || "The artist");
  $("#meet-artist-name").innerHTML = esc(ABOUT.artist_name || "").replace(/\n/g, " ");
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
  const featureArrow = `<svg viewBox="0 0 22 10" fill="none" stroke="currentColor"><path d="M0 5h20M16 1l4 4-4 4"/></svg>`;
  if (featured.length) {
    upcomingWrap.innerHTML = featured.map(s => {
      const n = SHOWS.indexOf(s) + 1;
      return `
      <div class="feature">
        <div class="stage">
          <img src="${esc(s.photo)}" alt="${esc(s.title)} — exhibition photo" loading="lazy">
          ${featured.length > 1 ? `<button type="button" class="room-nav feature-nav prev" aria-label="Previous upcoming show">${featureArrow}</button>
          <button type="button" class="room-nav feature-nav next" aria-label="Next upcoming show">${featureArrow}</button>` : ""}
        </div>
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
    mountUpcomingCarousel();
  } else {
    upcomingWrap.innerHTML = "";
  }

  $("#past-wrap").hidden = past.length === 0;
  const pastArrow = `<svg viewBox="0 0 22 10" fill="none" stroke="currentColor"><path d="M0 5h20M16 1l4 4-4 4"/></svg>`;
  $("#past").innerHTML = past.map(s => {
    const n = SHOWS.indexOf(s) + 1;
    return `
    <div class="past-item">
      <a class="past-card" href="#show-${n}" data-go="show-${n}">
        <div class="stage">
          <img src="${esc(s.photo)}" alt="${esc(s.title)} — exhibition photo" loading="lazy">
          ${past.length > 1 ? `<button type="button" class="room-nav past-nav prev" aria-label="Previous show">${pastArrow}</button>
          <button type="button" class="room-nav past-nav next" aria-label="Next show">${pastArrow}</button>` : ""}
        </div>
        <h4>${esc(s.title)}</h4>
        <p>${esc(s.type)}${s.type ? "<br>" : ""}${esc(s.dates)}${s.city ? "<br>" + esc(s.city) : ""}</p>
      </a>
    </div>`;
  }).join("");
  mountPastCarousel();
  $("#past-foot").hidden = past.length === 0;

  // "View all shows" catalog — every show (upcoming and past), same card
  // style as the past-shows list above.
  $("#shows-all-intro").textContent = ABOUT.shows_intro || "";
  $("#shows-all-grid").innerHTML = SHOWS.map(s => {
    const n = SHOWS.indexOf(s) + 1;
    return `
    <a class="past-card" href="#show-${n}" data-go="show-${n}">
      ${stage(s.photo, `${s.title} — exhibition photo`)}
      <h4>${esc(s.title)}</h4>
      <p>${esc(s.type)}${s.type ? "<br>" : ""}${esc(s.dates)}${s.city ? "<br>" + esc(s.city) : ""}</p>
    </a>`;
  }).join("");
}

/* ---------- carousel height stabilizing ----------
   Each card's text (title, dates, etc.) can be a different length, so
   swapping which card is active can change the row's overall height —
   which shifts the nav arrows out from under the user's cursor between
   clicks. Measure the tallest card up front and lock the container to
   that height so switching cards never reflows the page. Re-measured
   on resize since text wrapping changes with viewport width. */
function stabilizeCarouselHeight(container, items) {
  if (items.length < 2) return;
  function measure() {
    items.forEach(item => { item.style.minHeight = ""; });
    let maxH = 0;
    items.forEach(item => {
      const prevDisplay = item.style.display;
      item.style.display = "grid";
      maxH = Math.max(maxH, item.getBoundingClientRect().height);
      item.style.display = prevDisplay;
    });
    items.forEach(item => { item.style.minHeight = maxH + "px"; });
  }
  measure();
  addEventListener("resize", measure);
}

/* ---------- upcoming shows: one-at-a-time carousel (all breakpoints) ----------
   When there's more than one "Upcoming"/"On view" show, only one .feature
   is shown at a time with prev/next arrows over the photo, same pattern
   as the past-shows carousel below. With a single upcoming show, nothing
   changes from before. Prev/next loop around (never-ending) in both
   directions. */
function mountUpcomingCarousel() {
  const container = $("#upcoming-wrap");
  const items = [...container.querySelectorAll(".feature")];
  if (!items.length) return;
  let idx = 0;
  function show(i) {
    idx = i;
    items.forEach((item, ii) => item.classList.toggle("active", ii === idx));
  }
  show(0);
  stabilizeCarouselHeight(container, items);
  container.onclick = e => {
    const prev = e.target.closest(".feature-nav.prev");
    const next = e.target.closest(".feature-nav.next");
    if (!prev && !next) return;
    e.preventDefault();
    e.stopPropagation();
    show((idx + (prev ? -1 : 1) + items.length) % items.length);
  };
}

/* ---------- past shows: windowed carousel ----------
   Mobile (<=860px): one .past-item visible at a time, prev/next buttons
   overlay the photo, same as the room-photo slideshow.
   Desktop (>860px): three .past-item visible at a time (a sliding window
   of 3, not paging by 3), with a single prev/next pair below the row —
   only shown once there are more than 3 past shows to scroll through. */
function mountPastCarousel() {
  const container = $("#past");
  const items = [...container.querySelectorAll(".past-item")];
  if (!items.length) return;
  const isDesktop = () => !matchMedia("(max-width:860px)").matches;
  let idx = 0;
  function show(i) {
    const windowSize = isDesktop() ? Math.min(3, items.length) : 1;
    const maxIdx = Math.max(0, items.length - windowSize);
    idx = Math.min(Math.max(0, i), maxIdx);
    items.forEach((item, ii) => item.classList.toggle("active", ii >= idx && ii < idx + windowSize));
  }
  function step(dir) { show(idx + dir); }
  show(0);
  container.onclick = e => {
    const prev = e.target.closest(".past-nav.prev");
    const next = e.target.closest(".past-nav.next");
    if (!prev && !next) return;
    e.preventDefault();
    e.stopPropagation();
    step(prev ? -1 : 1);
  };
  $("#past-rail-nav").classList.toggle("show", items.length > 3);
  $("#past-rail-prev").onclick = () => step(-1);
  $("#past-rail-next").onclick = () => step(1);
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
  mountSlideshow($("#s-gallery"), gallery, `${s.title} — exhibition photo`);

  $("#s-ask").onclick = e => {
    e.preventDefault();
    closeSheets(() => {
      go("contact");
      const f = $("#form");
      f.subject.value = `${s.title} Inquiry`;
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
  const roomPhotos = Array.isArray(p.room_photos) ? p.room_photos.map(rp => rp && rp.image).filter(Boolean) : [];
  const heroSlides = [p.photo, ...roomPhotos].filter(Boolean);
  mountSlideshow($("#d-hero"), heroSlides, p.title, undefined, true);
  $("#d-idx").textContent = String(n).padStart(2, "0") + " / " + String(ARTWORKS.length).padStart(2, "0");
  $("#d-title").textContent = p.title;
  $("#d-dim").textContent = p.dimensions || "";
  $("#d-mat").textContent = p.materials || "";
  $("#d-year").textContent = p.year || "";
  $("#d-price-label").hidden = !p.price;
  $("#d-price").hidden = !p.price;
  $("#d-price").textContent = p.price || "";
  $("#d-mean").textContent = p.description || "";

  $("#d-ask").onclick = e => {
    e.preventDefault();
    closeSheets(() => {
      go("contact");
      const f = $("#form");
      f.subject.value = `${p.title} Inquiry`;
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

// "artist", "works" and "shows-all" are full overlay pages, same as piece
// detail (work-N) and show detail (show-N).
const SHEET_ROUTES = new Set(["artist", "works", "shows-all"]);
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
  const art = $("#artist"), wk = $("#work"), wks = $("#works"), sh = $("#show"), shAll = $("#shows-all");
  let open = null;
  if (h === "artist") open = art;
  else if (h === "works") open = wks;
  else if (h === "shows-all") open = shAll;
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
  [art, wk, wks, sh, shAll].forEach(s => {
    const on = s === open;
    if (on && !s.classList.contains("open")) s.scrollTop = 0;
    s.classList.toggle("open", on);
    s.setAttribute("aria-hidden", !on);
  });
  document.body.classList.toggle("locked", !!open);
  setActive(open === art ? "artist" : (open === wk || open === wks) ? "works" : (open === sh || open === shAll) ? "shows-all" : null);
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
  if (!$("#work").classList.contains("open") || lightbox.isOpen()) return;
  if (e.key === "ArrowRight") $("#next").click();
  if (e.key === "ArrowLeft") $("#prev").click();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !lightbox.isOpen() && document.querySelector(".sheet.open")) closeSheets();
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

  // The home intro section reads as two nav items as you scroll through
  // it: the slideshow through the four-piece preview is "Works", and the
  // Meet the Artist block at the bottom is "About" — even though About's
  // own page is a separate sheet reached by clicking the nav link.
  const introEl = document.getElementById("intro");
  if (introEl) {
    const r = introEl.getBoundingClientRect();
    if (r.top < y && r.bottom > y) {
      const meetArtist = document.querySelector(".meet-artist");
      act = (meetArtist && meetArtist.getBoundingClientRect().top < y) ? "artist" : "works";
    }
  }

  for (const id of ["shows", "contact"]) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.classList.contains("sheet") && !el.classList.contains("open")) continue;
    const r = el.getBoundingClientRect();
    if (r.top < y && r.bottom > y) act = id;
  }
  if (act === "shows" && document.getElementById("contact").getBoundingClientRect().top < y) act = "contact";
  // The nav's Shows button now points at the shows-all catalog route,
  // but scroll-spy still tracks the inline #shows section by its own id.
  if (act === "shows") act = "shows-all";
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

/* ---------- page 1: EKHO glow ---------- */
/*
  EKHO glow: molten orange light moving behind vertical fluted glass.
  No libraries, no image files. Usage: const stop = mountEkhoGlow(canvasElement);

  How it works
    Pass 1 paints the soft light (LIGHTS) into a small texture, and bends it slowly over time.
    Pass 2 looks at that texture through glass ribs. Each rib acts as a lens, which makes
    the sawtooth edges and hairlines. The ribs never move. Only the light behind them does.
*/
function mountEkhoGlow(canvas, options) {
  const SETTINGS = Object.assign({
    speed: 1.0,        // 1 = as designed, 0.5 = half speed
    drift: 1.0,        // how far the light bends and sways
    pulse: 1.0,        // how strongly brightness travels along the shape
    brightness: 1.0,
    mouse: 1.0,        // how much the light reacts to the cursor, 0 = off
    ribs: 69,          // glass ribs across the original 3:4 artwork
    refraction: 1.0,   // length of the sawtooth edges
    maxPixelRatio: 2
  }, options);

  // Each row: centre x, centre y, radius x, radius y, rotation, brightness.
  // Units are artwork widths (the artwork is 1 wide and 1.333 tall). These values were
  // fitted to the original picture, so treat them as data and do not hand-edit them.
  const LIGHTS = new Float32Array([
      0.582, 0.176, 0.114, 0.110, 0.229, 0.214,
      0.299, 0.178, 0.130, 0.038, -0.745, 0.169,
      0.246, 0.180, 0.093, 0.191, 0.538, 0.061,
      0.382, 0.180, 0.095, 0.030, -0.223, 0.529,
      0.486, 0.186, 0.089, 0.057, 0.138, 1.396,
      0.632, 0.254, 0.070, 0.048, 0.374, 0.973,
      0.767, 0.269, 0.076, 0.223, 0.640, 0.092,
      0.709, 0.275, 0.069, 0.036, 0.758, 1.094,
      0.561, 0.310, 0.049, 0.038, -0.040, 0.244,
      0.801, 0.332, 0.051, 0.129, -0.515, 0.362,
      0.348, 0.349, 0.065, 0.122, 0.465, 0.217,
      0.525, 0.370, 0.080, 0.085, 0.054, 1.098,
      0.469, 0.385, 0.025, 0.101, 0.311, 0.438,
      0.671, 0.404, 0.086, 0.072, 0.140, 0.066,
      0.466, 0.484, 0.089, 0.077, -0.247, 1.019,
      0.274, 0.493, 0.055, 0.082, 0.594, 0.513,
      0.524, 0.514, 0.162, 0.124, 0.081, 0.218,
      0.443, 0.554, 0.031, 0.055, 0.228, 0.730,
      0.826, 0.571, 0.066, 0.116, -0.406, 0.113,
      0.184, 0.608, 0.059, 0.074, 0.417, 0.649,
      0.144, 0.652, 0.041, 0.101, 0.402, 0.895,
      0.234, 0.675, 0.240, 0.161, -0.097, 0.116,
      0.428, 0.747, 0.033, 0.065, 0.076, 0.788,
      0.090, 0.750, 0.088, 0.067, -0.143, 0.218,
      1.370, 0.772, 0.110, 0.048, -0.620, 0.170,
      0.825, 0.787, 0.102, 0.109, 0.476, 0.110,
      0.447, 0.820, 0.068, 0.080, -0.004, 0.926,
      0.096, 0.829, 0.050, 0.103, 0.200, 0.148,
      0.500, 0.841, 0.140, 0.134, -0.005, 0.380,
      0.710, 0.845, 0.114, 0.051, 0.625, 0.252,
      1.230, 0.872, 0.100, 0.048, -0.620, 0.270,
      0.540, 0.919, 0.083, 0.079, 0.034, 0.822,
      -0.055, 0.925, 0.085, 0.052, -0.950, 0.240,
      0.335, 0.958, 0.042, 0.100, 0.642, 0.232,
      1.100, 0.965, 0.095, 0.050, -0.620, 0.360,
      0.600, 0.983, 0.050, 0.061, -0.500, 0.881,
      0.644, 1.034, 0.058, 0.048, -0.048, 0.856,
      -0.160, 1.035, 0.100, 0.050, -0.720, 0.190,
      0.970, 1.047, 0.058, 0.090, 0.784, 0.389,
      0.905, 1.071, 0.108, 0.134, 0.036, 0.250,
      0.476, 1.076, 0.307, 0.104, 0.314, 0.078,
      0.680, 1.076, 0.056, 0.034, 0.256, 1.049,
      0.736, 1.121, 0.048, 0.031, 0.403, 0.949,
      0.878, 1.125, 0.045, 0.082, 0.902, 0.688,
      -0.300, 1.130, 0.110, 0.050, -0.520, 0.120,
      0.718, 1.166, 0.055, 0.026, -0.176, 0.622,
      0.801, 1.169, 0.054, 0.081, -0.172, 0.349,
      0.670, 1.171, 0.128, 0.025, -0.248, 0.543,
      0.197, 1.187, 0.077, 0.130, -0.743, 0.113,
      0.562, 1.213, 0.253, 0.061, -0.256, 0.225
  ]);
  const COUNT = LIGHTS.length / 6;

  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return function () {};   // very old browser: the black background stays

  const VERT = `#version 300 es
  void main() {
    vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  }`;

  const LIGHT_FRAG = `#version 300 es
  precision highp float;
  uniform vec2 uSize, uView;
  uniform float uTime, uDrift, uPulse, uNear, uStretch;
  uniform vec2 uMouse, uDrag;
  uniform vec4 uA[${COUNT}];   // centre, 1/radius
  uniform vec3 uB[${COUNT}];   // cos, sin, brightness
  out vec4 outColor;
  void main() {
    vec2 uv = gl_FragCoord.xy / uSize;
    vec2 p = vec2(0.5, 0.6667) + (vec2(uv.x, 1.0 - uv.y) - 0.5) * uView;
    float t = uTime;

    // Slow bend. The whole shape flexes as one ribbon.
    vec2 w;
    w.x = 0.050 * sin(p.y * 3.1 + t * 0.43 + 0.9 * sin(p.x * 2.3 - t * 0.21))
        + 0.022 * sin(p.y * 7.3 - t * 0.61 + p.x * 3.0);
    w.y = 0.042 * sin(p.x * 3.7 - t * 0.37 + 0.8 * sin(p.y * 2.1 + t * 0.19))
        + 0.016 * sin(p.x * 8.1 + t * 0.53 - p.y * 2.0);
    // Hold the dark gap behind the title steady.
    float gap = exp(-pow((p.y - 0.645) / 0.13, 2.0));
    w.y *= 1.0 - 0.65 * gap;
    vec2 q = p + w * uDrift;

    // Cursor: light close to it is drawn in, trails its movement, and warms a little.
    vec2 m = p - uMouse;
    float near = uNear * exp(-dot(m * vec2(uStretch, 1.0), m * vec2(uStretch, 1.0)) / 0.048);
    q += (m * 0.36 - uDrag) * near;

    float e = 0.0;
    for (int i = 0; i < ${COUNT}; i++) {
      vec2 d = q - uA[i].xy;
      vec2 r = vec2(uB[i].x * d.x + uB[i].y * d.y, -uB[i].y * d.x + uB[i].x * d.y) * uA[i].zw;
      e += uB[i].z * exp(-dot(r, r));
    }

    // Brightness travelling down through the shape.
    float wave = 0.24 * sin(q.y * 6.2 + q.x * 2.4 - t * 0.83)
               + 0.14 * sin(q.x * 7.0 - q.y * 2.2 + t * 0.57);
    e *= 1.0 + wave * uPulse;
    e = e * (1.0 + 0.38 * near) + 0.19 * near;
    outColor = vec4(sqrt(clamp(e, 0.0, 2.0) * 0.5), 0.0, 0.0, 1.0);
  }`;

  const GLASS_FRAG = `#version 300 es
  precision highp float;
  uniform sampler2D uLight;
  uniform vec2 uSize, uView;
  uniform float uRibs, uRefraction, uBrightness, uSeed;
  out vec4 outColor;
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float hash2(vec2 p) { vec3 a = fract(p.xyx * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }

  float lightAt(float x, float y) {          // artwork units
    vec2 uv = (vec2(x, y) - vec2(0.5, 0.6667)) / uView;
    float s = texture(uLight, vec2(uv.x, -uv.y) + 0.5).r;
    return s * s * 2.0;
  }

  float throughGlass(float x, float y) {
    float c = x * uRibs;
    float id = floor(c);
    float u = (c - id) * 2.0 - 1.0;          // -1 left edge of rib, +1 right edge
    float k = mix(0.75, 1.25, hash(id + 400.0));
    // Sideways bend: gentle in the middle of a rib, extreme at its edges.
    float bend = 0.8 * u + 1.15 * k * u * pow(abs(u), 1.5) / sqrt(1.06 - u * u);
    // Vertical smear, also strongest at the edges.
    float smear = 2.7 * k * pow(abs(u), 1.3);
    // Fine streaks inside each rib, so the glass looks cast and not computed.
    float ph = hash(id + 30.0) * 6.283;
    float streak = sin(u * 7.0 + ph) * 0.6 + sin(u * 13.0 - ph * 2.0) * 0.4;
    bend += 0.45 * streak;
    smear *= 1.0 + 0.40 * streak;
    float r = uRefraction / uRibs;
    float a = lightAt(x + bend * r, y + smear * r);
    float b = lightAt(x + bend * r, y - smear * r);
    float m = lightAt(x + bend * r, y);
    float e = mix(0.3 * (a + b) + 0.4 * m, max(max(a, b), m), 0.30);
    e *= 1.0 - 0.10 * smoothstep(0.86, 1.0, abs(u));        // groove between ribs
    e *= mix(0.94, 1.06, hash(id + 90.0));
    return e;
  }

  vec3 molten(float e) {                     // black, deep red, orange, amber
    e = e / pow(1.0 + pow(e / 1.6, 8.0), 0.125);            // soft ceiling
    float g = 0.175 * pow(e, 1.8);
    float h = e - 1.0;
    float m = 0.5 * (g + h + sqrt((g - h) * (g - h) + 0.004));
    return vec3(min(e - m, 1.0), m, 0.004 + 0.008 * e);
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / uSize;
    float px = uView.x / uSize.x;
    float x = 0.5 + (uv.x - 0.5) * uView.x;
    float y = 0.6667 + (0.5 - uv.y) * uView.y;
    float e = 0.0;
    for (int i = 0; i < 4; i++) e += throughGlass(x + (float(i) - 1.5) * 0.25 * px, y);
    vec3 col = molten(e * 0.25 * uBrightness);
    // Fine noise so the dark fades do not show bands.
    float n = hash2(gl_FragCoord.xy + uSeed) + hash2(gl_FragCoord.yx + uSeed + 17.0) - 1.0;
    outColor = vec4(col + n / 255.0, 1.0);
  }`;

  function program(fragment) {
    const pr = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fragment]].forEach(function (s) {
      const sh = gl.createShader(s[0]);
      gl.shaderSource(sh, s[1]); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(pr, sh);
    });
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    const u = {};
    const n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(pr, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(pr, a); }
    return { pr: pr, u: u };
  }

  let light, glass, tex, fbo, lw = 0, lh = 0, view = [1, 1.3333];

  function setup() {
    const half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    light = program(LIGHT_FRAG);
    glass = program(GLASS_FRAG);
    gl.bindVertexArray(gl.createVertexArray());

    const a = new Float32Array(COUNT * 4), b = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      const o = i * 6;
      a.set([LIGHTS[o], LIGHTS[o + 1], 1 / LIGHTS[o + 2], 1 / LIGHTS[o + 3]], i * 4);
      b.set([Math.cos(LIGHTS[o + 4]), Math.sin(LIGHTS[o + 4]), LIGHTS[o + 5]], i * 3);
    }
    gl.useProgram(light.pr);
    gl.uniform4fv(light.u.uA, a);
    gl.uniform3fv(light.u.uB, b);

    tex = gl.createTexture(); fbo = gl.createFramebuffer();
    setup.format = half ? [gl.RGBA16F, gl.HALF_FLOAT] : [gl.RGBA8, gl.UNSIGNED_BYTE];
    lw = lh = 0;
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, SETTINGS.maxPixelRatio);
    const w = Math.max(1, Math.round(box.width * dpr)), h = Math.max(1, Math.round(box.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    // Fit the artwork to any screen: spreads out on wide screens, narrows on phones.
    const k = (w / h) / 0.75;
    view = [Math.pow(k, 0.43), 1.3333 * Math.pow(Math.max(k, 1), -0.10)];
    const nw = 288, nh = Math.max(96, Math.min(512, Math.round(nw * view[1] / view[0])));
    if (nw !== lw || nh !== lh) {
      lw = nw; lh = nh;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, setup.format[0], lw, lh, 0, gl.RGBA, setup.format[1], null);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
       [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
        .forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    }
  }

  // Cursor, in artwork units. x/y follow the real position (tx/ty) with a soft lag, and
  // the lag itself (dx/dy) is what pulls the light along. Touch input is ignored.
  const mouse = { x: 0.5, y: 0.6667, tx: 0.5, ty: 0.6667, dx: 0, dy: 0, near: 0, over: false };
  function onMove(e) {
    if (e.pointerType === 'touch') return;
    const b = canvas.getBoundingClientRect();
    const u = (e.clientX - b.left) / b.width, v = (e.clientY - b.top) / b.height;
    mouse.over = u >= 0 && u <= 1 && v >= 0 && v <= 1;
    if (!mouse.over) return;
    mouse.tx = 0.5 + (u - 0.5) * view[0];
    mouse.ty = 0.6667 + (v - 0.5) * view[1];
    if (mouse.near < 0.02) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
  }
  function onLeave() { mouse.over = false; }
  function moveMouse(dt) {
    const follow = 1 - Math.exp(-dt * 4.0);
    mouse.x += (mouse.tx - mouse.x) * follow;
    mouse.y += (mouse.ty - mouse.y) * follow;
    mouse.near += ((mouse.over ? 1 : 0) - mouse.near) * (1 - Math.exp(-dt * 2.2));
    const lx = mouse.tx - mouse.x, ly = mouse.ty - mouse.y;
    const limit = 0.95 / (1 + Math.hypot(lx, ly) / 0.14);   // quick flicks stay gentle
    mouse.dx = lx * limit; mouse.dy = ly * limit;
  }

  function draw(t) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, lw, lh);
    gl.useProgram(light.pr);
    gl.uniform2f(light.u.uSize, lw, lh);
    gl.uniform2f(light.u.uView, view[0], view[1]);
    gl.uniform1f(light.u.uTime, t);
    gl.uniform1f(light.u.uDrift, SETTINGS.drift);
    gl.uniform1f(light.u.uPulse, SETTINGS.pulse);
    gl.uniform1f(light.u.uStretch, (canvas.width / view[0]) / (canvas.height / view[1]));
    gl.uniform1f(light.u.uNear, mouse.near * SETTINGS.mouse);
    gl.uniform2f(light.u.uMouse, mouse.x, mouse.y);
    gl.uniform2f(light.u.uDrag, mouse.dx, mouse.dy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(glass.pr);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform2f(glass.u.uSize, canvas.width, canvas.height);
    gl.uniform2f(glass.u.uView, view[0], view[1]);
    gl.uniform1f(glass.u.uRibs, SETTINGS.ribs);
    gl.uniform1f(glass.u.uRefraction, SETTINGS.refraction);
    gl.uniform1f(glass.u.uBrightness, SETTINGS.brightness);
    gl.uniform1f(glass.u.uSeed, (t * 60) % 251);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // Clock: only advances while the canvas is on screen and the tab is visible.
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let time = 0, last = 0, raf = 0, onScreen = true, dead = false;
  function frame(now) {
    raf = 0;
    if (dead || gl.isContextLost()) return;
    const dt = last ? Math.min(now - last, 100) / 1000 : 0;
    time += dt * SETTINGS.speed;
    moveMouse(dt);
    last = now;
    draw(time);
    if (!still.matches && onScreen && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function wake() { last = 0; if (!raf && !dead) raf = requestAnimationFrame(frame); }

  setup(); resize(); wake();
  const ro = new ResizeObserver(function () { resize(); wake(); }); ro.observe(canvas);
  const io = new IntersectionObserver(function (e) { onScreen = e[e.length - 1].isIntersecting; if (onScreen) wake(); }); io.observe(canvas);
  const lost = function (e) { e.preventDefault(); };
  const restored = function () { setup(); resize(); wake(); };
  window.addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  document.addEventListener('visibilitychange', wake);
  still.addEventListener('change', wake);
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);

  const stop = function () {
    dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
    window.removeEventListener('pointermove', onMove);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('visibilitychange', wake);
    still.removeEventListener('change', wake);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', restored);
  };
  stop.drawAt = function (t) { cancelAnimationFrame(raf); raf = 0; dead = true; resize(); draw(t); };  // draws one exact moment
  stop.settings = SETTINGS;
  return stop;
}

const ekhoGlow = mountEkhoGlow($("#flutes"));
const gateFlutes = document.getElementById("gate-flutes");
if (gateFlutes) mountEkhoGlow(gateFlutes);

loadContent().catch(err => {
  console.error(err);
  $("#main").insertAdjacentHTML("afterbegin", `<p style="padding:140px var(--pad) 0;color:#ff4d12">Couldn't load site content. Check that /content/*.json exist.</p>`);
});

/* ---------- glimpse row: grows in as it scrolls into view, capped at full size ---------- */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
  if (reduce) return;
  let items = [], ticking = false;
  // Cached, not read live in update(): on mobile, innerHeight fluctuates
  // during scroll as the browser's address bar collapses/expands, which
  // made the growth progress jump/glitch frame to frame. Only refresh it
  // on a genuine (debounced) resize, not on every scroll tick.
  let vh = innerHeight;
  function refresh() { items = [...document.querySelectorAll(".glimpse-row button")]; }
  function update() {
    // Below 600px the row is two columns with generous row-gap, so each
    // piece can grow from small up to its true full size with no risk of
    // overlapping a neighbor. Wider (4-across) layouts keep growth more
    // modest to avoid pieces colliding.
    const narrow = innerWidth < 600;
    const MIN_SCALE = narrow ? 0.45 : 0.65, MAX_SCALE = narrow ? 1.0 : 1.25;
    const start = vh, end = vh * 0.55;
    for (const el of items) {
      const r = el.getBoundingClientRect();
      const center = r.top + r.height / 2;
      let p = (start - center) / (start - end);
      p = Math.max(0, Math.min(1, p));
      el.style.setProperty("--grow-scale", MIN_SCALE + p * (MAX_SCALE - MIN_SCALE));
    }
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { update(); ticking = false; });
  }
  new MutationObserver(() => { refresh(); update(); }).observe($("#glimpse"), { childList: true });
  refresh();
  addEventListener("scroll", onScroll, { passive: true });
  let resizeTimer;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { vh = innerHeight; update(); }, 150);
  });
  update();
})();
