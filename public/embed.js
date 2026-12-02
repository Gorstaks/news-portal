/*! trach.info news embed. Usage:
 *  <div data-trach-news data-edition="hr" data-category="tech" data-limit="8"></div>
 *  <script async src="https://trach.info/embed.js"></script>
 * All data-* attributes are optional. Without data-edition the visitor's edition is detected.
 */
(function () {
  var script = document.currentScript;
  var base = "https://trach.info";
  try {
    if (script && script.src) base = new URL(script.src).origin;
  } catch (e) {}
  var ATTRS = ["edition", "category", "limit", "theme", "scope"];

  function mount(el) {
    if (el.getAttribute("data-trach-mounted")) return;
    el.setAttribute("data-trach-mounted", "1");
    var q = new URLSearchParams();
    ATTRS.forEach(function (k) {
      var v = el.getAttribute("data-" + k);
      if (v) q.set(k, v);
    });
    var f = document.createElement("iframe");
    f.src = base + "/embed/?" + q.toString();
    f.title = "trach.info news";
    f.loading = "lazy";
    f.referrerPolicy = "origin";
    f.style.cssText = "width:100%;border:0;display:block;height:" + (el.getAttribute("data-height") || 500) + "px";
    el.appendChild(f);
    window.addEventListener("message", function (e) {
      if (e.source === f.contentWindow && e.data && typeof e.data.trachHeight === "number") {
        f.style.height = Math.ceil(e.data.trachHeight) + "px";
      }
    });
  }

  function run() {
    var nodes = document.querySelectorAll("[data-trach-news]");
    for (var i = 0; i < nodes.length; i++) mount(nodes[i]);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
})();
