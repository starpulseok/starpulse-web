// Regenerar el fragmento estático de KOLOSSUS desde el catálogo editorial.
const fs = require("node:fs");
const path = require("node:path");
const catalog = require("./tecnologias.json");
const page = path.resolve(__dirname, "../kolossus/index.html");

function escape(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function list(items) {
  return '<ul class="tech-names">' + items.map(item => {
    const label = escape(item.name);
    let content = label;
    if (item.logo) {
      const image = `<img src="tecnologias/${escape(item.logo)}" alt="" width="96" height="48" loading="lazy">`;
      content = `${image}<span>${label}</span>`;
    } else if (item.concept) {
      content = `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><use href="tecnologias/conceptos.svg#${escape(item.concept)}"/></svg><span>${label}</span>`;
    }
    const caption = item.caption ? `<small class="tech-caption">${escape(item.caption)}</small>` : "";
    const emphasis = item.emphasizeName ? ' class="tech-name-emphasis"' : "";
    return `<li${emphasis} title="${label}">${content}${caption}</li>`;
  }).join("") + "</ul>";
}

function card(category, index) {
  const title = escape(category.title);
  const items = category.technologies;
  const visible = items.filter(item => category.featured.includes(item.name));
  const remaining = items.filter(item => !category.featured.includes(item.name));
  const more = remaining.length
    ? `<details><summary aria-label="Ver más tecnologías de ${title}">Ver más tecnologías</summary>${list(remaining)}</details>`
    : "";
  const note = category.note ? `<small>${escape(category.note)}</small>` : "";
  const methods = category.methods ? `<p class="tech-methods">${category.methods.map(escape).join(" · ")}</p>` : "";
  return `        <article class="tech-card${category.note ? " tech-evolution" : ""}">
          <div class="tech-sign"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="${escape(category.icon)}"/></svg><span aria-hidden="true">${String(index + 1).padStart(2,"0")}</span></div>
          <h3>${title}</h3>${note}
          <p>${escape(category.description)}</p>
          ${methods}${list(visible)}${more ? "\n          " + more : ""}
        </article>`;
}

const section = `<section id="tecnologias" aria-labelledby="technology-title">
      <h2 id="technology-title">${escape(catalog.title)}</h2>
      <p>${escape(catalog.intro)}</p>
      <div class="tech-grid">
${catalog.categories.map(card).join("\n")}
      </div>
      <p class="tech-notice">${escape(catalog.notice)}</p>
      <a class="button" href="#contacto">Conversar sobre mi organización</a>
      <a class="tech-credits" href="tecnologias/creditos.txt">Créditos de los logotipos</a>
    </section>`;

const original = fs.readFileSync(page, "utf8");
const target = /<section id="tecnologias"[^>]*>[\s\S]*?<\/section>/g;
if (Array.from(original.matchAll(target)).length !== 1) throw new Error("Debe existir una única sección #tecnologias");
const updated = original.replace(target, () => section.replaceAll("\n", original.includes("\r\n") ? "\r\n" : "\n"));
const spritePath = path.join(path.dirname(page), "tecnologias/conceptos.svg");
const symbols = Object.entries(catalog.conceptIcons).map(([id, drawing]) =>
  `  <symbol id="${escape(id)}" viewBox="0 0 24 24"><path d="${escape(drawing)}"/></symbol>`
);
const sprite = ['<svg xmlns="http://www.w3.org/2000/svg">', ...symbols, '</svg>', ''].join("\n");

for (const [file, expected] of [[page, updated], [spritePath, sprite]]) {
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n") === expected.replaceAll("\r\n", "\n")) continue;
  if (process.argv.includes("--check")) throw new Error("Regenerá " + path.basename(file) + " con node tools/tecnologias.cjs");
  fs.writeFileSync(file, expected);
}
