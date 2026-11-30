/* Los enlaces base funcionan sin JavaScript. Cada tarjeta edita su propio borrador. */
for (const card of document.querySelectorAll(".service")) {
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
