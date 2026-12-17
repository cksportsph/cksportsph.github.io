/* CKSPORTS free order cart: items are sent to the right Messenger page (grouped by page, not by sport). No payment is taken. */
(function () {
  "use strict";
  var STORAGE_KEY = "cksports-cart-v1";
  var DISCLAIMER = "No payment was taken on the website. Please confirm stock, the total, and pickup or delivery with me here.";
  var items = load();
  var sent = {};
  var $ = function (s) { return document.querySelector(s); };
  var drawer = $("#order-drawer"), backdrop = $("#drawer-backdrop");
  var toastTimer, lastFocus;

  function load() {
    try { var d = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); return Array.isArray(d) ? d : []; } catch (e) { return []; }
  }
  function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch (e) {} }
  function peso(n) { return window.CK.peso(n); }
  function esc(s) { return window.CK.esc(s); }
  function count() { return items.reduce(function (s, l) { return s + (l.qty || 0); }, 0); }
  // A "group" is one Messenger page; several sports can share it.
  function groupOf(sport) { var sp = window.CK.sportOf(sport); return sp ? sp.messenger : sport; }
  function groupInfo(g) {
    var gs = window.CK.messengerGroups ? window.CK.messengerGroups() : [];
    var x = gs.filter(function (y) { return y.url === g; })[0];
    if (!x) return { url: g, name: g };
    var inCart = x.sports.filter(function (s) { return items.some(function (l) { return l.sport === s.id; }); }).map(function (s) { return s.name; });
    var label = inCart.length === 1 ? inCart[0] : inCart.length === 2 ? inCart.join(" & ") : inCart.length ? inCart.slice(0, -1).join(", ") + " & " + inCart[inCart.length - 1] : x.name;
    return { url: x.url, name: label, page: x.name };
  }
  function sportsInCart() {
    var order = (window.CK.messengerGroups ? window.CK.messengerGroups() : []).map(function (g) { return g.url; });
    var ids = [];
    items.forEach(function (l) { var g = groupOf(l.sport); if (ids.indexOf(g) < 0) ids.push(g); });
    return ids.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
  }
  function linesFor(g) { return items.filter(function (l) { return groupOf(l.sport) === g; }); }
  function subtotal(lines) { return lines.reduce(function (s, l) { return s + l.price * l.qty; }, 0); }

  // Re-sync saved lines with the current catalog (prices/stock may change between visits)
  function resync() {
    if (!window.CK.ready) return;
    items = items.filter(function (l) {
      var p = window.CK.byId(l.productId); if (!p) return false;
      var v = p.variants.filter(function (x) { return x.id === l.variantId; })[0]; if (!v || !v.inStock) return false;
      l.price = v.price; l.name = p.name; l.variant = v.label; l.sku = v.sku; l.sport = p.sport;
      l.thumb = p.image ? p.image.thumb : "";
      return true;
    });
    save();
  }

  function add(p, v, qty) {
    if (!v || !v.inStock) return;
    var key = v.id;
    var line = items.filter(function (l) { return l.key === key; })[0];
    if (line) line.qty = Math.min(99, line.qty + qty);
    else items.push({ key: key, productId: p.id, variantId: v.id, sport: p.sport, name: p.name, variant: v.label, sku: v.sku, price: v.price, qty: qty, thumb: p.image ? p.image.thumb : "" });
    delete sent[groupOf(p.sport)];
    save(); render();
    var badge = document.querySelector(".cart-count");
    if (badge) { badge.classList.remove("bump"); void badge.offsetWidth; badge.classList.add("bump"); setTimeout(function () { badge.classList.remove("bump"); }, 250); }
    toast("Added: " + p.name + (v.label ? " — " + v.label : "") + (qty > 1 ? " × " + qty : ""), true);
  }
  function setQty(key, n) {
    var line = items.filter(function (l) { return l.key === key; })[0]; if (!line) return;
    if (n < 1) { removeLine(key); return; }
    line.qty = Math.min(99, n); delete sent[groupOf(line.sport)]; save(); render();
  }
  function removeLine(key) { items = items.filter(function (l) { return l.key !== key; }); save(); render(); }

  function updateBadge() {
    var n = count();
    document.querySelectorAll(".cart-count").forEach(function (el) { el.textContent = String(n); el.setAttribute("data-empty", n ? "false" : "true"); });
    document.querySelectorAll(".cart-btn").forEach(function (b) { b.setAttribute("aria-label", n ? "Order, " + n + " item" + (n === 1 ? "" : "s") : "Order, empty"); });
  }
  var msgSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C6.4 2 2 6.1 2 11.6c0 2.9 1.2 5.4 3.2 7.1V22l3-1.6c1.2.3 2.4.5 3.8.5 5.6 0 10-4.1 10-9.4S17.6 2 12 2zm1 12.6-2.6-2.7-5 2.7 5.5-5.8 2.6 2.7 5-2.7-5.5 5.8z"/></svg>';
  function render() {
    updateBadge();
    var sports = sportsInCart();
    $("#cart-empty").hidden = items.length > 0;
    $("#order-form").hidden = items.length === 0;
    $("#drawer-note").hidden = items.length === 0;
    $("#cart-groups").innerHTML = sports.map(function (sid) {
      var sp = groupInfo(sid);
      var lines = linesFor(sid);
      return '<section class="cart-group" data-group="' + esc(sid) + '"><div class="cart-group-head">' + esc(sp.name) +
        "<small>Sent to our " + esc(sp.page && sp.page.indexOf("Swimming") === 0 ? "Swimming" : "CKSPORTS Supplies Trading") + " Messenger</small></div>" +
        lines.map(function (l) {
          var thumb = l.thumb ? '<div class="thumb"><img src="' + esc(l.thumb + (l.thumb.indexOf("?") >= 0 ? "&" : "?") + "v=20261209af") + '" alt="" loading="lazy"></div>'
            : '<div class="thumb ph-thumb"><img src="assets/img/logo-white-sm.webp" alt=""></div>';
          return '<div class="cart-line" data-key="' + esc(l.key) + '">' + thumb + "<div>" +
            '<p class="line-name">' + esc(l.name) + "</p>" + (l.variant ? '<p class="line-var">' + esc(l.variant) + "</p>" : '<p class="line-var">' + peso(l.price) + " each</p>") +
            '<div class="line-controls"><div class="qty"><button type="button" class="qty-btn" data-line-qty="-1" aria-label="Decrease">−</button>' +
            '<input class="qty-input" type="number" min="1" max="99" value="' + l.qty + '" aria-label="Quantity" inputmode="numeric">' +
            '<button type="button" class="qty-btn" data-line-qty="1" aria-label="Increase">+</button></div>' +
            '<button type="button" class="line-remove">Remove</button></div></div>' +
            '<span class="line-price">' + peso(l.price * l.qty) + "</span></div>";
        }).join("") +
        '<div class="cart-sub"><span>Subtotal</span><span>' + peso(subtotal(lines)) + "</span></div></section>";
    }).join("");
    var multi = sports.length > 1;
    $("#send-area").innerHTML = !items.length ? "" :
      (multi ? '<p class="send-hint">Your order goes to ' + sports.length + " Messenger pages: swimming items go to our swim shop page, everything else to CKSPORTS Supplies Trading. Send each part separately.</p>" : "") +
      sports.map(function (sid) {
        var sp = groupInfo(sid);
        var done = sent[sid];
        return '<button type="button" class="send-btn' + (done ? " sent" : "") + '" data-send="' + esc(sid) + '">' + msgSvg +
          "<span>" + (done ? "Opened Messenger · Send " + esc(sp.name) + " again" : "Send " + esc(sp.name) + " order on Messenger") + "</span></button>" +
          (done ? '<button type="button" class="clear-sent" data-clear="' + esc(sid) + '">Done? Remove ' + esc(sp.name) + " items from this list</button>" : "");
      }).join("");
  }

  function field(id) { var el = document.getElementById(id); return el ? String(el.value || "").trim() : ""; }
  function pref() { var r = document.querySelector('input[name="order-pref"]:checked'); return r ? r.value : "Store pickup"; }
  function validate() {
    var err = $("#form-error");
    ["order-name", "order-city", "order-phone"].forEach(function (id) { document.getElementById(id).parentElement.classList.remove("field-error"); });
    var missing = [];
    if (!field("order-name")) missing.push("order-name");
    if (!field("order-city")) missing.push("order-city");
    var digits = field("order-phone").replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 13) missing.push("order-phone");
    missing.forEach(function (id) { document.getElementById(id).parentElement.classList.add("field-error"); });
    if (missing.length) {
      err.hidden = false;
      err.textContent = missing.indexOf("order-phone") >= 0 && missing.length === 1 ? "Please enter a valid mobile number (e.g. 0917 123 4567)." : "Please enter your name, city or municipality, and mobile number.";
      document.getElementById(missing[0]).focus();
      return false;
    }
    err.hidden = true; return true;
  }
  function buildSummary(sid) {
    var sp = groupInfo(sid);
    var lines = linesFor(sid), out = [];
    out.push("CKSPORTS order request — " + sp.name);
    out.push("");
    out.push("Name: " + field("order-name"));
    out.push("City/municipality: " + field("order-city"));
    out.push("Mobile number: " + field("order-phone"));
    out.push("Preferred: " + pref());
    out.push("");
    out.push("Items:");
    lines.forEach(function (l, i) {
      out.push((i + 1) + ". " + l.name + (l.variant ? " — " + l.variant : "") + " × " + l.qty + " — " + peso(l.price) + " each (" + peso(l.price * l.qty) + ")" + (l.sku ? " [" + l.sku + "]" : ""));
    });
    out.push("");
    out.push("Subtotal: " + peso(subtotal(lines)));
    out.push("");
    out.push(DISCLAIMER);
    return out.join("\n");
  }
  function messengerUrl(sid) {
    return groupInfo(sid).url + "?text=" + encodeURIComponent(buildSummary(sid));
  }
  function fallbackCopy(text) {
    var a = document.createElement("textarea"); a.value = text; a.setAttribute("readonly", ""); a.style.position = "fixed"; a.style.left = "-9999px";
    document.body.appendChild(a); a.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} document.body.removeChild(a); return ok;
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    return Promise.resolve(fallbackCopy(text));
  }
  function send(sid) {
    if (!validate()) return;
    var text = buildSummary(sid), url = messengerUrl(sid);
    window.CKLastSend = { sport: sid, text: text, url: url };
    copyText(text).then(function (ok) { toast(ok ? "Order copied. If it doesn't appear in Messenger, just paste it." : "If the order doesn't appear in Messenger, type it in the chat."); });
    window.open(url, "_blank", "noopener,noreferrer");
    sent[sid] = true; render();
  }

  function toast(msg, withView) {
    var t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }
  function openDrawer() {
    lastFocus = document.activeElement;
    render();
    backdrop.hidden = false; drawer.classList.add("is-open"); drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    setTimeout(function () { $("#drawer-close").focus(); }, 50);
  }
  function closeDrawer() {
    drawer.classList.remove("is-open"); drawer.setAttribute("aria-hidden", "true"); backdrop.hidden = true;
    if ($("#quick-view").hidden) document.body.classList.remove("no-scroll");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest(".js-open-cart")) { e.preventDefault(); openDrawer(); return; }
    if (t.closest("#drawer-close") || t === backdrop) { closeDrawer(); return; }
    var s = t.closest("[data-send]"); if (s) { send(s.getAttribute("data-send")); return; }
    var c = t.closest("[data-clear]");
    if (c) { var sid = c.getAttribute("data-clear"); items = items.filter(function (l) { return groupOf(l.sport) !== sid; }); delete sent[sid]; save(); render(); return; }
    var q = t.closest("[data-line-qty]");
    if (q) { var row = q.closest(".cart-line"), key = row.getAttribute("data-key"); var cur = items.filter(function (l) { return l.key === key; })[0]; if (cur) setQty(key, cur.qty + parseInt(q.getAttribute("data-line-qty"), 10)); return; }
    var rm = t.closest(".line-remove"); if (rm) { removeLine(rm.closest(".cart-line").getAttribute("data-key")); }
  });
  document.addEventListener("input", function (e) {
    var el = e.target; if (!el.closest || !el.closest("#order-form")) return;
    if (el.parentElement) el.parentElement.classList.remove("field-error");
    if (!document.querySelector("#order-form .field-error")) $("#form-error").hidden = true;
  });
  document.addEventListener("change", function (e) {
    var inp = e.target; if (!inp.classList.contains("qty-input")) return;
    var row = inp.closest(".cart-line"); if (!row) return;
    var n = parseInt(inp.value, 10); setQty(row.getAttribute("data-key"), isFinite(n) ? n : 1);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && drawer.classList.contains("is-open")) closeDrawer(); });

  window.CKCart = { add: add, open: openDrawer, close: closeDrawer, items: function () { return items.slice(); }, summary: buildSummary, url: messengerUrl };
  function init() { resync(); render(); }
  if (window.CK && window.CK.ready) init(); else document.addEventListener("ck:ready", init);
  updateBadge();
})();
