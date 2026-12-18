/* CKSPORTS static store: catalog, routing, quick view. Data comes from assets/products.json. */
(function () {
  "use strict";
  var VERSION = "20261209ag";
  // Product photos are served with a 10-minute browser cache and keep the same file name when replaced,
  // so tag every product/cover image URL with the site version to make replacements show immediately.
  function vurl(u) { return u ? u + (u.indexOf("?") >= 0 ? "&" : "?") + "v=" + VERSION : u; }
  // Copy for each sport. To add a sport: add it in web-tools/build_catalog.py (SPORTS), add a hero image
  // assets/img/hero-<id>.webp (+ -sm.webp), and optionally a line here. Menus, tiles and pages build themselves.
  var SPORT_COPY = {
    swimming: { kicker: "Pool & open water", title: "Swimming", line: "Goggles, caps, swimwear, fins and training gear for every lap." },
    pickleball: { kicker: "Court ready", title: "Pickleball", line: "Paddles, balls, bags, grips and court gear for every level." }
  };
  var DATA = null, BY_ID = {}, BY_SLUG = {};
  var state = { sport: null, cat: "all", q: "", sort: "featured", stock: false };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function peso(n) {
    var v = Number(n), neg = v < 0; v = Math.abs(v);
    var parts = (Math.round(v * 100) / 100).toFixed(v % 1 ? 2 : 0).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? "-" : "") + "₱" + parts.join(".");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function sportOf(id) { return (DATA.sports || []).filter(function (s) { return s.id === id; })[0] || null; }
  function copyOf(s) { return SPORT_COPY[s.id] || { kicker: s.kicker || "Shop", title: s.name, line: s.line || ("Shop " + s.name + " gear at CKSPORTS.") }; }
  function hasHero(s) { return s.hero !== false; }
  // Sports that share a Messenger page are grouped (swimming has its own page; the rest go to CKSPORTS Supplies Trading).
  function messengerGroups() {
    var g = [], by = {};
    DATA.sports.forEach(function (s) { if (!by[s.messenger]) { by[s.messenger] = { url: s.messenger, sports: [] }; g.push(by[s.messenger]); } by[s.messenger].sports.push(s); });
    g.forEach(function (x) { x.name = x.sports.length === 1 ? x.sports[0].name : x.sports[0].name + " & all other sports"; });
    return g;
  }
  function priceText(p) {
    var inStockPrices = p.variants.filter(function (v) { return v.inStock; }).map(function (v) { return v.price; });
    var pool = inStockPrices.length ? inStockPrices : p.variants.map(function (v) { return v.price; });
    var lo = Math.min.apply(null, pool), hi = Math.max.apply(null, pool);
    return lo === hi ? peso(lo) : peso(lo) + " – " + peso(hi);
  }
  function placeholderHTML(small) {
    return '<div class="ph"><img src="assets/img/logo-white-sm.webp" alt="" width="360" height="85" loading="lazy" decoding="async">' +
      (small ? "" : "<small>Photo coming soon</small>") + "</div>";
  }
  function mediaHTML(p, lazy) {
    if (!p.image) return placeholderHTML(false);
    return '<img src="' + esc(vurl(p.image.thumb)) + '" srcset="' + esc(vurl(p.image.thumb)) + " 480w, " + esc(vurl(p.image.src)) + ' 900w" ' +
      'sizes="(min-width:1200px) 22vw, (min-width:900px) 25vw, (min-width:600px) 33vw, 50vw" ' +
      'width="' + p.image.w + '" height="' + p.image.h + '" alt="' + esc(p.name) + '"' + (lazy ? ' loading="lazy"' : "") +
      ' decoding="async" onerror="this.onerror=null;this.parentNode.classList.add(\'img-failed\');this.outerHTML=window.CK.placeholderHTML(false)">';
  }
  function optLabel(p) {
    if (p.variants.length < 2) return "";
    return (p.option || "option").toLowerCase();
  }
  function cardHTML(p, lazy) {
    var single = p.variants.length === 1;
    var btn;
    if (!p.inStock) btn = '<button class="btn btn-outline card-btn" data-qv="' + p.id + '">Sold out · View</button>';
    else if (single) btn = '<button class="btn btn-dark card-btn" data-add="' + p.id + '">Add to order</button>';
    else btn = '<button class="btn btn-dark card-btn" data-qv="' + p.id + '">Choose ' + esc(optLabel(p)) + "</button>";
    var meta = p.variants.length > 1 ? '<span class="card-meta">' + p.variants.length + " " + esc(optLabel(p) === "size" ? "sizes" : optLabel(p) === "color" ? "colors" : "options") + "</span>" : "";
    return '<article class="card' + (p.inStock ? "" : " is-soldout") + '" data-id="' + p.id + '">' +
      '<button class="card-media" data-qv="' + p.id + '" aria-label="Quick view: ' + esc(p.name) + '">' + mediaHTML(p, lazy) +
      (p.inStock ? "" : '<span class="badge sold">Sold out</span>') + "</button>" +
      '<div class="card-body"><span class="card-cat">' + esc(p.category) + '</span>' +
      '<h3 class="card-name"><button data-qv="' + p.id + '">' + esc(p.name) + "</button></h3>" + meta +
      '<span class="card-price">' + priceText(p) + "</span>" + btn + "</div></article>";
  }

  /* ---------- static chrome built from data ---------- */
  function buildChrome() {
    var sports = DATA.sports;
    var count = function (s) { return DATA.products.filter(function (p) { return p.sport === s.id; }).length; };
    $("#sport-dropdown").innerHTML = sports.map(function (s) {
      return '<a role="menuitem" href="#/' + s.id + '">' + esc(s.name) + "<small>" + count(s) + " items</small></a>";
    }).join("");
    $("#mobile-sports").innerHTML = sports.map(function (s) { return '<a href="#/' + s.id + '">' + esc(s.name) + "</a>"; }).join("");
    $("#footer-sports").innerHTML = sports.map(function (s) { return '<a href="#/' + s.id + '">' + esc(s.name) + "</a>"; }).join("");
    var msgIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" style="fill:#fff;stroke:none"><path d="M12 2C6.4 2 2 6.1 2 11.6c0 2.9 1.2 5.4 3.2 7.1V22l3-1.6c1.2.3 2.4.5 3.8.5 5.6 0 10-4.1 10-9.4S17.6 2 12 2zm1 12.6-2.6-2.7-5 2.7 5.5-5.8 2.6 2.7 5-2.7-5.5 5.8z"/></svg>';
    $("#contact-messenger").innerHTML = messengerGroups().map(function (s) {
      return '<a class="msg-card" href="' + esc(s.url) + '" target="_blank" rel="noopener"><span class="msg-icon">' + msgIcon +
        "</span><span><strong>" + esc(s.name) + " orders</strong><small>Message us on Facebook Messenger</small></span></a>";
    }).join("");
    $("#footer-messenger").innerHTML = messengerGroups().map(function (s) {
      return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.name) + " on Messenger</a>";
    }).join("");
    $("#hero").innerHTML = sports.filter(hasHero).map(function (s, i) {
      var c = copyOf(s), H = i === 0 ? "h1" : "h2";
      return '<a class="hero-panel" href="#/' + s.id + '">' +
        '<img src="assets/img/hero-' + s.id + '-sm.webp" srcset="assets/img/hero-' + s.id + '-sm.webp 760w, assets/img/hero-' + s.id + '.webp 1280w" sizes="(min-width:900px) 50vw, 100vw" width="1280" height="720" alt=""' + (i ? ' loading="lazy"' : ' fetchpriority="high"') + ' decoding="async">' +
        '<div class="hero-copy"><span class="kicker">' + esc(c.kicker) + "</span><" + H + ">" + esc(c.title) + "</" + H + "><p>" + esc(c.line) + '</p><span class="btn btn-white">Shop ' + esc(s.name) + "</span></div></a>";
    }).join("");
    $("#category-groups").innerHTML = sports.map(function (s) {
      return '<div class="cat-group"><div class="cat-group-head"><h3>' + esc(s.name) + '</h3><a href="#/' + s.id + '">Shop all →</a></div><div class="cat-tiles">' +
        s.categories.map(function (c) {
          return '<a class="cat-tile' + (c.cover ? "" : " no-img") + '" href="#/' + s.id + "?cat=" + c.slug + '">' +
            (c.cover ? '<img src="' + esc(vurl(c.cover)) + '" alt="" loading="lazy" decoding="async" width="480" height="480">' : "") +
            '<span class="cat-label"><strong>' + esc(c.name) + "</strong><span>" + c.count + "</span></span></a>";
        }).join("") + "</div></div>";
    }).join("");
    $("#featured-grid").innerHTML = (DATA.featured || []).map(function (id) { return BY_ID[id] ? cardHTML(BY_ID[id], true) : ""; }).join("");
    var y = $("#year"); if (y) y.textContent = String(new Date().getFullYear());
  }

  /* ---------- routing ---------- */
  function parseHash() {
    var h = (location.hash || "#/").replace(/^#\/?/, "");
    var qi = h.indexOf("?"), path = qi >= 0 ? h.slice(0, qi) : h, qs = qi >= 0 ? h.slice(qi + 1) : "";
    var params = {};
    qs.split("&").forEach(function (kv) { if (!kv) return; var p = kv.split("="); params[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || "").replace(/\+/g, " ")); });
    return { path: path.replace(/\/$/, ""), params: params };
  }
  function setActiveNav(key) {
    $$(".main-nav > a").forEach(function (a) { a.classList.toggle("active", a.getAttribute("data-nav") === key); });
    $("#shop-toggle").classList.toggle("active", key === "shop");
  }
  function route() {
    closeMobileNav();
    var r = parseHash();
    var sport = sportOf(r.path);
    if (sport) {
      state.sport = sport.id;
      state.cat = r.params.cat && sport.categories.some(function (c) { return c.slug === r.params.cat; }) ? r.params.cat : "all";
      state.q = r.params.q || "";
      state.sort = ["featured", "price-asc", "price-desc", "name"].indexOf(r.params.sort) >= 0 ? r.params.sort : "featured";
      state.stock = r.params.stock === "1";
      $("#view-home").hidden = true; $("#view-shop").hidden = false;
      renderShopHead(sport); renderShop();
      setActiveNav("shop");
      document.title = sport.name + " | CKSPORTS Supplies Trading";
      window.scrollTo(0, 0);
      return;
    }
    $("#view-shop").hidden = true; $("#view-home").hidden = false;
    document.title = "CKSPORTS Supplies Trading | Swimming, Pickleball & Sports Gear, Valencia City";
    var anchors = { about: "about", contact: "contact", shipping: "shipping" };
    if (anchors[r.path]) {
      setActiveNav(r.path === "shipping" ? "" : r.path);
      var el = document.getElementById(anchors[r.path]);
      if (el) requestAnimationFrame(function () { el.scrollIntoView({ behavior: "auto", block: "start" }); });
    } else {
      setActiveNav("home");
      window.scrollTo(0, 0);
    }
  }
  function writeHash() {
    var p = [];
    if (state.cat !== "all") p.push("cat=" + encodeURIComponent(state.cat));
    if (state.q) p.push("q=" + encodeURIComponent(state.q));
    if (state.sort !== "featured") p.push("sort=" + state.sort);
    if (state.stock) p.push("stock=1");
    var h = "#/" + state.sport + (p.length ? "?" + p.join("&") : "");
    if (location.hash !== h) history.replaceState(null, "", h);
  }

  /* ---------- shop ---------- */
  function renderShopHead(s) {
    var c = copyOf(s);
    $("#shop-hero").classList.toggle("no-photo", !hasHero(s));
    $("#shop-hero").innerHTML = (hasHero(s) ? '<img src="assets/img/hero-' + s.id + '-sm.webp" srcset="assets/img/hero-' + s.id + '-sm.webp 760w, assets/img/hero-' + s.id + '.webp 1280w" sizes="100vw" alt="" width="1280" height="720" decoding="async">' : "") +
      '<div class="wrap"><p class="crumbs"><a href="#/">Home</a> / Shop by Sport</p><h1>' + esc(s.name) + "</h1><p>" + esc(c.line) + "</p></div>";
    $("#shop-search").placeholder = "Search " + s.name.toLowerCase();
    $("#shop-search").value = state.q;
    $("#shop-sort").value = state.sort;
    $("#shop-instock").checked = state.stock;
    var total = DATA.products.filter(function (p) { return p.sport === s.id; }).length;
    $("#shop-chips").innerHTML = '<button class="chip" data-cat="all">All<span>' + total + "</span></button>" +
      s.categories.map(function (c) { return '<button class="chip" data-cat="' + c.slug + '">' + esc(c.name) + "<span>" + c.count + "</span></button>"; }).join("");
  }
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function filtered() {
    var q = norm(state.q).trim(), terms = q ? q.split(/\s+/) : [];
    var list = DATA.products.filter(function (p) {
      if (p.sport !== state.sport) return false;
      if (state.cat !== "all" && p.categorySlug !== state.cat) return false;
      if (state.stock && !p.inStock) return false;
      if (terms.length) {
        var hay = norm(p.name + " " + p.category + " " + p.variants.map(function (v) { return v.label; }).join(" "));
        for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) < 0) return false;
      }
      return true;
    });
    var minP = function (p) { return Math.min.apply(null, p.variants.map(function (v) { return v.price; })); };
    var sp = sportOf(state.sport), catIdx = {};
    sp.categories.forEach(function (c, i) { catIdx[c.slug] = i; });
    var featRank = function (p) { return (p.inStock ? 0 : 2) + (p.image ? 0 : 1); };
    var cmp = {
      "featured": function (a, b) { return featRank(a) - featRank(b) || catIdx[a.categorySlug] - catIdx[b.categorySlug] || a._i - b._i; },
      "price-asc": function (a, b) { return minP(a) - minP(b) || a.name.localeCompare(b.name); },
      "price-desc": function (a, b) { return minP(b) - minP(a) || a.name.localeCompare(b.name); },
      "name": function (a, b) { return a.name.localeCompare(b.name); }
    }[state.sort];
    return list.sort(cmp);
  }
  function renderShop() {
    $$("#shop-chips .chip").forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-cat") === state.cat ? "true" : "false"); });
    var list = filtered();
    $("#shop-grid").innerHTML = list.map(function (p, i) { return cardHTML(p, i > 7); }).join("");
    $("#shop-count").textContent = list.length + (list.length === 1 ? " product" : " products");
    $("#shop-empty").hidden = list.length > 0;
    writeHash();
  }

  /* ---------- quick view ---------- */
  var qv = { p: null, v: null, img: 0, lastFocus: null };
  function renderQVMedia() {
    var p = qv.p, imgs = p.images && p.images.length ? p.images : (p.image ? [p.image] : []);
    if (!imgs.length) { $("#qv-media").innerHTML = placeholderHTML(false); return; }
    var i = Math.max(0, Math.min(imgs.length - 1, qv.img || 0)), m = imgs[i];
    var h = '<img src="' + esc(vurl(m.src)) + '" width="' + m.w + '" height="' + m.h + '" alt="' + esc(p.name) + '" decoding="async">';
    if (imgs.length > 1) {
      h += '<div class="qv-thumbs" role="group" aria-label="Product photos">' + imgs.map(function (x, k) {
        return '<button type="button" class="qv-thumb" data-qv-img="' + k + '" aria-label="Photo ' + (k + 1) + ' of ' + imgs.length + '" aria-pressed="' + (k === i ? "true" : "false") + '">' +
          '<img src="' + esc(vurl(x.thumb)) + '" alt="" width="44" height="44" loading="lazy"></button>';
      }).join("") + "</div>";
    }
    $("#qv-media").innerHTML = h;
  }
  function openQuickView(id) {
    var p = BY_ID[id]; if (!p) return;
    qv.p = p; qv.lastFocus = document.activeElement;
    var first = p.variants.filter(function (v) { return v.inStock; })[0] || p.variants[0];
    qv.v = first;
    var sp = sportOf(p.sport);
    qv.img = typeof first.img === "number" ? first.img : 0;
    renderQVMedia();
    $("#qv-cat").textContent = (sp ? sp.name + " · " : "") + p.category;
    $("#qv-name").textContent = p.name;
    var opts = "";
    if (p.variants.length > 1 || (p.variants[0] && p.variants[0].label)) {
      opts = '<p class="opt-label">' + esc(p.option || "Option") + '<span id="qv-opt-val"></span></p><div class="opts" role="group" aria-label="' + esc(p.option || "Option") + '">' +
        p.variants.map(function (v) {
          return '<button type="button" class="opt' + (v.inStock ? "" : " out") + '" data-variant="' + v.id + '" aria-pressed="false"' +
            (v.inStock ? "" : ' title="Sold out"') + ">" + esc(v.label || "Standard") + "</button>";
        }).join("") + "</div>";
    }
    $("#qv-options").innerHTML = opts;
    $("#qv-desc").innerHTML = p.description.map(function (d) { return "<p>" + esc(d) + "</p>"; }).join("");
    $("#qv-qty").value = "1";
    syncQV();
    $("#quick-view").hidden = false;
    document.body.classList.add("no-scroll");
    setTimeout(function () { var c = $("#quick-view .modal-close"); if (c) c.focus(); }, 30);
  }
  function syncQV() {
    var p = qv.p, v = qv.v;
    $$("#qv-options .opt").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-variant") === v.id ? "true" : "false"); });
    var ov = $("#qv-opt-val"); if (ov) ov.textContent = v.label + (v.inStock ? "" : " — sold out");
    $("#qv-price").innerHTML = peso(v.price) + (v.inStock ? "" : "<small>Sold out</small>");
    var add = $("#qv-add");
    var ask = $("#qv-ask");
    if (ask) ask.remove();
    if (v.inStock) { add.disabled = false; add.textContent = "Add to order"; }
    else {
      add.disabled = true; add.textContent = "Sold out";
      var sp = sportOf(p.sport);
      if (sp) {
        var t = "Hi CKSPORTS! Is this available again? " + p.name + (v.label ? " — " + v.label : "");
        $(".qv-note").insertAdjacentHTML("beforebegin", '<a id="qv-ask" class="text-link qv-ask" target="_blank" rel="noopener" href="' + esc(sp.messenger + "?text=" + encodeURIComponent(t)) + '">Ask about restock on Messenger →</a>');
      }
    }
  }
  function closeQuickView() {
    $("#quick-view").hidden = true;
    if ($("#order-drawer").getAttribute("aria-hidden") !== "false") document.body.classList.remove("no-scroll");
    if (qv.lastFocus && qv.lastFocus.focus) qv.lastFocus.focus();
  }

  /* ---------- mobile nav ---------- */
  function closeMobileNav() {
    var m = $("#mobile-nav"); if (!m) return;
    m.hidden = true; $("#menu-toggle").setAttribute("aria-expanded", "false");
    if ($("#quick-view").hidden && $("#order-drawer").getAttribute("aria-hidden") !== "false") document.body.classList.remove("no-scroll");
  }

  /* ---------- events ---------- */
  var searchTimer;
  document.addEventListener("click", function (e) {
    var t = e.target;
    var qvBtn = t.closest("[data-qv]");
    if (qvBtn) { e.preventDefault(); openQuickView(qvBtn.getAttribute("data-qv")); return; }
    var addBtn = t.closest("[data-add]");
    if (addBtn) {
      var p = BY_ID[addBtn.getAttribute("data-add")];
      if (p && window.CKCart) window.CKCart.add(p, p.variants[0], 1);
      return;
    }
    if (t.closest("[data-close]")) { closeQuickView(); return; }
    var opt = t.closest("#qv-options .opt");
    if (opt && qv.p) {
      qv.v = qv.p.variants.filter(function (v) { return v.id === opt.getAttribute("data-variant"); })[0] || qv.v;
      if (typeof qv.v.img === "number" && qv.v.img !== qv.img) { qv.img = qv.v.img; renderQVMedia(); }
      syncQV(); return;
    }
    var th = t.closest("[data-qv-img]");
    if (th && qv.p) { qv.img = parseInt(th.getAttribute("data-qv-img"), 10) || 0; renderQVMedia(); return; }
    var q = t.closest("[data-qv-qty]");
    if (q) { var inp = $("#qv-qty"); var n = (parseInt(inp.value, 10) || 1) + parseInt(q.getAttribute("data-qv-qty"), 10); inp.value = String(Math.max(1, Math.min(99, n))); return; }
    if (t.closest("#qv-add") && qv.p && qv.v && qv.v.inStock) {
      var n2 = Math.max(1, Math.min(99, parseInt($("#qv-qty").value, 10) || 1));
      if (window.CKCart) window.CKCart.add(qv.p, qv.v, n2);
      closeQuickView();
      return;
    }
    var chip = t.closest("#shop-chips .chip");
    if (chip) { state.cat = chip.getAttribute("data-cat"); renderShop(); return; }
    if (t.closest("#shop-reset")) { state.cat = "all"; state.q = ""; state.stock = false; $("#shop-search").value = ""; $("#shop-instock").checked = false; renderShop(); return; }
    if (t.closest("#menu-toggle")) {
      var m = $("#mobile-nav"), open = m.hidden;
      m.hidden = !open; $("#menu-toggle").setAttribute("aria-expanded", open ? "true" : "false");
      document.body.classList.toggle("no-scroll", open);
      return;
    }
    if (t.closest("#shop-toggle")) {
      var hd = t.closest(".has-drop"), o = !hd.classList.contains("open");
      hd.classList.toggle("open", o); $("#shop-toggle").setAttribute("aria-expanded", o ? "true" : "false");
      return;
    }
    if (!t.closest(".has-drop")) { var d = $(".has-drop.open"); if (d) { d.classList.remove("open"); $("#shop-toggle").setAttribute("aria-expanded", "false"); } }
    if (t.closest("#sport-dropdown a")) { var d2 = $(".has-drop"); d2.classList.remove("open"); }
  });
  document.addEventListener("input", function (e) {
    if (e.target.id === "shop-search") { clearTimeout(searchTimer); searchTimer = setTimeout(function () { state.q = e.target.value; renderShop(); }, 120); }
  });
  document.addEventListener("change", function (e) {
    if (e.target.id === "shop-sort") { state.sort = e.target.value; renderShop(); }
    if (e.target.id === "shop-instock") { state.stock = e.target.checked; renderShop(); }
    if (e.target.id === "qv-qty") { var n = parseInt(e.target.value, 10); e.target.value = String(isFinite(n) ? Math.max(1, Math.min(99, n)) : 1); }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { if (!$("#quick-view").hidden) closeQuickView(); closeMobileNav(); var d = $(".has-drop.open"); if (d) d.classList.remove("open"); }
  });
  window.addEventListener("hashchange", route);

  window.CK = { peso: peso, esc: esc, placeholderHTML: placeholderHTML, sportOf: function (id) { return DATA ? sportOf(id) : null; }, messengerGroups: function () { return DATA ? messengerGroups() : []; }, byId: function (id) { return BY_ID[id]; }, ready: false };

  fetch("assets/products.json?v=" + VERSION).then(function (r) {
    if (!r.ok) throw new Error("HTTP " + r.status); return r.json();
  }).then(function (d) {
    DATA = d;
    d.products.forEach(function (p, i) { p._i = i; BY_ID[p.id] = p; BY_SLUG[p.slug] = p; });
    window.CK.data = d; window.CK.ready = true;
    buildChrome();
    route();
    document.dispatchEvent(new CustomEvent("ck:ready"));
  }).catch(function (err) {
    var g = $("#featured-grid");
    if (g) g.innerHTML = '<p>Sorry, the shop could not load. Please refresh, or message us on Messenger.</p>';
    if (window.console) console.warn("Catalog failed to load", err);
  });
})();
