/*
 * "Was that helpful?" — a one-tap check after someone uses a tool.
 *
 * Shows a small card (🥀 Not really · 🌱 A little · 🌻 Helped) about a second after
 * someone opens a resource, gets directions, finishes an exercise, saves three good
 * things, etc. After a tap it offers the anonymous feedback form.
 *
 * - At most once per visit (sessionStorage), and dismissed for the visit by × or "Maybe later".
 * - Never shown after someone sees or uses crisis support in that visit.
 * - Counts only the tap (quick_rating: no / some / yes, plus which tool). Nothing typed is sent.
 *
 * Works by listening to the site's own analytics events, so it must load right after the
 * Google tag in <head> and before the other scripts.
 */
(function () {
    "use strict";
    var FORM = "https://forms.gle/pxBk7z8dh8vFdkC1A";
    var TRIGGERS = ["resource_open", "directions_open", "container_done", "rant_released", "skill_done",
        "prompt_done", "swap_done", "good_things_saved", "map_pin_open"];
    var QUIET = ["crisis_contact", "checkin_crisis_shown", "rant_checkin_shown"];
    var ss = {
        get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
        set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } }
    };
    var pinCount = 0, timer = null, box = null, lastTool = "";

    var real = typeof window.gtag === "function" ? window.gtag : null;
    function send(name, params) { if (real) { try { real("event", name, params || {}); } catch (e) { /* ignore */ } } }

    function onEvent(name) {
        if (QUIET.indexOf(name) !== -1) { ss.set("eq-fbp-quiet", "1"); clearTimeout(timer); hide(); return; }
        if (TRIGGERS.indexOf(name) === -1) return;
        if (name === "map_pin_open" && ++pinCount < 2) return;   // only after a couple of pins
        if (ss.get("eq-fbp-shown") || ss.get("eq-fbp-quiet")) return;
        clearTimeout(timer);
        lastTool = name;
        timer = setTimeout(show, 1200);
    }

    // The site sends events through window.gtag: listen, then pass them on to the real tag.
    window.gtag = function (cmd, name) {
        try { if (cmd === "event") onEvent(name); } catch (e) { /* ignore */ }
        if (real) return real.apply(this, arguments);
    };

    function el(html) { var d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; }
    function hide() { if (box) { box.remove(); box = null; } }

    function show() {
        if (ss.get("eq-fbp-quiet") || !document.body) return;
        ss.set("eq-fbp-shown", "1");
        hide();
        box = el(
            '<section class="fbp" role="dialog" aria-label="Quick feedback">' +
            '<button class="fbp-x" type="button" aria-label="Close">×</button>' +
            '<p class="fbp-q">Was that helpful?</p>' +
            '<div class="fbp-row fbp-faces">' +
            '<button type="button" data-fbp="no"><span aria-hidden="true">🥀</span><small>Not really</small></button>' +
            '<button type="button" data-fbp="some"><span aria-hidden="true">🌱</span><small>A little</small></button>' +
            '<button type="button" data-fbp="yes"><span aria-hidden="true">🌻</span><small>Helped</small></button>' +
            '</div></section>');
        document.body.appendChild(box);
        requestAnimationFrame(function () { if (box) box.classList.add("in"); });
        send("feedback_prompt_show", { tool: lastTool });
        box.addEventListener("click", function (e) {
            if (e.target.closest(".fbp-x") || e.target.closest("[data-fbp-later]")) { hide(); return; }
            var b = e.target.closest("[data-fbp]");
            if (b) answer(b.dataset.fbp);
        });
    }

    function answer(a) {
        if (!box) return;
        send("quick_rating", { answer: a, tool: lastTool });
        box.querySelector(".fbp-q").textContent =
            a === "yes" ? "Glad it helped! Got a minute to tell us what worked?"
            : a === "some" ? "Thanks! What would have made it more useful?"
            : "Sorry it missed. What were you looking for? It helps us fix it.";
        var row = box.querySelector(".fbp-row");
        row.className = "fbp-row";
        row.innerHTML = '<a class="fbp-go" href="' + FORM + '" target="_blank" rel="noopener noreferrer" data-feedback="prompt">Give feedback (anonymous, 1 min)</a>' +
            '<button type="button" data-fbp-later>Maybe later</button>';
        // prototype.js already counts feedback_open from the data-feedback attribute.
        row.querySelector(".fbp-go").addEventListener("click", function () { setTimeout(hide, 0); });
    }
})();
