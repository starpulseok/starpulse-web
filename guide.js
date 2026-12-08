/* Los enlaces base funcionan sin JavaScript. Cada tarjeta edita su propio borrador. */
const services = document.querySelectorAll('#servicios details[name="servicios-kolossus"]');
const nativeGrouping = "name" in HTMLDetailsElement.prototype;
for (const card of services) {
  if (!nativeGrouping) {
    card.addEventListener("toggle", () => {
      if (card.open) {
        for (const other of services) {
          if (other !== card && other.open) other.open = false;
        }
      }
    });
  }
  const summary = card.querySelector("summary");
  summary.addEventListener("click", () => {
    if (card.open || !Array.from(services).some(other => other.open)) return;
    const top = summary.getBoundingClientRect().top;
    // Compensar el espacio liberado arriba antes de pintar la nueva tarjeta.
    if (!nativeGrouping) {
      for (const other of services) if (other.open) other.open = false;
    }
    requestAnimationFrame(() => {
      if (!card.open) return;
      const delta = summary.getBoundingClientRect().top - top;
      if (Math.abs(delta) > 1) window.scrollBy({ top:delta, behavior:"instant" });
    });
  });

  const label = card.querySelector(".draft-label");
  const draft = label.querySelector("textarea");
  const chat = card.querySelector(".chat");
  const mail = card.querySelector(".mail");
  const meeting = card.querySelector(".meet-link");
  const subject = new URL(mail.href).searchParams.get("subject");
  label.hidden = false;
  draft.addEventListener("input", () => {
    const text = draft.value.trim();
    if (!text) {
      for (const link of [chat,mail,meeting]) link.removeAttribute("href");
      return;
    }
    const { phone, email } = document.querySelector("[data-recipient]").selectedOptions[0].dataset;
    const emailBase = "mailto:" + email + "?subject=" + encodeURIComponent(subject) + "&body=";
    chat.href = "https://wa.me/" + phone + "?text=" + encodeURIComponent(text.toWellFormed());
    mail.href = emailBase + encodeURIComponent(text.toWellFormed());
    meeting.href = emailBase + encodeURIComponent(text.toWellFormed() + " Me gustaría coordinar una reunión.");
  });
}
