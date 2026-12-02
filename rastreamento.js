{
 // ================== CONFIGURAÇÃO ==================
 const CONFIG = {
  LINK_GRUPO: "https://chat.whatsapp.com/IS3vFTZbqHI1zIb9rdMoLU",
  // URL do App da Web do Google Apps Script (termina em /exec). Vazio = não envia para a planilha.
  PLANILHA_URL: "https://script.google.com/macros/s/AKfycbyfhqsTQJ3FwN3Qx10kSTM-qkG7215eBNaC9ABo83ZokTmqjBUEe8rQns19-Ixg1OI/exec",
  // ID do Pixel da Meta (só números). Vazio = pixel desligado.
  PIXEL_ID: "1447869743518830",
  // Início do bazar (horário de Brasília) para a contagem regressiva.
  INICIO: "2026-12-05T09:00:00-03:00",
  FIM: "2026-12-05T16:00:00-03:00"
 };
 // ==================================================

 const CAMPOS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id", "placement", "fbclid"];
 const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
 };

 // 1) Captura os parâmetros do anúncio. A última visita com UTM vence.
 const qs = new URLSearchParams(location.search);
 let utm = {};
 try { utm = JSON.parse(store.get("lr_utm") || "{}"); } catch (e) { utm = {}; }
 if (CAMPOS.some(k => qs.get(k))) {
  utm = {};
  for (const k of CAMPOS) utm[k] = qs.get(k) || "";
  store.set("lr_utm", JSON.stringify(utm));
 }
 let visitante = store.get("lr_vid");
 if (!visitante) { visitante = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); store.set("lr_vid", visitante); }

 const dados = (evento, extra = {}) => ({
  evento,
  nome: extra.nome || "",
  telefone: extra.telefone || "",
  origem: utm.utm_source || (document.referrer ? "referencia" : "direto"),
  midia: utm.utm_medium || "",
  campanha: utm.utm_campaign || "",
  conjunto: utm.utm_term || "",
  anuncio: utm.utm_content || "",
  posicionamento: utm.placement || "",
  campanha_id: utm.utm_id || "",
  fbclid: utm.fbclid || "",
  visitante,
  dispositivo: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "celular" : "computador",
  pagina: location.origin + location.pathname,
  referencia: document.referrer || ""
 });

 // 2) Envia para a planilha (Google Apps Script)
 const enviar = (evento, extra) => {
  if (!CONFIG.PLANILHA_URL) return;
  const corpo = JSON.stringify(dados(evento, extra));
  try {
   if (navigator.sendBeacon && navigator.sendBeacon(CONFIG.PLANILHA_URL, new Blob([corpo], { type: "text/plain" }))) return;
  } catch (e) {}
  try { fetch(CONFIG.PLANILHA_URL, { method: "POST", mode: "no-cors", keepalive: true, headers: { "Content-Type": "text/plain" }, body: corpo }); } catch (e) {}
 };

 // 3) Pixel da Meta (opcional)
 if (CONFIG.PIXEL_ID) {
  !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
  fbq("init", CONFIG.PIXEL_ID);
  fbq("track", "PageView");
 }

 // 4) Botões do Grupo VIP → abrem o formulário
 const modal = document.getElementById("modal"), caixa = document.getElementById("box"), form = document.getElementById("form");
 const nome = document.getElementById("nome"), tel = document.getElementById("tel"), btn = document.getElementById("enviar");
 const irGrupo = document.getElementById("irgrupo");
 irGrupo.href = CONFIG.LINK_GRUPO; irGrupo.rel = "noopener";
 let ultimoFoco = null;
 const abrir = () => {
  ultimoFoco = document.activeElement;
  modal.classList.add("open"); document.body.style.overflow = "hidden";
  setTimeout(() => nome.focus(), 50);
  enviar("abriu_formulario");
 };
 const fechar = () => {
  modal.classList.remove("open"); document.body.style.overflow = "";
  if (ultimoFoco) ultimoFoco.focus();
 };
 for (const a of document.querySelectorAll(".js-vip")) {
  a.href = "#grupo-vip";
  a.addEventListener("click", e => { e.preventDefault(); abrir(); });
 }
 document.getElementById("fechar").addEventListener("click", fechar);
 modal.addEventListener("click", e => { if (e.target === modal) fechar(); });
 addEventListener("keydown", e => { if (e.key === "Escape" && modal.classList.contains("open")) fechar(); });

 // máscara do telefone: (00) 00000-0000
 tel.addEventListener("input", () => {
  const d = tel.value.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "").slice(0, 11);
  let v = d;
  if (d.length > 2) v = "(" + d.slice(0, 2) + ") " + d.slice(2);
  if (d.length > 7) v = "(" + d.slice(0, 2) + ") " + d.slice(2, d.length - 4) + "-" + d.slice(-4);
  tel.value = v;
 });
 const erro = (campo, msg) => {
  campo.setAttribute("aria-invalid", msg ? "true" : "false");
  document.getElementById("e-" + campo.id).textContent = msg;
 };
 form.addEventListener("submit", e => {
  e.preventDefault();
  const n = nome.value.trim().replace(/\s+/g, " ");
  const d = tel.value.replace(/\D/g, "");
  let ok = true;
  if (n.length < 2) { erro(nome, "Digite seu nome."); ok = false; } else erro(nome, "");
  if (!/^[1-9]{2}9?\d{8}$/.test(d)) { erro(tel, "Digite um WhatsApp válido com DDD."); ok = false; } else erro(tel, "");
  if (!ok) { (n.length < 2 ? nome : tel).focus(); return; }
  btn.disabled = true;
  // Lead: planilha + Pixel da Meta
  enviar("lead", { nome: n, telefone: "55" + d });
  if (window.fbq) fbq("track", "Lead", { content_name: "Grupo VIP Bazar" }, { eventID: "lead_" + visitante + "_" + Date.now() });
  store.set("lr_lead", "1");
  caixa.classList.add("ok");
  // Vai para o grupo (no próprio site). Dentro de um quadro (prévia do Claude) fica o botão "Abrir o grupo agora".
  setTimeout(() => { try { if (window.top === window.self) location.href = CONFIG.LINK_GRUPO; } catch (er) {} }, 700);
 });

 enviar("visita");

 // 5) Contagem regressiva
 const box = document.getElementById("count");
 const ini = new Date(CONFIG.INICIO).getTime(), fim = new Date(CONFIG.FIM).getTime();
 const cel = (n, l) => `<div><b>${String(n).padStart(2, "0")}</b><small>${l}</small></div>`;
 const tick = () => {
  if (!box) return;
  const agora = Date.now();
  if (agora >= fim) { box.innerHTML = '<div style="padding:10px 16px"><b style="font-size:16px">Esta edição já aconteceu. Entre no grupo para saber da próxima.</b></div>'; return; }
  if (agora >= ini) { box.innerHTML = '<div style="padding:10px 16px;background:#e5106a"><b style="font-size:18px">O bazar está acontecendo agora!</b></div>'; return; }
  let t = Math.floor((ini - agora) / 1000);
  const d = Math.floor(t / 86400); t %= 86400;
  const h = Math.floor(t / 3600); t %= 3600;
  const m = Math.floor(t / 60), s = t % 60;
  box.innerHTML = cel(d, "dias") + cel(h, "horas") + cel(m, "min") + cel(s, "seg");
 };
 tick(); setInterval(tick, 1000);
 // 6) Botão fixo do celular só aparece depois que o botão principal sai da tela
 const sticky = document.querySelector(".sticky"), heroCta = document.querySelector(".hero .cta");
 if (sticky && heroCta) {
  const upd = () => sticky.classList.toggle("on", (r => r.bottom < 0 || r.top > innerHeight)(heroCta.getBoundingClientRect()));
  addEventListener("scroll", upd, { passive: true }); addEventListener("resize", upd); upd();
 }
}
