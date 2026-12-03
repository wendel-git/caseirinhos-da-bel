// Cabeçalho do cardápio com a logo e os contatos da Caseirinhos da Bel
(function () {
  const conteudo = document.getElementById("conteudo");
  const zap = CFG.whatsapp
    ? `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent("Olá! Vi o cardápio da Caseirinhos da Bel e quero fazer um pedido.")}`
    : "";
  const topo = `
    <div class="vitrine-topo"><img src="https://kamxbuvbwcmmaextkjbb.supabase.co/storage/v1/object/public/fotos/marca/logo.jpg" alt="Caseirinhos da Bel — bolos e doces">
      <div class="acoes">
        ${zap ? `<a class="btn zap" href="${zap}" target="_blank" rel="noopener">Pedir pelo WhatsApp</a>` : ""}
        ${CFG.instagram ? `<a class="btn insta" href="https://instagram.com/${encodeURIComponent(CFG.instagram)}" target="_blank" rel="noopener">@${esc(CFG.instagram)}</a>` : ""}
      </div></div>`;

  function colocarTopo() {
    const titulo = conteudo.querySelector(".cabeca h2");
    if (titulo && titulo.textContent === "Cardápio" && !conteudo.querySelector(".vitrine-topo")) {
      conteudo.insertAdjacentHTML("afterbegin", topo);
    }
  }
  new MutationObserver(colocarTopo).observe(conteudo, { childList: true });
  colocarTopo();
})();
