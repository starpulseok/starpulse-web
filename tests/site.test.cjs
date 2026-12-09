const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const engines = require("playwright-core");

const root = path.resolve(process.env.SITE_TEST_ROOT || path.join(__dirname, ".."));
const prefix = process.env.SITE_TEST_PREFIX || "/starpulse-web/";
const mime = { html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", ico: "image/x-icon", svg: "image/svg+xml", txt: "text/plain", png: "image/png", jpg: "image/jpeg", webp: "image/webp" };
const astraEmail = "astrapulse@kolossus.com.ar";
const engine = process.env.BROWSER || "chromium";

async function setMenu(page, open) {
  const menu = page.locator(".section-menu");
  if (await menu.isVisible() && await menu.evaluate(el => el.open) !== open) {
    await menu.locator("summary").press("Enter");
  }
}
async function selectSection(page, link) {
  await setMenu(page, true);
  await link.click();
  await setMenu(page, false); // Con scripts desactivados se cierra desde el control nativo.
}


test("Navegación de las dos marcas bajo el prefijo del repositorio", async t => {
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const relative = pathname.slice(prefix.length).replace(/(^|\/)$/, "$1index.html");
    const file = path.resolve(root, relative);
    const type = mime[path.extname(file).slice(1)];
    if (!pathname.startsWith(prefix) || !file.startsWith(root + path.sep) || !type || !fs.existsSync(file)) {
      const errorPage = fs.readFileSync(path.join(root,"404.html"),"utf8");
      res.writeHead(404,{"Content-Type":mime.html}).end(process.env.SITE_TEST_ROOT ? errorPage : errorPage.replace('<base href="/starpulse-web/">', '<base href="' + prefix + '">'));
      return;
    }
    res.writeHead(200, { "Content-Type": type });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port + prefix;
  const browser = await engines[engine].launch({channel: process.env.BROWSER_CHANNEL || undefined});
  t.after(() => browser.close());

  // El alojamiento sirve el documento de error en la URL solicitada.
  for (const enabled of [false,true]) {
    const audit = await browser.newPage({javaScriptEnabled:enabled, reducedMotion:"reduce"});
    try {
      for (const [route,type] of [["","WebPage"],["kolossus/","Brand"],["astrapulse/","Brand"]]) {
        const response = await audit.goto(base + route);
        assert.equal(response.status(),200);
        assert.equal(await audit.locator("html").getAttribute("lang"),"es-AR");
        assert.equal(await audit.locator('meta[name="robots"]').getAttribute("content"),"noindex, follow");
        assert.equal(await audit.locator('link[rel="canonical"]').count(),0);
        const schema = JSON.parse(await audit.locator('script[type="application/ld+json"]').textContent());
        assert.equal((schema.mainEntity || schema)["@type"],type);
        assert.equal(await audit.locator("h1").count(),1);
        for(const meta of ['meta[name="description"]','meta[property="og:title"]','meta[property="og:description"]','meta[name="twitter:card"]']) {
          assert((await audit.locator(meta).getAttribute("content")).trim());
        }
        assert((await audit.request.get(new URL(await audit.locator('link[rel="icon"]').getAttribute("href"),audit.url()).href)).ok());
      }
      await audit.goto(base + "starpulse/?perfil=empresa#productos");
      if (enabled) {
        await audit.waitForURL(base + "astrapulse/index.html?perfil=empresa#productos");
      } else {
        await audit.locator("#productos a").click();
        await audit.waitForURL(base + "astrapulse/index.html#productos");
      }
      const missing = await audit.goto(base+"anterior/enlace-inexistente");
      assert.equal(missing.status(),404);
      assert.equal(await audit.locator("h1").innerText(),"Página no encontrada");
      for (const [label,target] of [["KOLOSSUS","kolossus/index.html"],["Astra Pulse","astrapulse/index.html"],["Volver al inicio conjunto","index.html"]]) {
        const link=audit.getByRole("link",{name:new RegExp(label)});
        assert.equal(await link.evaluate(a=>a.href),base+target);
        assert((await audit.request.get(base+target)).ok());
      }
    } finally { await audit.close(); }
  }
  await t.test("Apertura exclusiva, borradores y canales de los cinco servicios", async () => {
    for (const [width, touch, scripts] of [[390,true,true],[768,true,false],[1440,false,true],[390,false,false]]) {
      const page = await browser.newPage({ viewport:{width,height:850}, hasTouch:touch,
        javaScriptEnabled:scripts, reducedMotion:"reduce" });
      try {
        await page.goto(base + "kolossus/");
        const cards = page.locator("#servicios details.service");
        const open = cards.locator("xpath=self::*[@open]");
        assert.equal(await cards.count(),5);
        assert.equal(await open.count(),0);
        async function activate(index) {
          const summary = cards.nth(index).locator("summary");
          if (touch) await summary.tap();
          else await summary.press("Enter");
        }
        for (let from=0; from<5; from++) {
          const source = cards.nth(from);
          await activate(from);
          const note = "Consulta personalizada " + from + " & renovación";
          if (scripts) await source.locator("textarea").fill(note);
          for (let to=0; to<5; to++) {
            await activate(to);
            assert.equal(await open.count(),from === to ? 0 : 1);
            if (from !== to) assert(await cards.nth(to).locator(".answer").isVisible());
            await activate(from);
            assert.equal(await open.count(),1);
            assert(await source.locator(".answer").isVisible());
            if (scripts) {
              assert.equal(await source.locator("textarea").inputValue(),note);
              for (const [selector,param] of [[".chat","text"],[".mail","body"],[".meet-link","body"]]) {
                const url = new URL(await source.locator(selector).getAttribute("href"));
                assert(url.searchParams.get(param).includes(note));
              }
            }
          }
          await activate(from);
          assert.equal(await open.count(),0);
        }
      } finally { await page.close(); }
    }
  });
  await t.test("Menú compacto, foco, historial y orientación horizontal", async () => {
    const page = await browser.newPage({ viewport:{width:768,height:360}, hasTouch:true, reducedMotion:"reduce" });
    try {
      for (const brand of ["kolossus", "astrapulse"]) {
        await page.goto(base + brand + "/");
        const menu = page.locator(".section-menu");
        const toggle = menu.locator("summary");
        const links = page.locator("#section-links");
        const header = page.locator(".header");
        const closedHeight = (await header.boundingBox()).height;
        assert(await links.isHidden());
        await toggle.tap();
        assert(await links.isVisible());
        assert.equal((await header.boundingBox()).height, closedHeight);
        const box = await links.boundingBox();
        assert(box.y + box.height <= 360);
        await page.keyboard.press("Escape");
        assert(await toggle.evaluate(el => el === document.activeElement));
        assert(await links.isHidden());
        await toggle.tap();
        await page.touchscreen.tap(740,320);
        assert(await links.isHidden());
        await toggle.press("Space");
        await page.keyboard.press("Tab");
        const first = links.locator("a").first();
        assert(await first.evaluate(el => el === document.activeElement));
        await page.keyboard.press("Enter");
        assert(await links.isHidden());
        const target = page.locator(await first.getAttribute("href"));
        assert(await target.evaluate(el => el === document.activeElement));
        assert((await target.boundingBox()).y >= closedHeight - 1);
        await toggle.tap();
        const previous = page.url();
        const switchLink = page.locator(".switch-brand");
        const destination = await switchLink.evaluate(link => link.href);
        await switchLink.tap();
        await page.waitForURL(destination, { waitUntil:"load" });
        await page.goBack({ waitUntil:"domcontentloaded" });
        await page.waitForURL(previous);
        assert(await links.isHidden());
      }
    } finally { await page.close(); }
  });
  await t.test("La flecha de retorno sigue el radio y la tangente del ciclo", async () => {
    const page = await browser.newPage({ viewport:{width:1440,height:900}, reducedMotion:"reduce" });
    try {
      await page.goto(base + "kolossus/#ciclo");
      for (const link of await page.locator(".cycle-links a").all()) {
        await link.click();
        assert(await page.locator(".cycle-return").evaluate(path => {
          const track = document.querySelector(".circuit .track");
          const matrix = path.transform.baseVal.consolidate().matrix;
          const tip = path.getPointAtLength(path.getTotalLength()/2).matrixTransform(matrix);
          const dx = tip.x - track.cx.baseVal.value, dy = tip.y - track.cy.baseVal.value;
          return Math.abs(Math.hypot(dx,dy) - track.r.baseVal.value) < .001 &&
            Math.abs(dx*matrix.a + dy*matrix.b) < .001 && dx*matrix.b - dy*matrix.a > 0;
        }));
      }
    } finally { await page.close(); }
  });

  for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    for (const javaScriptEnabled of [false, true]) {
      await t.test(width + " px, JavaScript " + javaScriptEnabled, async t => {
        const page = await browser.newPage({ viewport: { width, height: 800 }, javaScriptEnabled, reducedMotion: "reduce" });
        t.after(() => page.close());
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        page.on("response", response => { if (response.status() >= 400) errors.push(response.url()); });
        await page.goto(base);
        assert.equal(await page.locator(".portal").count(), 2);
        assert.equal(await page.locator(".portal").first().getAttribute("href"), "kolossus/index.html");
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.locator(".portal").first().click();
        await page.locator(".joint-link").click();
        await page.waitForURL(base + "index.html");
        await page.goto(base + "#productos");
        if (javaScriptEnabled) await page.waitForURL(base + "astrapulse/index.html#productos");
        else await page.locator("#productos.legacy").click();
        assert.equal(page.url(),base + "astrapulse/index.html#productos");
        await page.goto(base);
        await page.locator(".portal.star").click();
        let headerHeight;
        for (const brand of ["Astra Pulse", "Kolossus"]) {
          await page.waitForLoadState("load");
          assert((await page.title()).toLowerCase().startsWith(brand.toLowerCase()));
          const navLinks = page.locator(".header nav a");
          assert(await page.evaluate(() => [...document.images].every(i => i.hasAttribute("alt") && i.hasAttribute("width") && i.hasAttribute("height"))));
          const height = (await page.locator(".header").boundingBox()).height;
          if (headerHeight !== undefined) assert(Math.abs(height - headerHeight) <= 1, "Altura estable entre empresas");
          headerHeight = height;
          const brandRow = page.locator(".brand-home");
          const partner = brand === "Astra Pulse" ? "KOLOSSUS" : "Astra Pulse";
          const changeBrand = brandRow.getByRole("link", { name: "Ir a " + partner });
          assert.equal(await brandRow.getByRole("link").count(), 2);
          assert(await changeBrand.isVisible());
          assert(await brandRow.getByRole("link", { name: "Inicio", exact:true }).isVisible());
          const activeLogo = brandRow.locator(".current-brand");
          assert.equal((await activeLogo.getAttribute("alt")).toLowerCase(), brand.toLowerCase());
          assert(await activeLogo.evaluate(img => {
            const rect = img.getBoundingClientRect();
            return Math.abs(rect.left + rect.width / 2 - document.documentElement.clientWidth / 2) <= 1;
          }));
          assert(await brandRow.getByRole("link").evaluateAll(items => items.every(a =>
            a.getBoundingClientRect().width >= 48 && a.getBoundingClientRect().height >= 48)));
          assert.equal(await page.locator("footer .web-credit").innerText(), "Diseño y desarrollo web: Martín J. Oberto");
          assert.equal(await page.locator('script[src*="/gsap/"]').count(), 0);
          await page.keyboard.press("Tab");
          assert.match(await page.locator(":focus").innerText(), /Saltar al contenido/);
          await setMenu(page, true);
          assert(await navLinks.evaluateAll(links => links.every(a => a.getBoundingClientRect().height >= 48 && a.getBoundingClientRect().width >= 48)));
          assert(await navLinks.evaluateAll(links => links.every((a,i) => i === 0 ||
            (document.getElementById(links[i-1].hash.slice(1)).compareDocumentPosition(document.getElementById(a.hash.slice(1))) & Node.DOCUMENT_POSITION_FOLLOWING))));
          await setMenu(page, false);
          for (const image of await page.locator("img[loading=lazy]:visible").all()) {
            await image.scrollIntoViewIfNeeded({ timeout: 5000 });
            const handle = await image.elementHandle();
            await page.waitForFunction(img => img.complete && img.naturalWidth > 0, handle, { timeout: 8000 });
            await handle.dispose();
          }
          await page.waitForFunction(() => [...document.images].filter(img => img.getClientRects().length && !img.closest("details:not([open])"))
            .every(img => img.complete && img.naturalWidth > 0), null, { timeout: 8000 });
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), await page.evaluate(() => JSON.stringify({width: innerWidth, scroll:document.documentElement.scrollWidth, elements:[...document.querySelectorAll("body *")].filter(el => el.getBoundingClientRect().right > innerWidth).map(el => [el.tagName,el.className,Math.round(el.getBoundingClientRect().right)]).slice(0,15)})));
          assert(await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')]
            .every(a => document.getElementById(a.hash.slice(1)))), brand + ": destino de anclas");
          if (brand === "Astra Pulse") {
            const recipients = await page.locator('a[href^="mailto:"]').evaluateAll(links => links.map(link => new URL(link.href).pathname));
            assert(recipients.length > 0 && recipients.every(address => address === astraEmail));
            assert.equal(await page.locator(".profile-card").count(), 2);
            assert.equal(await page.locator(".activity-card").count(), 10);
            for (const profile of await page.locator(".profile-card").all()) {
              await profile.focus();
              await page.keyboard.press("Enter");
              const group = page.locator(await profile.getAttribute("href"));
              for (const activity of await group.locator(".activity-card").all()) {
                await activity.click();
                const result = page.locator(await activity.getAttribute("href"));
                assert(await result.isVisible());
                const formats = await result.locator(".alternatives h5").allTextContents();
                const compact = ["sol-administracion","sol-comercio","sol-instituciones","sol-hogar","sol-estudio"].includes(await result.getAttribute("id"));
                assert.deepEqual(formats, compact ? ["Escritorio / CPU armada","Notebook","Mini PC"] : ["Escritorio / CPU armada","Notebook"]);
                const parts = result.locator(".parts-consult");
                await parts.locator("summary").press("Enter");
                const wa = new URL(await parts.locator('a[href^="https://wa.me/"]').getAttribute("href"));
                const mail = new URL(await parts.locator('a[href^="mailto:"]').getAttribute("href"));
                const body = wa.searchParams.get("text");
                assert.equal(body,mail.searchParams.get("body"));
                assert(body.includes("por separado") && body.includes(await result.getAttribute("data-activity")) && body.includes(await result.getAttribute("data-profile")));
                await parts.locator("summary").press("Space");
              }
            }
            await page.locator(".consult summary").click();
            if (javaScriptEnabled) {
              await page.getByRole("button", {name:"Cotización",exact:true}).click();
              const draft = page.locator(".consult textarea");
              assert.match(await draft.inputValue(), /cotización.*Creación de contenido/);
              await draft.fill("Mi consulta & programas");
              assert.equal(new URL(await page.locator("#explore-wa").getAttribute("href")).searchParams.get("text"),await draft.inputValue());
              const mail = new URL(await page.locator("#explore-email").getAttribute("href"));
              assert.equal(mail.pathname, astraEmail);
              assert.equal(mail.searchParams.get("subject"), "Consulta para Astra Pulse");
              assert.equal(mail.searchParams.get("body"), await draft.inputValue());
            }
            assert(await page.locator("#explore-email").isVisible());
          } else {
            await selectSection(page, page.getByRole("navigation").getByRole("link", {name:"Trayectoria"}));
            await selectSection(page, page.getByRole("navigation").getByRole("link", { name:"Experiencia", exact:true }));
            const sectors = page.locator("#experiencia h3");
            assert.deepEqual(await sectors.allTextContents(), ["Industria","Comercio","Agroindustria","Servicios profesionales","Salud","Educación","Instituciones"]);
            const applications = page.locator("#soluciones-practicas details");
            assert.equal(await applications.count(), 7);
            for (const item of await applications.all()) {
              await item.locator("summary").focus();
              await page.keyboard.press("Enter");
              assert(await item.locator("p").isVisible());
              await page.keyboard.press("Space");
              assert(await item.locator("p").isHidden());
            }
            const tech = page.locator("#tecnologias");
            const categories = require("../tools/tecnologias.json").categories;
            const cards = tech.locator(".tech-card");
            assert.equal(await cards.count(), 8);
            assert.equal(await cards.locator("li").count(), 65);
            assert.equal(await cards.locator("li a, li [role=link], li [onclick], li [tabindex]").count(), 0);
            assert.deepEqual(await cards.locator("h3").allTextContents(), categories.map(c => c.title));
            for (const [index, card] of (await cards.all()).entries()) {
              const { technologies, featured } = categories[index];
              assert.deepEqual(await card.locator(":scope > ul li > span").allTextContents(), featured);
              assert.deepEqual(await card.locator("details li > span").allTextContents(), technologies.filter(t => !featured.includes(t.name)).map(t => t.name));
              for (const item of technologies.filter(t => t.concept)) {
                const pictogram = card.locator("li").filter({ has: page.locator('use[href="tecnologias/conceptos.svg#' + item.concept + '"]') });
                assert((await pictogram.allTextContents()).includes(item.name));
              }
              async function checkLabels(items) {
                assert(await items.evaluateAll(nodes => nodes.every(node => {
                  const graphic = node.querySelector("img, svg").getBoundingClientRect();
                  const label = node.querySelector("span").getBoundingClientRect();
                  return getComputedStyle(node.querySelector("span")).textDecorationLine === "none" && graphic.width > 0 && graphic.height > 0 && label.height > 0 &&
                    label.top >= graphic.bottom - 1 &&
                    Math.abs((label.left + label.right) - (graphic.left + graphic.right)) <= 2 &&
                    node.scrollWidth <= node.clientWidth + 1;
                })));
              }
              await checkLabels(card.locator(":scope > ul li"));
              const extra = card.locator("details");
              if (await extra.count()) {
                const first = extra.locator("li").first();
                assert(await first.isHidden());
                await extra.locator("summary").focus();
                await page.keyboard.press("Enter");
                assert(await first.isVisible());
                await checkLabels(extra.locator("li"));
                for (const image of await extra.locator("img").all()) {
                  await image.scrollIntoViewIfNeeded();
                  const handle = await image.elementHandle();
                  try {
                    await page.waitForFunction(img => img.complete && img.naturalWidth > 0 && img.naturalHeight > 0,
                      handle, { timeout: 8000 });
                  } finally {
                    await handle.dispose();
                  }
                }
                await page.keyboard.press("Space");
                assert(await first.isHidden());
              }
              for (const logo of await card.locator("img").all()) {
                assert.equal(await logo.getAttribute("alt"), "");
                const owner = logo.locator("..");
                const name = await owner.locator(":scope > span").textContent();
                const item = technologies.find(t => t.name === name);
                assert.equal(await logo.getAttribute("src"), "tecnologias/" + item.logo);
                if (item.caption) assert.equal(await owner.locator("small").textContent(), item.caption);
                assert((await page.request.get(new URL(await logo.getAttribute("src"), page.url()).href)).ok());
              }
            }
            assert.equal(await tech.getByRole("link",{name:"Conversar sobre mi organización"}).getAttribute("href"), "#contacto");
            const history = page.locator("#historia");
            assert.equal(await history.locator(".history-line > li").count(), 3);
            for (const detail of await history.locator("details").all()) {
              const trigger = detail.locator("summary");
              await trigger.focus();
              await page.keyboard.press("Enter");
              assert(await detail.locator("p").isVisible());
              await page.keyboard.press("Space");
              assert(await detail.locator("p").isHidden());
            }
            assert.equal(await history.getByText(/IS2ME/i).count(), 0);
            await selectSection(page, page.getByRole("navigation").getByRole("link", {name:"Equipo", exact:true}));
            const profiles = page.locator("#equipo article");
            assert.deepEqual(await profiles.locator("h3").allTextContents(), ["Esp. Ing. Darío J. Oberto","Martín J. Oberto"]);
            for (const profile of await profiles.all()) {
              const summary = profile.locator("summary");
              await summary.press("Enter");
              assert(await profile.locator("details p").isVisible());
              await summary.press("Space");
              assert(await profile.locator("details p").isHidden());
            }
            assert.equal(await history.locator("#cluster a").getAttribute("href"), "https://clustersanfrancisco.com.ar/");
            assert.equal(await history.locator('a[href^="https://www.iso.org/"]').count(), 2);
            const cycle = page.locator("#ciclo");
            const nodes = cycle.locator(".cycle-links a");
            assert.equal(await nodes.count(), 6);
            assert.equal(await cycle.locator(".phase:visible").count(), javaScriptEnabled ? 1 : 6);
            for (const i of [5, 0, 3, 1, 4, 2]) {
              const link = nodes.nth(i);
              await link.focus();
              await page.keyboard.press("Enter");
              const panel = page.locator(await link.getAttribute("href"));
              assert(await panel.isVisible());
              if (javaScriptEnabled) {
                assert.equal(await link.getAttribute("aria-current"), "step");
                assert.equal(await cycle.locator(".phase:visible").count(), 1);
              }
              const related = panel.locator('a[href^="#servicio-"]');
              const target = page.locator(await related.getAttribute("href"));
              assert.equal(await target.count(), 1);
              if (javaScriptEnabled) {
                await related.click();
                assert(await target.evaluate(el => el.open));
                await target.locator("summary").click();
              }
            }
            assert.equal(await cycle.locator(".cycle-contact a").getAttribute("href"), "#contacto");
            const services = page.locator("details.service");
            assert.equal(await services.count(), 5);
            for (const card of await services.all()) {
              const summary = card.locator("summary");
              await summary.focus();
              await page.keyboard.press("Enter");
              assert(await card.locator(".answer").isVisible());
              const draft = card.locator("textarea");
              if (javaScriptEnabled) await draft.fill("Consulta sobre TI & coordinación");
              const chat = new URL(await card.locator(".chat").getAttribute("href"));
              const mail = new URL(await card.locator(".mail").getAttribute("href"));
              const meeting = new URL(await card.locator(".meet-link").getAttribute("href"));
              assert.equal(chat.pathname, "/5493564663933");
              assert.equal(mail.pathname, "dariooberto@kolossus.com.ar");
              assert.equal(chat.searchParams.get("text"), mail.searchParams.get("body"));
              assert(meeting.searchParams.get("body").includes("coordinar una reunión"));
              if (javaScriptEnabled) assert.equal(mail.searchParams.get("body"),await draft.inputValue());
              await summary.click();
            }
          }
          const year = javaScriptEnabled ? await page.evaluate(() => new Date().getFullYear()) : 2026;
          assert((await page.locator(".footer-brand").innerText()).includes("© " + year));
          if (brand === "Kolossus") {
            assert.match(await page.locator(".people article").first().innerText(), /Darío Julián Oberto/);
            for (const link of await page.locator("#contacto > .contact-actions a").all()) {
              assert.match(await link.getAttribute("href"), /5493564663933|dariooberto@kolossus/);
            }
          }
          const editor = page.locator(".contact-editor");
          if (!javaScriptEnabled) {
            assert(await editor.isHidden());
            const contextual = page.locator(brand === "Astra Pulse" ? ".solution [data-compose]" : ".phase [data-compose]").first();
            const fallback = new URL(await contextual.getAttribute("href"));
            assert.equal(fallback.protocol,"mailto:");
            assert(fallback.searchParams.get("body").includes(brand === "Astra Pulse" ? "Empresa · Administración" : "Necesidad"));
            assert(await page.locator('#contacto a[href^="mailto:"]').first().isVisible());
            assert(await page.locator('#contacto a[href^="https://wa.me/"]').first().isVisible());
          } else {
            if (brand === "Kolossus") {
              const service = page.locator(".service").first();
              await service.locator("summary").click();
              await service.locator("[data-compose]").click();
              assert.match(await editor.locator("[data-draft]").inputValue(), /Servicio: Consultoría e ingeniería TI/);
              await service.locator("summary").click();
            } else {
              for (const [profile, intent] of [["empresa","Cotización"],["persona","Asesoramiento"]]) {
                await page.locator('.profile-card[href="#perfil-' + profile + '"]').click();
                await page.locator(".solution:visible [data-compose]").click();
                await editor.locator("[data-type]").selectOption(intent);
                const text = await editor.locator("[data-draft]").inputValue();
                assert(text.includes(intent) && text.toLowerCase().includes("perfil: " + profile));
              }
            }
            if (brand === "Astra Pulse") await page.locator('.profile-card[href="#perfil-empresa"]').click();
            else await page.locator('.cycle-links a[href="#fase-01"]').click();
            const entry = brand === "Astra Pulse" ? page.locator(".solution:visible [data-compose]").first()
              : page.locator(".phase:visible [data-compose]");
            await entry.click();
            const draft = editor.locator("[data-draft]");
            assert.match(await draft.inputValue(), brand === "Astra Pulse" ? /Perfil: Empresa.*\nActividad:/ : /Etapa: Necesidad/);
            await editor.locator("summary").click();
            await editor.locator('[data-field^="Nombre"]').fill("Sol & Río");
            if (brand === "Kolossus") {
              assert.equal(await editor.locator("[data-recipient] option:checked").getAttribute("data-email"), "dariooberto@kolossus.com.ar");
              await editor.locator("[data-recipient]").selectOption({label:"Martín Julián Oberto · Infraestructura y Desarrollo TI"});
              await editor.locator("[data-type]").selectOption("Reunión");
              assert.match(await draft.inputValue(), /coordinar una reunión/);
              assert.equal(new URL(await editor.locator("[data-chat]").getAttribute("href")).pathname, "/5493564661474");
              assert.equal(await page.locator("#contacto > .contact-actions a").nth(1).getAttribute("href"), "https://wa.me/5493564661474");
              assert.equal(new URL(await editor.locator("[data-mail]").getAttribute("href")).pathname,"martinjoberto@kolossus.com.ar");
            } else {
              await editor.locator('[data-field="Cantidad de equipos o puestos"]').fill("3");
              await editor.locator('[data-field="Alternativas"]').selectOption("Notebook");
              assert.match(await draft.inputValue(), /Alternativas: Notebook/);
            }
            const generated = await draft.inputValue();
            assert(generated.includes("Sol & Río"));
            const custom = generated + "\nPrueba & + # %";
            await draft.fill(custom);
            const editedMail = new URL(await editor.locator("[data-mail]").getAttribute("href"));
            if (brand === "Astra Pulse") assert.equal(editedMail.pathname, astraEmail);
            assert.equal(editedMail.searchParams.get("body"),custom);
            assert.equal(new URL(await editor.locator("[data-chat]").getAttribute("href")).searchParams.get("text"),custom);
            await page.evaluate(() => Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async s => {window.copiedDraft=s;}}}));
            await editor.locator("[data-copy]").click();
            assert.equal(await page.evaluate(()=>window.copiedDraft),custom);
            await draft.fill("");
            assert.equal(await editor.locator("[data-chat]").getAttribute("href"), null);
            await editor.locator("[data-rebuild]").click();
            assert.equal(await draft.inputValue(), generated);
            await editor.locator("summary").click();
          }
          const first = page.locator('nav a[href^="#"]').first();
          await selectSection(page, first);
          if (javaScriptEnabled) {
            await page.waitForFunction(() => document.querySelector('nav a[aria-current="location"]')?.hash === location.hash);
            assert.equal(await page.locator('nav [aria-current]').count(), 1);
          }
          if (brand === "Astra Pulse") {
            const categories = page.locator("#productos details");
            assert.equal(await categories.count(), 4);
            for (const category of await categories.all()) {
              await category.locator("summary").focus();
              await page.keyboard.press("Enter");
              assert(await category.locator("li").first().isVisible());
            }
            const messages = new Set();
            for (const id of ["waPC", "waAsesor", "waProducto", "waBottom"]) {
              const url = new URL(await page.locator("#" + id).getAttribute("href"));
              assert.equal(url.origin + url.pathname, "https://wa.me/5493564661474");
              assert(url.searchParams.get("text")?.trim());
              messages.add(url.searchParams.get("text"));
            }
            assert.equal(messages.size, 4);
            assert.equal(await page.getByText("Consultar por un armado").getAttribute("href"), await page.locator("#waPC").getAttribute("href"));
            const icon = await page.request.get(new URL(await page.locator('link[rel="icon"]').getAttribute("href"), page.url()).href);
            const ico = await icon.body();
            assert.equal(ico.readUInt16LE(2), 1);
            assert.equal(ico.readUInt16LE(4), 3);
            assert.deepEqual([6, 22, 38].map(offset => [ico[offset], ico[offset + 1]]),
              [[16, 16], [32, 32], [48, 48]]);
            await changeBrand.press("Enter");
            assert.equal(page.url(), base + "kolossus/index.html");
          } else {
            assert.equal(await page.locator('a[href*="linktr.ee"]').getAttribute("href"), "https://linktr.ee/kolossusti");
            assert.equal(await page.locator("details.service").count(), 5);
            assert.equal(await page.locator('.people a[href^="mailto:"]').count(), 2);
            for (const number of ["5493564661474", "5493564663933"]) {
              const href = await page.locator('.people a[href^="https://wa.me/' + number + '"]').getAttribute("href");
              assert(new URL(href).searchParams.get("text").includes("empresa"));
            }
            assert(await page.getByText("Evolución tecnológica y transformación digital", { exact:true }).isVisible());
            await page.locator("main summary").first().focus();
            await page.keyboard.press("Enter");
            assert.equal(await page.locator("main details[open]").count(), 1);
            await page.getByText("Volver arriba ↑").click();
            assert.equal(new URL(page.url()).hash, "#inicio");
            await changeBrand.click();
            assert.equal(page.url(), base + "astrapulse/index.html");
            await page.locator("footer").getByRole("link", {name:"Inicio",exact:true}).click();
            assert.equal(page.url(),base + "index.html");
          }
        }
        await page.locator(".portal.star").click();
        const story = page.locator("#quienes");
        assert.equal(await story.locator(".storyline li").count(), 3);
        assert.match(await story.locator("li").first().innerText(), /KOLOSSUS, desde 2004/);
        const companyLink = page.getByRole("link", { name: "Conocer las soluciones de KOLOSSUS" });
        if (javaScriptEnabled) {
          await page.locator('.profile-card[href="#perfil-persona"]').click();
          assert(await companyLink.isHidden());
          await page.locator('.profile-card[href="#perfil-empresa"]').click();
        }
        await companyLink.waitFor({ state: "visible", timeout: 5000 });
        await companyLink.focus();
        await page.keyboard.press("Enter");
        await page.waitForURL(base + "kolossus/index.html#servicios");
        const equipment = page.locator("#servicio-equipamiento");
        // La navegación al fragmento puede terminar de posicionar el foco después de la carga.
        const equipmentSummary = equipment.locator("summary");
        await equipmentSummary.scrollIntoViewIfNeeded();
        await equipmentSummary.press("Enter");
        const equipmentLink = equipment.getByRole("link", { name: "Explorar equipamiento en Astra Pulse" });
        assert(await equipmentLink.isVisible());
        await equipmentLink.focus();
        await page.keyboard.press("Enter");
        await page.waitForURL(base + "astrapulse/index.html#orientador");
        assert(await page.locator("#perfil-empresa").isVisible());
        assert.deepEqual(errors, []);
      });
    }
  }
});


test("Plan SEO con un origen ficticio y subdirectorio", () => {
  const { productionPlan } = require("../tools/plan-seo.cjs");
  const plan = productionPlan("https://ejemplo.invalid/ensayo/");
  assert.equal(plan.pages.length,3);
  assert.equal(plan.pages[2].canonical,"https://ejemplo.invalid/ensayo/astrapulse/");
  assert.equal(plan.pages[1].canonical,"https://ejemplo.invalid/ensayo/kolossus/");
  assert.equal(plan.errorBase,"/ensayo/");
  assert.equal((plan.sitemap.match(/<loc>/g)||[]).length,3);
  assert(plan.robots.includes("https://ejemplo.invalid/ensayo/sitemap.xml"));
  assert.throws(()=>productionPlan("http://ejemplo.invalid/"));
});

test("El plan SEO rechaza rutas ambiguas y destinos incompletos", () => {
  const { productionPlan } = require("../tools/plan-seo.cjs");
  for (const url of ["https://ejemplo.invalid/a/../b/", "https://ejemplo.invalid/%2e%2e/",
                     "https://ejemplo.invalid/.git/", "http://ejemplo.invalid/"]) {
    assert.throws(() => productionPlan(url));
  }
  const config = { entrada: "https://ejemplo.invalid/", kolossus: "https://ejemplo.invalid/k/",
                   astrapulse: "https://ejemplo.invalid/s/" };
  assert.throws(() => productionPlan(config));
  assert.throws(() => productionPlan({ ...config, imagenConjunta: config.entrada }));
});

test("El catálogo estático coincide con los datos y los gráficos locales son pasivos", () => {
  const { execFileSync } = require("node:child_process");
  execFileSync(process.execPath, [path.join(__dirname, "../tools/tecnologias.cjs"), "--check"]);
  const catalog = require("../tools/tecnologias.json");
  const entries = catalog.categories.flatMap(category => category.technologies);
  assert.equal(new Set(entries.map(entry => entry.name)).size, 65);
  for (const entry of entries) {
    if (entry.state) assert(catalog.states.includes(entry.state));
    if (!entry.logo) continue;
    const bytes = fs.readFileSync(path.join(root, "kolossus/tecnologias", entry.logo));
    if (entry.logo.endsWith(".webp")) {
      assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
      continue;
    }
    const svg = bytes.toString("utf8");
    assert.match(svg, /<svg [^>]*viewBox=/);
    assert.match(svg, /<path /);
    assert.doesNotMatch(svg, /<!DOCTYPE|<script|<foreignObject|<image|<style|\son\w+=|href=|url\((?!#[\w.-]+\))/i);
  }
});

test("Las fichas distinguen procedencia, representación visible y clasificación institucional", () => {
  const catalog = require("../tools/tecnologias.json");
  const allowed = new Set(["Logotipo oficial incorporado", "Logotipo pendiente de verificación", "Icono conceptual", "Identificación mediante texto"]);
  for (const category of catalog.categories) {
    const names = category.technologies.map(t => t.name);
    assert.equal(new Set(category.featured).size, category.featured.length);
    assert(category.featured.every(name => names.includes(name)));
    for (const tech of category.technologies) {
      assert(allowed.has(tech.visual));
      assert.equal(Boolean(tech.logo), tech.visual === "Logotipo oficial incorporado");
      assert.equal(Boolean(catalog.conceptIcons[tech.concept]), tech.visual === "Icono conceptual");
      assert(tech.brandGuide.startsWith("https://") && tech.visualNote);
      if (tech.logo) assert(tech.assetSource.startsWith("https://") && tech.brandLink.startsWith("https://"));
    }
  }
});

test("Las 65 tecnologías tienen una representación y los pictogramas se resuelven localmente", () => {
  const catalog = require("../tools/tecnologias.json");
  const entries = catalog.categories.flatMap(category => category.technologies);
  const sprite = fs.readFileSync(path.join(root, "kolossus/tecnologias/conceptos.svg"), "utf8");
  const ids = Array.from(sprite.matchAll(/<symbol id="([^"]+)"/g), match => match[1]);
  assert.equal(ids.length, new Set(ids).size);
  assert.equal(entries.filter(item => item.logo).length, 13);
  assert.equal(entries.filter(item => item.concept).length, 52);
  for (const item of entries) {
    assert.notEqual(Boolean(item.logo), Boolean(item.concept));
    if (item.concept) assert(ids.includes(item.concept));
  }
  assert.doesNotMatch(sprite, /<!DOCTYPE|<script|<foreignObject|<image|href=|\son\w+=/i);
});

test("El inventario incluye cada identidad local y los créditos remiten a su original", () => {
  const catalog = require("../tools/tecnologias.json");
  const inventory = new Set(fs.readFileSync(path.join(__dirname, "../tools/publicacion.txt"), "utf8").trim().split(/\r?\n/));
  const credits = fs.readFileSync(path.join(root, "kolossus/tecnologias/creditos.txt"), "utf8");
  for (const item of catalog.categories.flatMap(category => category.technologies)) {
    assert(inventory.has("kolossus/tecnologias/" + (item.logo || "conceptos.svg")), item.name);
    if (item.logo) assert(credits.includes(item.assetSource), item.name);
  }
});
