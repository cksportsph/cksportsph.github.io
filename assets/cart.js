/* CKSPORTS cart drawer — streamlined Messenger checkout (no buyer name/address form) */
(function () {
  "use strict";
  var VERSION = "20261209au";
  var KEY = "cksports_cart_v2";
  var items = load();
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var drawer = $("#cart-drawer"), backdrop = $("#drawer-backdrop");

  function vurl(u) { return u ? u + (u.indexOf("?") >= 0 ? "&" : "?") + "v=" + VERSION : u; }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {}
    updateBadge();
  }
  function updateBadge() {
    var n = items.reduce(function (a, l) { return a + (l.qty || 0); }, 0);
    $$(".cart-count").forEach(function (el) {
      el.textContent = String(n);
      el.setAttribute("data-empty", n ? "false" : "true");
    });
    $$(".js-open-cart").forEach(function (b) {
      b.setAttribute("aria-label", n ? ("Cart, " + n + " items") : "Cart, empty");
    });
  }
  function groupOf(sportId) {
    return sportId === "swimming" ? "swimming" : "other";
  }
  function messengerUrl(gid) {
    return gid === "swimming" ? "https://m.me/108331922022312" : "https://m.me/cksportssuppliestrading";
  }
  function groupLabel(gid) {
    return gid === "swimming" ? "Swimming Page Order" : "CKSPORTS Main Page Order";
  }

  function add(p, v, qty) {
    if (!p || !v) return;
    var q = Math.max(1, Math.min(99, parseInt(qty, 10) || 1));
    var key = p.id + "::" + v.id;
    var existing = items.filter(function (l) { return l.key === key; })[0];
    if (existing) {
      existing.qty = Math.min(99, existing.qty + q);
    } else {
      items.push({
        key: key,
        pid: p.id,
        vid: v.id,
        name: p.name,
        variant: v.label || "",
        sport: p.sport,
        price: Number(v.price) || 0,
        thumb: p.image ? p.image.thumb : "",
        qty: q
      });
    }
    save();
    render();
  }

  function setQty(key, qty) {
    if (qty <= 0) { removeLine(key); return; }
    items.forEach(function (l) { if (l.key === key) l.qty = Math.min(99, qty); });
    save();
    render();
  }
  function removeLine(key) {
    items = items.filter(function (l) { return l.key !== key; });
    save();
    render();
  }

  function resync() {
    if (!window.CK || !window.CK.ready) return;
    items = items.filter(function (l) {
      var p = window.CK.byId(l.pid);
      if (!p || !p.inStock) return false;
      var v = (p.variants || []).filter(function (x) { return x.id === l.vid; })[0];
      if (!v || !v.inStock) return false;
      l.price = Number(v.price) || l.price;
      l.name = p.name;
      l.thumb = p.image ? p.image.thumb : "";
      return true;
    });
    save();
  }

  function buildSummary(gid) {
    var list = items.filter(function (l) { return groupOf(l.sport) === gid; });
    var peso = window.CK ? window.CK.peso : function (n) { return "₱" + n; };
    var total = 0;
    var lines = ["Hi CKSPORTS! I'd like to order:"];
    list.forEach(function (l) {
      var sub = l.price * l.qty;
      total += sub;
      lines.push("- " + l.name + (l.variant ? " (" + l.variant + ")" : "") + " x" + l.qty + " = " + peso(sub));
    });
    lines.push("Estimated Total: " + peso(total));
    return lines.join("\n");
  }

  function render() {
    var empty = $("#cart-empty"), groupsEl = $("#cart-groups"), sendEl = $("#send-area"), noteEl = $("#drawer-note");
    if (!empty || !groupsEl) return;
    if (!items.length) {
      empty.hidden = false;
      groupsEl.innerHTML = "";
      sendEl.innerHTML = "";
      if (noteEl) noteEl.hidden = true;
      return;
    }
    empty.hidden = true;
    if (noteEl) noteEl.hidden = false;

    var esc = window.CK ? window.CK.esc : function (s) { return String(s || ""); };
    var peso = window.CK ? window.CK.peso : function (n) { return "₱" + n; };

    var byGroup = {};
    items.forEach(function (l) {
      var g = groupOf(l.sport);
      if (!byGroup[g]) byGroup[g] = [];
      byGroup[g].push(l);
    });

    var gids = Object.keys(byGroup);
    groupsEl.innerHTML = gids.map(function (gid) {
      var list = byGroup[gid];
      var sub = list.reduce(function (a, l) { return a + l.price * l.qty; }, 0);
      return '<div class="cart-group">' +
        '<div class="cart-group-head">' +
          '<h3>' + esc(groupLabel(gid)) + '</h3>' +
          '<button type="button" class="line-remove" data-clear="' + esc(gid) + '">Clear</button>' +
        '</div>' +
        list.map(function (l) {
          var img = l.thumb ? '<img src="' + esc(vurl(l.thumb)) + '" alt="">' : '<img src="assets/img/logo.webp" alt="" style="opacity:0.3">';
          return '<div class="cart-line" data-key="' + esc(l.key) + '">' +
            '<div class="cart-line-thumb">' + img + '</div>' +
            '<div class="cart-line-info">' +
              '<p class="cart-line-name">' + esc(l.name) + '</p>' +
              (l.variant ? '<p class="cart-line-var">' + esc(l.variant) + '</p>' : "") +
              '<div class="cart-line-bottom">' +
                '<div class="qty-ctrl">' +
                  '<button type="button" data-line-qty="-1" aria-label="Decrease">&minus;</button>' +
                  '<input class="qty-input" type="number" min="1" max="99" value="' + l.qty + '" inputmode="numeric">' +
                  '<button type="button" data-line-qty="1" aria-label="Increase">+</button>' +
                '</div>' +
                '<span class="cart-line-price">' + esc(peso(l.price * l.qty)) + '</span>' +
                '<button type="button" class="line-remove">Remove</button>' +
              '</div>' +
            '</div>' +
          '</div>';
        }).join("") +
        '<div class="cart-group-foot"><span>Subtotal</span><strong>' + esc(peso(sub)) + '</strong></div>' +
      '</div>';
    }).join("");

    sendEl.innerHTML = gids.map(function (gid) {
      return '<div class="send-card">' +
        '<p>Confirm checkout for <strong>' + esc(groupLabel(gid)) + '</strong> — you will be redirected to Messenger.</p>' +
        '<a class="btn btn-primary btn-full" data-send="' + esc(gid) + '" href="' + esc(messengerUrl(gid) + "?text=" + encodeURIComponent(buildSummary(gid))) + '" target="_blank" rel="noopener">Continue to Messenger</a>' +
      '</div>';
    }).join("");
  }

  function openDrawer() {
    render();
    drawer.hidden = false;
    backdrop.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeDrawer() {
    drawer.hidden = true;
    backdrop.hidden = true;
    document.body.style.overflow = "";
  }

  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest(".js-open-cart")) { e.preventDefault(); openDrawer(); return; }
    if (t.closest("#drawer-close") || t === backdrop) { closeDrawer(); return; }
    var s = t.closest("[data-send]");
    if (s) {
      var gid = s.getAttribute("data-send");
      if (window.CK && window.CK.copy) window.CK.copy(buildSummary(gid));
      if (window.CK && window.CK.toast) window.CK.toast("Order details copied — paste in Messenger");
      return;
    }
    var c = t.closest("[data-clear]");
    if (c) {
      var clearGid = c.getAttribute("data-clear");
      items = items.filter(function (l) { return groupOf(l.sport) !== clearGid; });
      save(); render();
      return;
    }
    var q = t.closest("[data-line-qty]");
    if (q) {
      var row = q.closest(".cart-line"), key = row.getAttribute("data-key");
      var cur = items.filter(function (l) { return l.key === key; })[0];
      if (cur) setQty(key, cur.qty + parseInt(q.getAttribute("data-line-qty"), 10));
      return;
    }
    var rm = t.closest(".line-remove");
    if (rm && rm.closest(".cart-line")) {
      removeLine(rm.closest(".cart-line").getAttribute("data-key"));
    }
  });
  document.addEventListener("change", function (e) {
    var inp = e.target;
    if (!inp.classList.contains("qty-input")) return;
    var row = inp.closest(".cart-line");
    if (!row) return;
    var n = parseInt(inp.value, 10);
    setQty(row.getAttribute("data-key"), isFinite(n) ? n : 1);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !drawer.hidden) closeDrawer();
  });

  window.CKCart = {
    add: add,
    open: openDrawer,
    close: closeDrawer,
    items: function () { return items.slice(); },
    summary: buildSummary,
    url: messengerUrl
  };

  function init() { resync(); render(); }
  if (window.CK && window.CK.ready) init();
  else document.addEventListener("ck:ready", init);
  updateBadge();
})();
