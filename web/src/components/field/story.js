import { createField } from "./world.js";

const svg = (path) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.55" aria-hidden="true"><path d="' +
  path +
  '"/></svg>';
const arrow = svg("M3 12H21M14 5L21 12L14 19");
const down = svg("M12 2V22M5 15L12 22L19 15");
const logo =
  '<button class="brand" data-stop="0">' +
  svg(
    "M3 21H21M12 21V13C12 5 19 4 22 4C22 12 15 13 12 13C12 8 6 7 2 7C2 12 6 14 12 14"
  ) +
  "Kisan Drishti</button>";
const meta = (s) => '<div class="meta"><span class="stroke"></span>' + s + "</div>";

const samples = [
  [
    "Is sample A registered for onion?",
    "Registered for this crop",
    "The crop and pest match this example entry. Check the exact formulation on the packet.",
    "#245b38",
  ],
  [
    "Is sample B banned?",
    "Do not spray",
    "This example appears on the ban list. No dose is shown.",
    "#8e1b14",
  ],
  [
    "Can you verify sample C?",
    "We could not verify this",
    "No matching formulation was found. The waiting period is unknown. Ask your local KVK.",
    "#505b53",
  ],
];

const voice = Array.from(
  { length: 42 },
  (_, i) =>
    '<span style="height:' +
    Math.round(3 + Math.abs(Math.sin(i * 0.66) * Math.cos(i * 0.28) * 32)) +
    'px"></span>'
).join("");

function page(live, lang) {
  const orgButton =
    '<button class="text-link" data-to="org">FPO or buyer sign in</button>';
  const primary =
    '<button class="action" data-to="farmer">Start as a farmer ' + arrow + "</button>";
  const langBtn = (code, label) =>
    '<button type="button" data-lang="' +
    code +
    '" aria-pressed="' +
    (lang === code ? "true" : "false") +
    '">' +
    label +
    "</button>";

  return `<div class="track"><div class="stage">
<div class="errorStill"></div><canvas aria-hidden="true"></canvas>
<div class="shade shadeL"></div><div class="shade shadeR"></div><div class="sky"></div>
<div class="navline">${logo}<div class="kf-nav"><button data-stop=".218">How it works</button><button data-stop=".81">Harvest</button><button data-to="fpo">FPOs &amp; buyers</button></div>
${live ? '<button data-to="farmer" class="entry">Sign in ' + arrow + "</button>" : '<button data-to="try" class="entry">Try a check ' + arrow + "</button>"}</div>
<section class="beat beat0">${meta("Maharashtra &nbsp; / &nbsp; Field guide")}<h1>Check before<br><i>you spray.</i></h1>
<p>Ask in Marathi, Hindi or English. Check the verified list for your crop and see when you can harvest.</p>
<div class="pill">${live ? primary + orgButton : '<button class="action" data-stop=".205">Enter the field ' + down + "</button>"}</div></section>
<section class="beat beat1">${meta("01 &nbsp; / &nbsp; Ask in your language")}<h2>“Can I use this<br>on <i>my onions?”</i></h2>
<div class="wave" aria-hidden="true">${voice}<b>VOICE OR TEXT</b></div>
<p>Name your crop, the pest and the product. We’ll ask for any details still missing.</p></section>
<section class="beat beat2">${meta("02 &nbsp; / &nbsp; The label")}<h2>One packet.<br><i>One check.</i></h2>
<p>Match the exact formulation to the crop and pest. If there’s no verified match, ask your local KVK.</p><div class="pill"><button class="text-link" data-to="try">Try a sample check ${arrow}</button></div></section>
<section class="beat beat3">${meta("03 &nbsp; / &nbsp; Field record")}<h2>When can<br>I <i>harvest?</i></h2><p>Log the spray date. Follow the waiting period for each recorded product.</p>
<div class="duration"><span>24 Dec</span><small>Sample timeline</small></div></section>
<section class="beat beat4">${meta("04 &nbsp; / &nbsp; From the field")}<h2>A record <i>you own.</i></h2><p>Your spray history stays private until you choose to share a lot.</p></section>
<div class="footline"><button class="scroll" data-next>${down}<span>Scroll into the farm</span></button><div class="progress"><div></div></div><button data-to="fpo">Skip the tour ${arrow}</button></div>
</div></div>
<div class="below"><section class="duo" data-part="fpo">
<div>${meta("For FPOs &amp; buyers")}<h2>Shared on<br><i>your terms.</i></h2><p>Choose a lot and the organisation that can see its record. Compare what you shared with what’s changed since. Withdraw access at any time.</p>
<div class="pill">${live ? orgButton : '<button class="action" data-to="try">Try a sample ' + arrow + "</button>"}</div></div>
<div class="photo"><img alt="Two farmers reviewing a ledger at an onion collection point"></div></section>
<section class="samples" data-part="try">
<div>${meta("Example only · fictional products")}<h2>Check a label</h2>${samples.map((s, i) => '<button class="sample-choice" data-sample="' + i + '">' + s[0] + arrow + "</button>").join("")}</div>
<div aria-live="polite" class="answer"><div class="meta"></div><h3></h3><p></p></div></section>
<section class="end">${meta("Where the answers come from")}<h2>Know the source.</h2>
<p>Verified uses cover onion and soybean. Ban checks can apply to other crops. Kisan Drishti draws on CIB&amp;RC lists, MPKV district bulletins and local KVK contacts.</p>
<div class="pill">${live ? primary + orgButton : '<button data-stop="0" class="action">Return to the valley ' + arrow + "</button>"}</div>
<div class="credits">${logo}<div class="lang-row" role="group" aria-label="Language">${langBtn("mr", "मराठी")}<span>/</span>${langBtn("hi", "हिंदी")}<span>/</span>${langBtn("en", "English")}</div><button data-to="help">KVK help ${arrow}</button><button data-stop="0">Back to top ↑</button></div></section></div>`;
}

const clamp = (t) => Math.min(1, Math.max(0, t));
function smooth(a, b, t) {
  const h = clamp((t - a) / (b - a));
  return h * h * (3 - 2 * h);
}

export function mountStory(
  root,
  { T, url, onFarmer, onOrganisation, onLanguage, onHelp, lang = "en", realtime = true }
) {
  const live = Boolean(onFarmer && onOrganisation);
  root.classList.add("kf");
  root.innerHTML = page(live, lang);
  const one = (s) => root.querySelector(s);
  const all = (s) => Array.from(root.querySelectorAll(s));
  const track = one(".track");
  const stage = one(".stage");
  const canvas = one("canvas");
  const poster = one(".errorStill");
  one(".photo img").src = url("org");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let field = null;
  let frame = 0;
  let target = 0;
  let p = 0;
  let last = 0;
  let disposed = false;
  let shot = -1;

  const beats = all(".beat");
  const bars = all(".wave span");
  const lastDates = one(".duration span");
  const times = [
    [0, 0, 0.038, 0.125],
    [0.17, 0.222, 0.316, 0.394],
    [0.485, 0.536, 0.637, 0.706],
    [0.704, 0.756, 0.856, 0.902],
    [0.935, 0.973, 1, 1],
  ];
  const stills = ["start", "onion", "packet", "book", "sky"];
  const sURL = (n) => 'url("' + url(n) + '")';

  function show(q) {
    const isStatic = motion.matches || !field;
    if (isStatic) {
      const n = q < 0.142 ? 0 : q < 0.426 ? 1 : q < 0.705 ? 2 : q < 0.92 ? 3 : 4;
      if (shot !== n) {
        shot = n;
        poster.style.backgroundImage = sURL(stills[n]);
      }
      poster.style.visibility = "visible";
      canvas.style.visibility = "hidden";
    } else {
      canvas.style.visibility = "visible";
      poster.style.visibility = "hidden";
      field.draw(q);
    }
    const alpha = times.map(
      ([a, b, c, d], j) =>
        (j === 0 ? 1 : smooth(a, b, q)) * (j === 4 ? 1 : 1 - smooth(c, d, q))
    );
    const pos = [0, 0.265, 0.581, 0.8, 0.98];
    beats.forEach((el, j) => {
      const h = alpha[j];
      el.style.opacity = h;
      el.style.visibility = h < 0.015 ? "hidden" : "visible";
      el.inert = h < 0.2;
      const drift = motion.matches
        ? 0
        : Math.min(0.36, Math.max(-0.36, (q - pos[j]) * (j === 0 ? 1.54 : 1.4)));
      el.style.transform = "translate3d(0,calc(-45% - " + drift * 100 + "vh),0)";
    });
    one(".shadeL").style.opacity = Math.min(1, alpha[0] + alpha[1] + alpha[2] + 0.09);
    one(".shadeR").style.opacity = Math.min(1, alpha[3] * 1.25);
    one(".progress div").style.transform = "scaleX(" + q + ")";
    one(".scroll span").textContent =
      q < 0.13
        ? "Scroll into the farm"
        : q < 0.43
        ? "To the workbench"
        : q < 0.69
        ? "Open the record"
        : q < 0.93
        ? "Back to the valley"
        : "Meet the growers";
    if (alpha[1] > 0) {
      bars.forEach((el, j) => {
        el.style.transform =
          "scaleY(" +
          (motion.matches ? 1 : 0.16 + 0.84 * Math.abs(Math.sin(q * 65 + j * 0.26))) +
          ")";
      });
    }
    const d = 24 + Math.round(21 * smooth(0.735, 0.853, q));
    lastDates.textContent = d <= 31 ? d + " Dec" : d - 31 + " Jan";
  }

  function step(now) {
    frame = 0;
    if (disposed) return;
    const dt = Math.min(78, now - (last || now - 16));
    last = now;
    p += (target - p) * (motion.matches || !realtime ? 1 : 1 - Math.exp(-dt / 109));
    if (Math.abs(target - p) < 0.0002) p = target;
    show(p);
    if (p !== target) frame = requestAnimationFrame(step);
  }

  function update() {
    const rect = track.getBoundingClientRect();
    target = clamp(-rect.top / Math.max(1, rect.height - stage.clientHeight));
    if (rect.bottom < 0 || rect.top > innerHeight) {
      p = target;
      return;
    }
    if (!frame) frame = requestAnimationFrame(step);
  }

  function resize() {
    field?.resize();
    update();
  }

  const instant = () => (motion.matches ? "instant" : "smooth");
  function go(q) {
    window.scrollTo({
      top:
        scrollY +
        track.getBoundingClientRect().top +
        q * (track.clientHeight - stage.clientHeight),
      behavior: instant(),
    });
  }

  function choose(i) {
    all("[data-sample]").forEach((x, j) =>
      x.setAttribute("aria-pressed", i === j ? "true" : "false")
    );
    one(".answer .meta").textContent = "Sample " + "ABC"[i] + " / Onion";
    one(".answer h3").textContent = samples[i][1];
    one(".answer p").textContent = samples[i][2];
    one(".answer").style.setProperty("--accent", samples[i][3]);
  }
  choose(0);

  function click(e) {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.stop !== undefined) go(+d.stop);
    else if (d.next !== undefined) {
      const n = [0.235, 0.572, 0.794, 0.993].find((x) => x > target + 0.045);
      if (n) go(n);
      else one('[data-part="fpo"]').scrollIntoView({ behavior: instant() });
    } else if (d.to === "farmer") onFarmer?.();
    else if (d.to === "org") onOrganisation?.();
    else if (d.to === "help") onHelp?.();
    else if (d.lang) {
      all("[data-lang]").forEach((el) =>
        el.setAttribute("aria-pressed", el.dataset.lang === d.lang ? "true" : "false")
      );
      onLanguage?.(d.lang);
    } else if (d.to) {
      const el = one('[data-part="' + d.to + '"]');
      if (el) el.scrollIntoView({ behavior: instant() });
    } else if (d.sample !== undefined) choose(+d.sample);
  }

  function stopGL() {
    field?.dispose();
    field = null;
    update();
  }

  canvas.addEventListener("webglcontextlost", stopGL);
  root.addEventListener("click", click);
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", resize);
  motion.addEventListener("change", update);
  update();
  p = target;
  show(target);

  const ready =
    T && !motion.matches && !navigator.connection?.saveData
      ? createField(T, canvas, url)
          .then((f) => {
            if (disposed) {
              f.dispose();
              return;
            }
            field = f;
            resize();
            show(p);
          })
          .catch((e) => {
            console.warn("Using the still version of the field.", e);
            stopGL();
          })
      : Promise.resolve();

  return {
    ready,
    seek(q) {
      p = target = clamp(q);
      show(p);
    },
    dispose() {
      disposed = true;
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", resize);
      motion.removeEventListener("change", update);
      root.removeEventListener("click", click);
      canvas.removeEventListener("webglcontextlost", stopGL);
      cancelAnimationFrame(frame);
      field?.dispose();
      root.replaceChildren();
      root.classList.remove("kf");
    },
  };
}
