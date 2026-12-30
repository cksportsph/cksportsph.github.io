/* CKSPORTS static store — Mizuno PH inspired redesign */
(function () {
  "use strict";
  var VERSION = "20261209bb";
  var MAIN_SPORTS = ["swimming", "pickleball", "badminton", "volleyball", "basketball"];
  var MESSENGER_SWIM = "https://m.me/108331922022312";
  var MESSENGER_MAIN = "https://m.me/cksportssuppliestrading";

  function vurl(u) { return u ? u + (u.indexOf("?") >= 0 ? "&" : "?") + "v=" + VERSION : u; }

  var DATA = null, BY_ID = {}, BY_SLUG = {};
  var state = { sport: "all", cat: "all", q: "", sort: "featured", stock: false };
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
  function sportOf(id) {
    return (DATA && DATA.sports ? DATA.sports : []).filter(function (s) { return s.id === id; })[0] || null;
  }
  function messengerForSport(sportId) {
    var s = sportOf(sportId);
    if (s && s.messenger) return s.messenger;
    return sportId === "swimming" ? MESSENGER_SWIM : MESSENGER_MAIN;
  }
  function messengerGroups() {
    var g = [], by = {};
    (DATA.sports || []).forEach(function (s) {
      var u = s.messenger || (s.id === "swimming" ? MESSENGER_SWIM : MESSENGER_MAIN);
      if (!by[u]) { by[u] = { url: u, sports: [] }; g.push(by[u]); }
      by[u].sports.push(s);
    });
    g.forEach(function (x) {
      x.name = x.sports.length === 1 ? x.sports[0].name : x.sports[0].name + " & all other sports";
    });
    return g;
  }
  function defaultVariant(p) {
    var list = p.variants || [];
    for (var i = 0; i < list.length; i++) { if (list[i].inStock) return list[i]; }
    return list[0] || { id: p.id, label: "", price: p.minPrice || p.maxPrice || 0, inStock: !!p.inStock };
  }
  function maxPriceOf(p) {
    if (typeof p.maxPrice === "number") return p.maxPrice;
    var vs = (p.variants || []).map(function (v) { return Number(v.price) || 0; });
    return vs.length ? Math.max.apply(null, vs) : 0;
  }
  function minPriceOf(p) {
    var inStock = (p.variants || []).filter(function (v) { return v.inStock; }).map(function (v) { return Number(v.price) || 0; });
    var pool = inStock.length ? inStock : (p.variants || []).map(function (v) { return Number(v.price) || 0; });
    return pool.length ? Math.min.apply(null, pool) : (Number(p.minPrice) || 0);
  }
  function priceText(p) {
    var inStock = (p.variants || []).filter(function (v) { return v.inStock; }).map(function (v) { return Number(v.price) || 0; });
    var pool = inStock.length ? inStock : (p.variants || []).map(function (v) { return Number(v.price) || 0; });
    if (!pool.length) return peso(p.minPrice || p.maxPrice || 0);
    var lo = Math.min.apply(null, pool), hi = Math.max.apply(null, pool);
    return lo === hi ? peso(lo) : peso(lo) + " – " + peso(hi);
  }
  function placeholderHTML(small) {
    return '<div class="ph"><img src="assets/img/logo-white-sm.webp" alt="" width="120" height="28" loading="lazy" decoding="async">' +
      (small ? "" : "<small>Photo coming soon</small>") + "</div>";
  }
  function mediaHTML(p, lazy) {
    if (!p.image) return placeholderHTML(false);
    return '<img src="' + esc(vurl(p.image.thumb)) + '" srcset="' + esc(vurl(p.image.thumb)) + " 480w, " + esc(vurl(p.image.src)) + ' 900w" ' +
      'sizes="(min-width:1200px) 20vw, (min-width:900px) 25vw, 50vw" ' +
      'width="' + p.image.w + '" height="' + p.image.h + '" alt="' + esc(p.name) + '"' + (lazy ? ' loading="lazy"' : "") +
      ' decoding="async" onerror="this.onerror=null;this.outerHTML=window.CK.placeholderHTML(false)">';
  }

  function showToast(msg) {
    var el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { el.hidden = true; }, 2400);
  }

  function copyTextSilent(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(function () {});
        return true;
      }
    } catch (e) {}
    return false;
  }

  /* ---------- Product Card (Always has Buy Now + Add to Cart) ---------- */
  function cardHTML(p, opts) {
    opts = opts || {};
    var sportObj = sportOf(p.sport);
    var badge = !p.inStock
      ? '<span class="card-badge oos">Out of stock</span>'
      : (opts.sportBadge && sportObj ? '<span class="card-badge">' + esc(sportObj.name) + '</span>' : "");
    var varCount = (p.variants || []).length;
    var optNote = varCount > 1 ? '<p class="card-opt">' + varCount + ' ' + esc((p.option || "options").toLowerCase()) + 's</p>' : "";
    var disabled = p.inStock ? "" : " disabled";
    return '<article class="card" data-product-id="' + esc(p.id) + '">' +
      '<div class="card-media" data-open-qv="' + esc(p.id) + '">' + badge + mediaHTML(p, !!opts.lazy) + '</div>' +
      '<div class="card-body">' +
        '<p class="card-cat">' + esc(p.category || (sportObj ? sportObj.name : "")) + '</p>' +
        '<h3 class="card-title" data-open-qv="' + esc(p.id) + '">' + esc(p.name) + '</h3>' +
        '<p class="card-price">' + esc(priceText(p)) + '</p>' +
        optNote +
        '<div class="card-actions">' +
          '<button type="button" class="btn btn-primary btn-sm" data-buy-now="' + esc(p.id) + '"' + disabled + '>Buy Now</button>' +
          '<button type="button" class="btn btn-outline btn-sm" data-add-cart="' + esc(p.id) + '"' + disabled + '>Add to Cart</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  /* ---------- Header Dropdown + Mobile Nav + Homepage Sections ---------- */
  function buildChrome() {
    var sports = DATA.sports || [];
    var mainList = MAIN_SPORTS.map(sportOf).filter(Boolean);
    var otherList = sports.filter(function (s) { return MAIN_SPORTS.indexOf(s.id) < 0; });

    // Compact Categories dropdown in header (all 18 sports)
    var dd = $("#sport-dropdown");
    if (dd) {
      dd.innerHTML =
        '<p class="drop-section-label">Main Categories</p>' +
        '<div class="drop-grid main-five">' +
          mainList.map(function (s) {
            return '<a class="drop-item featured" role="menuitem" href="#/shop/' + esc(s.id) + '">' +
              '<span>' + esc(s.name) + '</span><span class="drop-cnt">' + s.count + ' items</span></a>';
          }).join("") +
        '</div>' +
        '<p class="drop-section-label secondary">More Sports</p>' +
        '<div class="drop-grid">' +
          otherList.map(function (s) {
            return '<a class="drop-item" role="menuitem" href="#/shop/' + esc(s.id) + '">' +
              '<span>' + esc(s.name) + '</span><span class="drop-cnt">' + s.count + '</span></a>';
          }).join("") +
        '</div>';
    }

    // Mobile nav categories list
    var ms = $("#mobile-sports");
    if (ms) {
      ms.innerHTML = mainList.concat(otherList).map(function (s) {
        return '<a href="#/shop/' + esc(s.id) + '"><span>' + esc(s.name) + '</span><span class="drop-cnt">' + s.count + '</span></a>';
      }).join("");
    }

    // 5 Main Category Cards (athlete-in-action photos, NO subcategories upfront)
    var sg = $("#main-sport-grid");
    if (sg) {
      sg.innerHTML = mainList.map(function (s) {
        var imgSrc = vurl("assets/categories/" + s.id + ".webp");
        return '<a class="sport-card" href="#/shop/' + esc(s.id) + '">' +
          '<img src="' + esc(imgSrc) + '" width="900" height="1200" alt="' + esc(s.name) + ' athlete in action" decoding="async">' +
          '<div class="sport-card-label">' +
            '<h2 class="sport-card-title">' + esc(s.name) + '</h2>' +
            '<span class="sport-card-meta">' + s.count + ' Products &rarr;</span>' +
          '</div>' +
        '</a>';
      }).join("");
    }

    // Highlight Products: dynamically pick the single MOST EXPENSIVE product in each of the 5 main categories
    var hg = $("#highlight-grid");
    if (hg) {
      var highlights = [];
      MAIN_SPORTS.forEach(function (sid) {
        var list = (DATA.products || []).filter(function (p) { return p.sport === sid; });
        if (!list.length) return;
        list.sort(function (a, b) {
          var diff = maxPriceOf(b) - maxPriceOf(a);
          if (diff !== 0) return diff;
          return (b.inStock ? 1 : 0) - (a.inStock ? 1 : 0);
        });
        highlights.push(list[0]);
      });
      hg.innerHTML = highlights.map(function (p) {
        return cardHTML(p, { sportBadge: true, lazy: false });
      }).join("");
    }
  }

  /* ---------- Routing & Shop Catalog View ---------- */
  function setActiveNav(key) {
    $$(".main-nav > a").forEach(function (a) {
      a.classList.toggle("is-active", a.getAttribute("data-nav") === key);
    });
  }

  function showHome(scrollToId) {
    $("#view-home").hidden = false;
    $("#view-shop").hidden = true;
    setActiveNav(scrollToId === "highlights" ? "highlights" : "home");
    if (scrollToId) {
      var el = document.getElementById(scrollToId);
      if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    }
    window.scrollTo(0, 0);
  }

  function openShop(sportId, catSlug, q) {
    state.sport = sportId || "all";
    state.cat = catSlug || "all";
    if (typeof q === "string") state.q = q;
    $("#view-home").hidden = true;
    $("#view-shop").hidden = false;
    setActiveNav(state.sport === "all" ? "all" : "");

    var s = state.sport !== "all" ? sportOf(state.sport) : null;
    if (s) {
      $("#shop-crumb").textContent = s.name;
      $("#shop-title").textContent = s.name;
      $("#shop-line").textContent = s.line || ("Browse " + s.name + " gear and filter by category below.");
      // Show ONLY this sport's subcategory selector now that the user opened the sport
      var cats = s.categories || [];
      $("#allsport-bar").hidden = true;
      if (cats.length > 0) {
        $("#subcat-bar").hidden = false;
        $("#subcat-label").textContent = s.name + " categories:";
        $("#shop-chips").innerHTML =
          '<button type="button" class="chip" data-cat="all" aria-pressed="' + (state.cat === "all" ? "true" : "false") + '">All (' + s.count + ')</button>' +
          cats.map(function (c) {
            return '<button type="button" class="chip" data-cat="' + esc(c.slug) + '" aria-pressed="' + (state.cat === c.slug ? "true" : "false") + '">' +
              esc(c.name) + ' (' + c.count + ')</button>';
          }).join("");
      } else {
        $("#subcat-bar").hidden = true;
      }
    } else {
      $("#shop-crumb").textContent = "All Products";
      $("#shop-title").textContent = state.q ? ('Search: "' + state.q + '"') : "All Products";
      $("#shop-line").textContent = "Browse all " + (DATA.products || []).length + " items across 18 sports.";
      $("#subcat-bar").hidden = true;
      $("#allsport-bar").hidden = false;
      $("#allsport-chips").innerHTML =
        '<button type="button" class="chip" data-jump-sport="all" aria-pressed="true">All Sports (' + (DATA.products || []).length + ')</button>' +
        (DATA.sports || []).map(function (sp) {
          return '<button type="button" class="chip" data-jump-sport="' + esc(sp.id) + '" aria-pressed="false">' + esc(sp.name) + ' (' + sp.count + ')</button>';
        }).join("");
    }

    $("#shop-search").value = state.q;
    $("#shop-sort").value = state.sort;
    $("#shop-instock").checked = state.stock;
    renderShop();
    window.scrollTo(0, 0);
  }

  function filteredProducts() {
    var list = (DATA.products || []).filter(function (p) {
      if (state.sport !== "all" && p.sport !== state.sport) return false;
      if (state.sport !== "all" && state.cat !== "all" && p.categorySlug !== state.cat) return false;
      if (state.stock && !p.inStock) return false;
      if (state.q) {
        var q = state.q.toLowerCase();
        var hay = (p.name + " " + (p.category || "") + " " + (p.sport || "")).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    var featRank = function (p) { return (p.inStock ? 0 : 2) + (p.image ? 0 : 1); };
    var cmp = {
      "featured": function (a, b) { return featRank(a) - featRank(b) || a._i - b._i; },
      "price-desc": function (a, b) { return maxPriceOf(b) - maxPriceOf(a) || a.name.localeCompare(b.name); },
      "price-asc": function (a, b) { return minPriceOf(a) - minPriceOf(b) || a.name.localeCompare(b.name); },
      "name": function (a, b) { return a.name.localeCompare(b.name); }
    }[state.sort] || function (a, b) { return a._i - b._i; };
    return list.sort(cmp);
  }

  function renderShop() {
    $$("#shop-chips .chip").forEach(function (c) {
      c.setAttribute("aria-pressed", c.getAttribute("data-cat") === state.cat ? "true" : "false");
    });
    var list = filteredProducts();
    $("#shop-grid").innerHTML = list.map(function (p, i) {
      return cardHTML(p, { sportBadge: state.sport === "all", lazy: i > 7 });
    }).join("");
    $("#shop-count").textContent = list.length + (list.length === 1 ? " product" : " products");
    $("#shop-empty").hidden = list.length > 0;
  }

  function route() {
    if (!DATA) return;
    var raw = (location.hash || "#/").replace(/^#/, "");
    var parts = raw.split("?");
    var path = parts[0] || "/";
    var params = new URLSearchParams(parts[1] || "");

    closeDropdown();
    closeMobileNav();

    if (path === "/" || path === "") { showHome(null); return; }
    if (path === "/highlights") { showHome("highlights"); return; }
    if (path === "/contact" || path === "/about" || path === "/shipping") { showHome("contact"); return; }

    var m = path.match(/^\/shop\/([^/]+)/);
    if (m) {
      var sid = decodeURIComponent(m[1]);
      if (sid !== "all" && !sportOf(sid)) sid = "all";
      state.q = params.get("q") || "";
      openShop(sid, params.get("cat") || "all", state.q);
      return;
    }
    showHome(null);
  }

  /* ---------- Quick View / Product Detail Modal ---------- */
  var qv = { p: null, v: null, img: 0 };

  function renderQVMedia() {
    var p = qv.p, imgs = p.images && p.images.length ? p.images : (p.image ? [p.image] : []);
    if (!imgs.length) { $("#qv-media").innerHTML = placeholderHTML(false); return; }
    var idx = Math.max(0, Math.min(imgs.length - 1, qv.img || 0)), m = imgs[idx];
    var h = '<img src="' + esc(vurl(m.src)) + '" width="' + m.w + '" height="' + m.h + '" alt="' + esc(p.name) + '" decoding="async">';
    if (imgs.length > 1) {
      h += '<div class="qv-thumbs">' + imgs.map(function (x, k) {
        return '<button type="button" class="qv-thumb" data-qv-img="' + k + '" aria-pressed="' + (k === idx ? "true" : "false") + '">' +
          '<img src="' + esc(vurl(x.thumb)) + '" alt="" width="44" height="44" loading="lazy"></button>';
      }).join("") + '</div>';
    }
    $("#qv-media").innerHTML = h;
  }

  function renderQVVariantState() {
    var v = qv.v;
    $("#qv-price").textContent = peso(v.price);
    var st = $("#qv-stock");
    st.textContent = v.inStock ? "In stock · Ready for pickup or delivery" : "Out of stock";
    st.classList.toggle("oos", !v.inStock);
    $("#qv-buynow").disabled = !v.inStock;
    $("#qv-add").disabled = !v.inStock;
    $$("#qv-variants .var-btn").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-qv-var") === v.id ? "true" : "false");
    });
  }

  function openQuickView(pid) {
    var p = BY_ID[pid];
    if (!p) return;
    qv.p = p;
    qv.v = defaultVariant(p);
    qv.img = 0;

    var s = sportOf(p.sport);
    $("#qv-meta").textContent = (s ? s.name + " · " : "") + (p.category || "");
    $("#qv-title").textContent = p.name;
    $("#qv-qty").value = "1";
    renderQVMedia();

    var vwrap = $("#qv-variants");
    if ((p.variants || []).length > 1) {
      vwrap.hidden = false;
      vwrap.innerHTML = '<p class="var-label">' + esc(p.option || "Select option") + '</p><div class="var-list">' +
        p.variants.map(function (v) {
          return '<button type="button" class="var-btn" data-qv-var="' + esc(v.id) + '" aria-pressed="' + (v.id === qv.v.id ? "true" : "false") + '"' + (v.inStock ? "" : " disabled") + '>' +
            esc(v.label || "Standard") + '</button>';
        }).join("") + '</div>';
    } else {
      vwrap.hidden = true;
      vwrap.innerHTML = "";
    }

    var desc = (p.description || []).map(function (line) { return "<p>" + esc(line) + "</p>"; }).join("");
    $("#qv-desc").innerHTML = desc;
    renderQVVariantState();
    $("#quick-view").hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeQuickView() {
    $("#quick-view").hidden = true;
    if ($("#buynow-modal").hidden) document.body.style.overflow = "";
  }

  /* ---------- Buy Now Confirmation Modal (NO Buyer Name / Address Form) ---------- */
  var bn = { p: null, v: null, qty: 1 };

  function buildBuyNowMessage() {
    if (!bn.p || !bn.v) return "";
    var vText = bn.v.label ? " (" + bn.v.label + ")" : "";
    var total = bn.v.price * bn.qty;
    return "Hi CKSPORTS! I would like to purchase: " + bn.p.name + vText +
      " — Qty: " + bn.qty + " (Total: " + peso(total) + ")";
  }

  function renderBuyNowState() {
    var p = bn.p, v = bn.v;
    if (!p || !v) return;
    var thumb = p.image
      ? '<img src="' + esc(vurl(p.image.thumb)) + '" alt="' + esc(p.name) + '">'
      : '<img src="assets/img/logo.webp" alt="" style="opacity:0.35">';
    $("#bn-product").innerHTML =
      '<div class="bn-thumb">' + thumb + '</div>' +
      '<div class="bn-info">' +
        '<h3>' + esc(p.name) + '</h3>' +
        (v.label ? '<p>' + esc((p.option || "Option") + ": " + v.label) + '</p>' : '<p>' + esc(p.category || "") + '</p>') +
        '<p class="bn-unit">' + esc(peso(v.price)) + ' each</p>' +
      '</div>';

    $("#bn-qty").value = String(bn.qty);
    $("#bn-total").textContent = peso(v.price * bn.qty);

    var link = $("#bn-confirm-link");
    link.href = messengerForSport(p.sport) + "?text=" + encodeURIComponent(buildBuyNowMessage());

    $$("#bn-variants .var-btn").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-bn-var") === v.id ? "true" : "false");
    });
  }

  function openBuyNow(pid, variantId, qty) {
    var p = BY_ID[pid];
    if (!p || !p.inStock) return;
    bn.p = p;
    bn.v = (variantId && (p.variants || []).filter(function (x) { return x.id === variantId; })[0]) || defaultVariant(p);
    bn.qty = Math.max(1, Math.min(99, parseInt(qty, 10) || 1));

    var vwrap = $("#bn-variants");
    if ((p.variants || []).length > 1) {
      vwrap.hidden = false;
      vwrap.innerHTML = '<p class="var-label">' + esc(p.option || "Select option") + '</p><div class="var-list">' +
        p.variants.map(function (v) {
          return '<button type="button" class="var-btn" data-bn-var="' + esc(v.id) + '" aria-pressed="' + (v.id === bn.v.id ? "true" : "false") + '"' + (v.inStock ? "" : " disabled") + '>' +
            esc(v.label || "Standard") + '</button>';
        }).join("") + '</div>';
    } else {
      vwrap.hidden = true;
      vwrap.innerHTML = "";
    }

    $("#bn-copied").hidden = true;
    renderBuyNowState();
    $("#quick-view").hidden = true;
    $("#buynow-modal").hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeBuyNow() {
    $("#buynow-modal").hidden = true;
    if ($("#quick-view").hidden) document.body.style.overflow = "";
  }

  /* ---------- Dropdown & Mobile Nav helpers ---------- */
  function openDropdown() {
    var w = $("#cat-drop-wrap");
    if (!w) return;
    w.classList.add("open");
    $("#shop-toggle").setAttribute("aria-expanded", "true");
  }
  function closeDropdown() {
    var w = $("#cat-drop-wrap");
    if (!w) return;
    w.classList.remove("open");
    $("#shop-toggle").setAttribute("aria-expanded", "false");
  }
  function closeMobileNav() {
    $("#mobile-nav").hidden = true;
    $("#menu-toggle").setAttribute("aria-expanded", "false");
  }

  /* ---------- Events ---------- */
  var searchTimer = null;
  document.addEventListener("click", function (e) {
    var t = e.target;

    // Categories dropdown toggle
    if (t.closest("#shop-toggle")) {
      e.preventDefault();
      var w = $("#cat-drop-wrap");
      if (w.classList.contains("open")) closeDropdown(); else openDropdown();
      return;
    }
    if (t.closest("#open-all-sports-btn")) {
      e.preventDefault();
      if (window.innerWidth <= 900) {
        $("#mobile-nav").hidden = false;
        $("#menu-toggle").setAttribute("aria-expanded", "true");
      } else {
        openDropdown();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }
    if (!t.closest("#cat-drop-wrap")) closeDropdown();

    // Mobile menu & search toggles
    if (t.closest("#menu-toggle")) {
      var nav = $("#mobile-nav");
      var opening = nav.hidden;
      nav.hidden = !opening;
      $("#menu-toggle").setAttribute("aria-expanded", opening ? "true" : "false");
      return;
    }
    if (t.closest("#mnav-cat-toggle")) {
      var btn = $("#mnav-cat-toggle");
      var exp = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", exp ? "false" : "true");
      $("#mobile-sports").hidden = exp;
      return;
    }
    if (t.closest("#mobile-search-toggle")) {
      var bar = $("#mobile-search-bar");
      var show = bar.hidden;
      bar.hidden = !show;
      $("#mobile-search-toggle").setAttribute("aria-expanded", show ? "true" : "false");
      if (show) $("#mobile-search-input").focus();
      return;
    }

    // Buy Now button on product card
    var buyBtn = t.closest("[data-buy-now]");
    if (buyBtn) {
      e.preventDefault();
      openBuyNow(buyBtn.getAttribute("data-buy-now"));
      return;
    }

    // Add to Cart button on product card
    var addBtn = t.closest("[data-add-cart]");
    if (addBtn) {
      e.preventDefault();
      var p = BY_ID[addBtn.getAttribute("data-add-cart")];
      if (p && window.CKCart) {
        var v = defaultVariant(p);
        window.CKCart.add(p, v, 1);
        showToast("Added to cart: " + p.name);
      }
      return;
    }

    // Open Quick View
    var qvBtn = t.closest("[data-open-qv]");
    if (qvBtn) {
      e.preventDefault();
      openQuickView(qvBtn.getAttribute("data-open-qv"));
      return;
    }

    // Quick View controls
    if (t.closest("#qv-close") || t.closest('[data-close="qv"]')) { closeQuickView(); return; }
    var qvImg = t.closest("[data-qv-img]");
    if (qvImg) { qv.img = parseInt(qvImg.getAttribute("data-qv-img"), 10) || 0; renderQVMedia(); return; }
    var qvVar = t.closest("[data-qv-var]");
    if (qvVar && qv.p) {
      var found = (qv.p.variants || []).filter(function (x) { return x.id === qvVar.getAttribute("data-qv-var"); })[0];
      if (found) { qv.v = found; renderQVVariantState(); }
      return;
    }
    var qvStep = t.closest("[data-qv-step]");
    if (qvStep) {
      var n = (parseInt($("#qv-qty").value, 10) || 1) + parseInt(qvStep.getAttribute("data-qv-step"), 10);
      $("#qv-qty").value = String(Math.max(1, Math.min(99, n)));
      return;
    }
    if (t.closest("#qv-buynow") && qv.p && qv.v) {
      openBuyNow(qv.p.id, qv.v.id, parseInt($("#qv-qty").value, 10) || 1);
      return;
    }
    if (t.closest("#qv-add") && qv.p && qv.v && window.CKCart) {
      var qty = Math.max(1, Math.min(99, parseInt($("#qv-qty").value, 10) || 1));
      window.CKCart.add(qv.p, qv.v, qty);
      closeQuickView();
      showToast("Added to cart: " + qv.p.name);
      return;
    }

    // Buy Now modal controls
    if (t.closest("#bn-close") || t.closest('[data-close="bn"]')) { closeBuyNow(); return; }
    var bnVar = t.closest("[data-bn-var]");
    if (bnVar && bn.p) {
      var bv = (bn.p.variants || []).filter(function (x) { return x.id === bnVar.getAttribute("data-bn-var"); })[0];
      if (bv) { bn.v = bv; renderBuyNowState(); }
      return;
    }
    var bnStep = t.closest("[data-bn-step]");
    if (bnStep) {
      bn.qty = Math.max(1, Math.min(99, bn.qty + parseInt(bnStep.getAttribute("data-bn-step"), 10)));
      renderBuyNowState();
      return;
    }
    if (t.closest("#bn-confirm-link")) {
      var msg = buildBuyNowMessage();
      copyTextSilent(msg);
      $("#bn-copied").hidden = false;
      showToast("Order details copied — paste in Messenger");
      return;
    }

    // Shop subcategory & sport chips
    var chip = t.closest("#shop-chips .chip");
    if (chip) {
      state.cat = chip.getAttribute("data-cat") || "all";
      renderShop();
      return;
    }
    var jump = t.closest("[data-jump-sport]");
    if (jump) {
      location.hash = "#/shop/" + jump.getAttribute("data-jump-sport");
      return;
    }
    if (t.closest("#shop-reset")) {
      state.cat = "all"; state.q = ""; state.stock = false; state.sort = "featured";
      $("#shop-search").value = ""; $("#shop-instock").checked = false; $("#shop-sort").value = "featured";
      renderShop();
      return;
    }
  });

  // Desktop hover support for Categories dropdown
  var dropWrap = $("#cat-drop-wrap");
  if (dropWrap) {
    var hoverTimer = null;
    dropWrap.addEventListener("mouseenter", function () {
      if (window.innerWidth > 900) { clearTimeout(hoverTimer); openDropdown(); }
    });
    dropWrap.addEventListener("mouseleave", function () {
      if (window.innerWidth > 900) { hoverTimer = setTimeout(closeDropdown, 140); }
    });
  }

  // Header search forms
  function submitSearch(q) {
    q = (q || "").trim();
    $("#mobile-search-bar").hidden = true;
    location.hash = "#/shop/all" + (q ? "?q=" + encodeURIComponent(q) : "");
  }
  $("#header-search-form").addEventListener("submit", function (e) {
    e.preventDefault();
    submitSearch($("#header-search-input").value);
  });
  $("#mobile-search-form").addEventListener("submit", function (e) {
    e.preventDefault();
    submitSearch($("#mobile-search-input").value);
  });

  document.addEventListener("input", function (e) {
    if (e.target.id === "shop-search") {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { state.q = e.target.value; renderShop(); }, 120);
    }
  });
  document.addEventListener("change", function (e) {
    if (e.target.id === "shop-sort") { state.sort = e.target.value; renderShop(); }
    if (e.target.id === "shop-instock") { state.stock = e.target.checked; renderShop(); }
    if (e.target.id === "qv-qty") {
      var n = parseInt(e.target.value, 10);
      e.target.value = String(isFinite(n) ? Math.max(1, Math.min(99, n)) : 1);
    }
    if (e.target.id === "bn-qty") {
      var m = parseInt(e.target.value, 10);
      bn.qty = isFinite(m) ? Math.max(1, Math.min(99, m)) : 1;
      renderBuyNowState();
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeBuyNow();
      closeQuickView();
      closeDropdown();
      closeMobileNav();
    }
  });
  window.addEventListener("hashchange", route);

  window.CK = {
    version: VERSION,
    vurl: vurl,
    peso: peso,
    esc: esc,
    placeholderHTML: placeholderHTML,
    sportOf: sportOf,
    messengerForSport: messengerForSport,
    messengerGroups: messengerGroups,
    byId: function (id) { return BY_ID[id]; },
    toast: showToast,
    copy: copyTextSilent,
    ready: false
  };

  fetch("assets/products.json?v=" + VERSION).then(function (r) {
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }).then(function (d) {
    DATA = d;
    (d.products || []).forEach(function (p, i) {
      p._i = i;
      BY_ID[p.id] = p;
      BY_SLUG[p.slug] = p;
    });
    window.CK.data = d;
    window.CK.ready = true;
    buildChrome();
    route();
    document.dispatchEvent(new CustomEvent("ck:ready"));
  }).catch(function (err) {
    var g = $("#highlight-grid");
    if (g) g.innerHTML = "<p>Sorry, the catalog could not load. Please refresh or message us on Messenger.</p>";
    if (window.console) console.warn("Catalog failed to load", err);
  });
})();
