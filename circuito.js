/*
 * GALERÍA FOTOGRÁFICA Y VISOR AMPLIABLE
 * Gestiona el carrusel de fotografías, los controles anterior/siguiente,
 * los indicadores, el gesto táctil y la ventana de imagen ampliada.
 */
(() => {
  const track = document.getElementById("photoTrack");
  const slides = [...track.querySelectorAll(".photo-slide")];
  const dots = [...document.querySelectorAll("#photoDots .photo-dot")];
  const count = slides.length;
  let current = 0;
  const lightbox = document.getElementById("galleryLightbox");
  const lightboxImage = document.getElementById("lightboxImage");
  const lightboxCaption = document.getElementById("lightboxCaption");

  function showPhoto(index) {
    current = (index + count) % count;
    track.style.transform = `translateX(-${current * 100}%)`;
    dots.forEach((dot, i) => dot.setAttribute("aria-current", String(i === current)));
  }
  document.getElementById("photoPrev").addEventListener("click", () => showPhoto(current - 1));
  document.getElementById("photoNext").addEventListener("click", () => showPhoto(current + 1));
  dots.forEach(dot => dot.addEventListener("click", () => showPhoto(Number(dot.dataset.slide))));

  function openLightbox(slide) {
    const img = slide.querySelector("img");
    // No abre el visor si la foto no existe o no cargó (evita una pantalla negra con imagen rota).
    if (!img || !img.getAttribute("src") || !img.complete || img.naturalWidth === 0) return;
    lightboxImage.src = img.src;
    lightboxImage.alt = img.alt || "Fotografía del circuito";
    lightboxCaption.textContent = slide.querySelector("figcaption")?.textContent || "";
    lightbox.classList.add("is-open");
    document.body.style.overflow = "hidden";
    document.getElementById("lightboxClose").focus();
  }
  function closeLightbox() {
    lightbox.classList.remove("is-open");
    lightboxImage.removeAttribute("src");
    document.body.style.overflow = "";
  }
  slides.forEach(slide => {
    slide.addEventListener("click", () => openLightbox(slide));
    slide.setAttribute("tabindex", "0");
    slide.setAttribute("role", "button");
    slide.setAttribute("aria-label", "Ampliar fotografía");
    slide.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLightbox(slide); }
    });
  });
  document.getElementById("lightboxClose").addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", e => { if (e.target === lightbox) closeLightbox(); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && lightbox.classList.contains("is-open")) closeLightbox();
  });

  let startX = 0;
  track.addEventListener("touchstart", e => { startX = e.touches[0].clientX; }, {passive:true});
  track.addEventListener("touchend", e => {
    const delta = e.changedTouches[0].clientX - startX;
    if (Math.abs(delta) > 35) showPhoto(current + (delta < 0 ? 1 : -1));
  }, {passive:true});
})();


/*
 * CARRUSEL DE PATROCINADORES
 * Escritorio: avanza un logotipo hacia arriba cada 2.6 s.
 * Móvil: el mismo carrusel avanza hacia la izquierda en la franja inferior.
 * Se clona la lista completa al final para que nunca quede espacio vacío:
 * al terminar la primera vuelta regresa al inicio sin animación (el salto no se nota).
 * Al pasar el cursor (o el foco) por la barra, se detiene.
 */
(() => {
  const rail = document.querySelector(".sponsor-rail");
  const track = document.querySelector(".sponsor-track");
  if (!rail || !track) return;

  const originalLogos = [...track.querySelectorAll(".sponsor-logo")];
  const logoCount = originalLogos.length;
  const pauseTime = 2600;      // ms que se queda quieto cada logotipo
  const transitionTime = 550;  // ms que dura el desplazamiento
  const mobileQuery = window.matchMedia("(max-width:760px)");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let activeIndex = 0;
  let timerId = null;
  let isPaused = false;
  let lastWidth = window.innerWidth;

  if (logoCount < 2) return;

  // Copia de todos los logos (ocultos para lectores de pantalla) para el bucle continuo.
  originalLogos.forEach(logo => {
    const clone = logo.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    track.appendChild(clone);
  });
  const allLogos = [...track.querySelectorAll(".sponsor-logo")];

  // Distancia real hasta el logo "index", medida en el DOM.
  // Así funciona aunque los logos tengan alturas distintas (p. ej. nombres en 2 renglones).
  function offsetOf(index) {
    const el = allLogos[index];
    return mobileQuery.matches ? el.offsetLeft : el.offsetTop;
  }

  function moveTrack(index, animate = true) {
    const d = offsetOf(index);
    track.style.transition = animate && !reduceMotion ? `transform ${transitionTime}ms ease` : "none";
    track.style.transform = mobileQuery.matches ? `translateX(-${d}px)` : `translateY(-${d}px)`;
  }

  function nextLogo() {
    if (isPaused) return;
    activeIndex += 1;
    moveTrack(activeIndex, true);
    if (activeIndex === logoCount) {
      // Llegamos a la copia del primer logo: volvemos al original sin que se vea el salto.
      window.setTimeout(() => {
        if (activeIndex === logoCount) { activeIndex = 0; moveTrack(0, false); }
      }, transitionTime + 20);
    }
  }

  function stop() { window.clearInterval(timerId); timerId = null; }
  function start() { stop(); if (!isPaused && !document.hidden) timerId = window.setInterval(nextLogo, pauseTime); }
  function pause() { isPaused = true; stop(); }
  function resume() { isPaused = false; start(); }

  rail.addEventListener("mouseenter", pause);
  rail.addEventListener("mouseleave", resume);
  rail.addEventListener("focusin", pause);
  rail.addEventListener("focusout", resume);

  // Al cambiar entre escritorio y móvil se reinicia desde el primer logo.
  const onModeChange = () => { activeIndex = 0; moveTrack(0, false); start(); };
  if (mobileQuery.addEventListener) mobileQuery.addEventListener("change", onModeChange);
  else mobileQuery.addListener(onModeChange);

  // En celular la barra del navegador dispara "resize" al hacer scroll;
  // solo se recalcula si de verdad cambió el ancho.
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    moveTrack(activeIndex, false);
  });

  // No avanza mientras la pestaña está en segundo plano.
  document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());

  moveTrack(0, false);
  start();
})();


/*
 * CLASIFICACIÓN DEL CIRCUITO
 * Contiene los datos de torneos y jugadores, y construye dinámicamente:
 * categorías, estadísticas, podio, tabla, búsqueda y vistas compacta/completa.
 */
const DATA = {"torneos":["Steinitz","Lasker","Capablanca","Alekhine","Euwe","Botvinnik","Smislov","Tal","Petrosian","Spassky","Bobby Fischer"],"categorias":[{"id":"abierta","nombre":"Abierta","jugadores":[{"pos":1,"name":"Onofre Morales Mario Alberto","elo":1473,"prev":1,"total":530,"pts":[60,null,null,100,80,60,50,50,80,50,null]},{"pos":2,"name":"Lara Mondragon Sebastian","elo":1750,"prev":2,"total":500,"pts":[null,null,null,null,100,100,100,60,100,40,null]},{"pos":3,"name":"Medina Velasco Jose Angel","elo":1752,"prev":7,"total":270,"pts":[50,null,null,null,null,null,70,null,null,80,70]},{"pos":4,"name":"Gonzalez Gonzalez Luis Fernando","elo":1620,"prev":8,"total":260,"pts":[null,null,null,70,70,40,null,null,null,null,80]},{"pos":5,"name":"Hernandez Zetina Angel de Jesus","elo":1415,"prev":3,"total":255,"pts":[null,null,null,null,40,5,30,70,50,60,null]},{"pos":6,"name":"Luna Vera Oswaldo","elo":null,"prev":9,"total":250,"pts":[null,null,60,15,25,null,60,10,null,null,80]},{"pos":7,"name":"Perez Estrella Francisco Javier","elo":null,"prev":4,"total":245,"pts":[null,null,null,80,60,5,null,40,60,null,null]},{"pos":8,"name":"Colunga Ochoa Pablo","elo":1766,"prev":5,"total":230,"pts":[null,null,100,60,null,70,null,null,null,null,null]},{"pos":9,"name":"Moreno Olvera Zidanne","elo":1674,"prev":6,"total":230,"pts":[null,null,null,null,null,80,80,null,null,70,null]},{"pos":10,"name":"Reyes Ayala Salvador","elo":1685,"prev":11,"total":185,"pts":[null,null,null,null,null,null,40,15,40,30,60]},{"pos":11,"name":"Moreno Chavez Misael Jeshua","elo":1510,"prev":10,"total":160,"pts":[null,80,80,null,null,null,null,null,null,null,null]},{"pos":12,"name":"Villalpando Rodriguez Alberto","elo":1500,"prev":12,"total":110,"pts":[30,null,null,null,10,null,null,30,25,15,null]},{"pos":13,"name":"Flores Alvarez Juan Enrique","elo":1865,"prev":13,"total":100,"pts":[100,null,null,null,null,null,null,null,null,null,null]},{"pos":14,"name":"MN Resindez Hernandez Gerardo","elo":1967,"prev":14,"total":100,"pts":[null,100,null,null,null,null,null,null,null,null,null]},{"pos":15,"name":"Pérez Miguel José Gustavo","elo":null,"prev":null,"total":100,"pts":[null,null,null,null,null,null,null,null,null,null,100]},{"pos":16,"name":"CM Fortanelli Rios Juan Manuel","elo":2021,"prev":15,"total":80,"pts":[null,null,null,null,null,null,null,80,null,null,null]},{"pos":17,"name":"Osornio Gonzalez Emmanuel Alexander","elo":1650,"prev":16,"total":80,"pts":[80,null,null,null,null,null,null,null,null,null,null]},{"pos":18,"name":"Mondragon Herrera Itzkautli","elo":1602,"prev":17,"total":70,"pts":[70,null,null,null,null,null,null,null,null,null,null]},{"pos":19,"name":"Pacheco Basaldua Carlos Joan","elo":null,"prev":18,"total":70,"pts":[null,null,70,null,null,null,null,null,null,null,null]},{"pos":20,"name":"Rocha Barriento Josue Alejandro","elo":null,"prev":19,"total":70,"pts":[null,70,null,null,null,null,null,null,null,null,null]},{"pos":21,"name":"León Resendiz Benjamin","elo":1775,"prev":20,"total":60,"pts":[null,40,null,null,5,15,null,null,null,null,null]},{"pos":22,"name":"Carrillo Basaldua Alberto","elo":null,"prev":null,"total":50,"pts":[null,null,null,null,null,null,null,null,null,null,50]},{"pos":23,"name":"Dorantes Carmona Adrian","elo":1546,"prev":21,"total":50,"pts":[null,null,null,null,null,50,null,null,null,null,null]},{"pos":24,"name":"Jaime Vega Simon","elo":null,"prev":22,"total":50,"pts":[null,50,null,null,null,null,null,null,null,null,null]},{"pos":25,"name":"Alvarez Nieto Julio Cesar","elo":null,"prev":null,"total":40,"pts":[null,null,null,null,null,null,null,null,null,null,40]},{"pos":26,"name":"Martinez Osornio Francisco Javie","elo":null,"prev":23,"total":30,"pts":[null,null,null,null,30,null,null,null,null,null,null]},{"pos":27,"name":"Bonilla Estevez Guillermo","elo":null,"prev":24,"total":25,"pts":[25,null,null,null,null,null,null,null,null,null,null]},{"pos":28,"name":"Estrada Gonzalez Jorge","elo":1833,"prev":25,"total":25,"pts":[null,null,null,null,null,null,null,null,null,25,null]},{"pos":29,"name":"Gonzalez Cervantes Victor Giovani","elo":1635,"prev":26,"total":25,"pts":[null,null,null,null,null,null,25,null,null,null,null]},{"pos":30,"name":"Loyola Romero Fernando","elo":null,"prev":27,"total":25,"pts":[null,null,null,null,null,null,null,25,null,null,null]},{"pos":31,"name":"Vazquez Rodriguez Ricardo Israel","elo":null,"prev":null,"total":25,"pts":[null,null,null,null,null,null,null,null,null,null,25]},{"pos":32,"name":"Cabrera Valeriano Salvador","elo":null,"prev":28,"total":20,"pts":[null,null,null,null,null,null,15,5,null,null,null]},{"pos":33,"name":"Leon Martinez Andres Rodolfo","elo":null,"prev":29,"total":10,"pts":[null,null,null,null,null,null,null,null,null,10,null]},{"pos":34,"name":"Mier y concha Huerta Daniel Ales","elo":null,"prev":30,"total":10,"pts":[null,null,null,null,null,10,null,null,null,null,null]},{"pos":35,"name":"Herrera García Armando","elo":null,"prev":31,"total":5,"pts":[null,null,null,5,null,null,null,null,null,null,null]},{"pos":36,"name":"Leon Cortes Saulo Andres","elo":null,"prev":32,"total":5,"pts":[null,null,null,null,null,null,null,null,null,5,null]},{"pos":37,"name":"Martinez Lopez Alberto","elo":null,"prev":33,"total":5,"pts":[null,null,null,5,null,null,null,null,null,null,null]},{"pos":38,"name":"Mendoza Romero Francisco","elo":null,"prev":34,"total":5,"pts":[null,null,null,null,5,null,null,null,null,null,null]}]},{"id":"femenil","nombre":"Femenil","jugadores":[{"pos":1,"name":"García Zepeda Elizabeth","elo":null,"prev":1,"total":790,"pts":[100,80,80,100,null,80,70,100,100,80,null]},{"pos":2,"name":"WCM García Ortega Natalia Belén","elo":1830,"prev":2,"total":670,"pts":[100,null,null,null,null,100,100,100,70,100,100]},{"pos":3,"name":"Acosta Perez Jade Fernanda","elo":null,"prev":3,"total":460,"pts":[null,80,null,100,80,null,100,null,100,null,null]},{"pos":4,"name":"Mendez Garduzo Paulina Mayte","elo":null,"prev":4,"total":300,"pts":[null,100,null,100,100,null,null,null,null,null,null]},{"pos":5,"name":"Galvan Anguiano Victoria","elo":null,"prev":5,"total":200,"pts":[null,100,null,null,null,null,null,null,null,100,null]},{"pos":6,"name":"Ortiz Macías Sarai","elo":null,"prev":6,"total":200,"pts":[null,null,null,null,null,null,null,100,null,100,null]},{"pos":7,"name":"Bonfil Ortiz Shaolin","elo":null,"prev":7,"total":180,"pts":[null,null,null,80,100,null,null,null,null,null,null]},{"pos":8,"name":"Gaona Garrido Estefania","elo":1535,"prev":8,"total":170,"pts":[70,null,null,null,null,null,null,null,null,100,null]},{"pos":9,"name":"Barron Rodriguez Camila","elo":null,"prev":9,"total":100,"pts":[null,100,null,null,null,null,null,null,null,null,null]},{"pos":10,"name":"Gonzalez Calva Sophia","elo":null,"prev":10,"total":100,"pts":[null,100,null,null,null,null,null,null,null,null,null]},{"pos":11,"name":"Guerrero Lavastida Rebeca","elo":null,"prev":11,"total":100,"pts":[100,null,null,null,null,null,null,null,null,null,null]},{"pos":12,"name":"Resendiz Turbi Miley Jireh","elo":1700,"prev":12,"total":100,"pts":[null,null,100,null,null,null,null,null,null,null,null]},{"pos":13,"name":"Álvarez Rodríguez Melba Adali","elo":null,"prev":null,"total":100,"pts":[null,null,null,null,null,null,null,null,null,null,100]},{"pos":14,"name":"Gonzales Resendiz Jessica","elo":1690,"prev":13,"total":80,"pts":[80,null,null,null,null,null,null,null,null,null,null]},{"pos":15,"name":"Leon Silva Melanie Ailen","elo":null,"prev":14,"total":70,"pts":[null,70,null,null,null,null,null,null,null,null,null]},{"pos":16,"name":"Zepeda Narvaez Mariana","elo":null,"prev":15,"total":70,"pts":[null,null,null,70,null,null,null,null,null,null,null]}]},{"id":"juvenil","nombre":"Juvenil","jugadores":[{"pos":1,"name":"Collin Soto Victor Manuel","elo":1545,"prev":2,"total":430,"pts":[70,30,null,null,null,80,70,null,null,100,80]},{"pos":2,"name":"Aguilar Estrada Gustavo Daniel","elo":1748,"prev":1,"total":415,"pts":[25,60,50,10,null,100,40,100,30,null,null]},{"pos":3,"name":"Teodoro Alejo Angel","elo":1503,"prev":4,"total":340,"pts":[15,null,null,5,50,70,100,null,null,null,100]},{"pos":4,"name":"Pintor Gonzalez Osmar Gadiel","elo":1600,"prev":3,"total":270,"pts":[100,null,null,null,100,70,null,null,null,null,null]},{"pos":5,"name":"Fajardo Samperio Gerardo Emanuel","elo":null,"prev":12,"total":180,"pts":[null,null,null,50,null,null,60,null,null,null,70]},{"pos":6,"name":"Aguilar Estrada Adrian","elo":1800,"prev":11,"total":145,"pts":[40,null,30,40,null,5,null,null,null,null,30]},{"pos":7,"name":"Marañon Hernandez Jesus Alberto","elo":null,"prev":5,"total":140,"pts":[null,null,null,null,null,null,null,null,60,80,null]},{"pos":8,"name":"Ortiz Hernandez René","elo":null,"prev":6,"total":130,"pts":[60,null,null,null,null,null,null,70,null,null,null]},{"pos":9,"name":"Ortiz Macías Saul","elo":null,"prev":7,"total":130,"pts":[null,null,null,null,null,null,null,60,null,70,null]},{"pos":10,"name":"Acosta Perez Edwin Jhon","elo":1626,"prev":8,"total":120,"pts":[null,null,null,25,15,null,80,null,null,null,null]},{"pos":11,"name":"Arteaga García Mateo","elo":null,"prev":9,"total":120,"pts":[null,null,null,null,null,null,null,50,70,null,null]},{"pos":12,"name":"Esquivel Ruiz David","elo":null,"prev":10,"total":120,"pts":[null,null,null,null,null,40,null,80,null,null,null]},{"pos":13,"name":"Barron Rodriguez Diego Anonio","elo":null,"prev":13,"total":100,"pts":[null,100,null,null,null,null,null,null,null,null,null]},{"pos":14,"name":"Flores Tello Juan Pablo","elo":null,"prev":14,"total":100,"pts":[null,null,null,null,null,null,null,null,100,null,null]},{"pos":15,"name":"Juarez Sanchez Tadeo","elo":null,"prev":15,"total":80,"pts":[null,80,null,null,null,null,null,null,null,null,null]},{"pos":16,"name":"Reyes Pedrizco Marcel Isaac","elo":null,"prev":16,"total":80,"pts":[null,null,null,null,80,null,null,null,null,null,null]},{"pos":17,"name":"Romero García Eduardo","elo":null,"prev":17,"total":80,"pts":[80,null,null,null,null,null,null,null,null,null,null]},{"pos":18,"name":"Ugalde Miranda Alexis","elo":null,"prev":18,"total":80,"pts":[null,null,null,null,null,null,null,null,80,null,null]},{"pos":19,"name":"Barron Rodriguez Eduardo","elo":null,"prev":19,"total":70,"pts":[null,70,null,null,null,null,null,null,null,null,null]},{"pos":20,"name":"Manjarrez Otero Isaac","elo":null,"prev":20,"total":60,"pts":[null,null,null,null,null,null,null,null,null,60,null]},{"pos":21,"name":"Rodriguez Bruno","elo":null,"prev":21,"total":50,"pts":[50,null,null,null,null,null,null,null,null,null,null]},{"pos":22,"name":"Uribe Nuñez Yerik Antonio","elo":null,"prev":22,"total":50,"pts":[null,null,null,null,null,null,50,null,null,null,null]},{"pos":23,"name":"Vaca Aguilera Angel Alexis","elo":null,"prev":23,"total":50,"pts":[null,null,null,null,null,null,null,null,50,null,null]},{"pos":24,"name":"Martinez Perez Alejandro","elo":null,"prev":24,"total":40,"pts":[null,null,null,null,null,null,null,40,null,null,null]},{"pos":25,"name":"Perez Olguin Gael Alfredo","elo":null,"prev":25,"total":40,"pts":[null,null,40,null,null,null,null,null,null,null,null]},{"pos":26,"name":"Moreno Camarena Juan Luciano","elo":null,"prev":26,"total":30,"pts":[null,null,null,null,null,null,null,30,null,null,null]}]},{"id":"infantil","nombre":"Infantil","jugadores":[{"pos":1,"name":"Recoder Medellin Marcelo Santiag","elo":null,"prev":1,"total":380,"pts":[100,null,80,100,null,100,null,null,null,null,null]},{"pos":2,"name":"Rodriguez Valle Leonardo","elo":null,"prev":2,"total":320,"pts":[null,70,null,100,null,80,null,null,70,null,null]},{"pos":3,"name":"Aguilar Estrada Eduardo","elo":null,"prev":3,"total":270,"pts":[100,70,null,30,null,70,null,null,null,null,null]},{"pos":4,"name":"LLop Alegría Bernando Eliseo","elo":null,"prev":4,"total":215,"pts":[80,50,null,60,null,25,null,null,null,null,null]},{"pos":5,"name":"Recoder Medellin Luis Felipe","elo":null,"prev":5,"total":210,"pts":[70,60,null,null,50,30,null,null,null,null,null]},{"pos":6,"name":"De Santiago Cabrera Diego Nicolas","elo":null,"prev":6,"total":160,"pts":[60,null,100,null,null,null,null,null,null,null,null]},{"pos":7,"name":"Camacho Martinez Jose Mateo","elo":null,"prev":7,"total":100,"pts":[null,null,null,null,100,null,null,null,null,null,null]},{"pos":8,"name":"Gonzalez Chan Ivan Josue","elo":null,"prev":8,"total":100,"pts":[null,null,null,null,null,null,null,null,100,null,null]},{"pos":9,"name":"Martinez Leon Marcos","elo":null,"prev":9,"total":100,"pts":[null,null,null,null,null,100,null,null,null,null,null]},{"pos":10,"name":"Martinez Nestor Ian Marco","elo":null,"prev":10,"total":100,"pts":[null,100,null,null,null,null,null,null,null,null,null]},{"pos":11,"name":"Resendiz Rodruiguez Santiago","elo":null,"prev":11,"total":100,"pts":[null,null,null,null,null,null,null,null,100,null,null]},{"pos":12,"name":"Rojas Alselmo Victor","elo":null,"prev":12,"total":100,"pts":[null,null,null,null,null,null,null,null,null,100,null]},{"pos":13,"name":"Camacho Martinez Marian Eliente","elo":null,"prev":13,"total":80,"pts":[null,null,null,null,80,null,null,null,null,null,null]},{"pos":14,"name":"Resendiz Rodriguez Santiago","elo":null,"prev":14,"total":80,"pts":[null,null,null,80,null,null,null,null,null,null,null]},{"pos":15,"name":"Cabello Layseca Manuel Alonso","elo":null,"prev":15,"total":70,"pts":[null,null,null,70,null,null,null,null,null,null,null]},{"pos":16,"name":"Martinez Herrera Francisco Javie","elo":null,"prev":16,"total":70,"pts":[null,null,null,null,70,null,null,null,null,null,null]},{"pos":17,"name":"Arriaga Jimenez Kaleb","elo":null,"prev":17,"total":60,"pts":[null,null,null,null,null,null,null,null,60,null,null]},{"pos":18,"name":"Martinez Herrera Abraham","elo":null,"prev":18,"total":60,"pts":[null,null,null,null,60,null,null,null,null,null,null]},{"pos":19,"name":"Ruiz Lopez Amalli Esequiel","elo":null,"prev":19,"total":60,"pts":[null,null,null,null,null,60,null,null,null,null,null]},{"pos":20,"name":"Mancilla Martinez Leonel","elo":1530,"prev":20,"total":50,"pts":[null,null,null,null,null,50,null,null,null,null,null]},{"pos":21,"name":"Nieto Camacho Alexis Emiliano","elo":null,"prev":21,"total":50,"pts":[null,null,null,null,50,null,null,null,null,null,null]},{"pos":22,"name":"Martinez Leon Elayas","elo":null,"prev":22,"total":40,"pts":[null,null,null,null,null,40,null,null,null,null,null]}]}]};
// T: nombres de las jornadas en el mismo orden que los puntos de cada jugador.
const T = DATA.torneos;            // 11 torneos, el último es Bobby Fischer
// BF: índice de la jornada actual (Bobby Fischer), la última del arreglo.
const BF = T.length - 1;
// TITLES: abreviaturas de títulos ajedrecísticos que se muestran antes del nombre.
const TITLES = ["WCM","CM","MN"];
// $: atajo para localizar un elemento mediante un selector CSS.
const $ = s => document.querySelector(s);
// esc: convierte caracteres especiales en entidades HTML para evitar insertar marcado no deseado.
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
// norm: normaliza acentos y mayúsculas para que la búsqueda sea tolerante.
// Quita todos los acentos (rango Unicode de diacríticos), así "garcia" encuentra "García".
// Ojo: se aplica igual al nombre y a la búsqueda, por lo que la posición del resaltado coincide.
const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();

// cur: categoría actualmente seleccionada. // view: modo de tabla. // query: texto de búsqueda.
let cur = DATA.categorias[0], view = window.innerWidth < 900 ? "compact" : "full", query = "";

function splitTitle(n){
  const p = n.split(" ");
  return TITLES.includes(p[0]) ? [p[0], p.slice(1).join(" ")] : ["", n];
}
function nameHTML(r, hl){
  const [t, n] = splitTitle(r.name);
  let shown = esc(n);
  if (hl){
    const i = norm(n).indexOf(norm(hl));
    if (i >= 0) shown = esc(n.slice(0,i)) + "<mark>" + esc(n.slice(i, i+hl.length)) + "</mark>" + esc(n.slice(i+hl.length));
  }
  return (t ? `<span class="ttl">${t}</span>` : "") + `<span class="nm">${shown}</span>` + (r.prev == null ? `<span class="new">NUEVO</span>` : "");
}
const arrow = d => `<svg viewBox="0 0 10 10"><path d="${d>0?"M5 1 9.5 9h-9z":"M5 9 .5 1h9z"}"/></svg>`;
function moveHTML(r){
  if (r.prev == null) return `<span class="new" style="margin:0">NUEVO</span>`;
  const d = r.prev - r.pos;
  if (d > 0) return `<span class="mv up">${arrow(1)}${d}</span>`;
  if (d < 0) return `<span class="mv down">${arrow(-1)}${-d}</span>`;
  return `<span class="mv eq">—</span>`;
}
function moveTag(r){
  if (r.prev == null) return `<span class="tag bf">Nuevo</span>`;
  const d = r.prev - r.pos;
  if (d > 0) return `<span class="tag up">▲ ${d} lugar${d>1?"es":""}</span>`;
  if (d < 0) return `<span class="tag down">▼ ${-d} lugar${d<-1?"es":""}</span>`;
  return `<span class="tag">Se mantiene</span>`;
}
function short(n){ const p = splitTitle(n)[1].split(" "); return p.length > 2 ? p.slice(2).join(" ").split(" ")[0] + " " + p[0] : p.join(" "); }

function renderTabs(){
  $("#tabs").innerHTML = DATA.categorias.map(c =>
    `<button class="tab" role="tab" data-id="${c.id}" aria-selected="${c===cur}">${c.nombre}<span class="n">${c.jugadores.length}</span></button>`).join("");
  $("#tabs").querySelectorAll(".tab").forEach(b => b.onclick = () => select(b.dataset.id, true));
}

function renderHead(){
  const J = cur.jugadores, lead = J[0];
  $("#catName").textContent = "Categoría " + cur.nombre;
  $("#catSub").textContent = `${J.length} participantes · Líder: ${splitTitle(lead.name)[1]} (${lead.total} pts)`;

  const bfPts = J.reduce((s,r)=>s+(r.pts[BF]||0),0);
  const bfPlayers = J.filter(r=>r.pts[BF]);
  const bfTop = bfPlayers.slice().sort((a,b)=>b.pts[BF]-a.pts[BF])[0];
  const nuevos = J.filter(r=>r.prev==null).length;
  const best = J.filter(r=>r.prev!=null).map(r=>({r,d:r.prev-r.pos})).sort((a,b)=>b.d-a.d)[0];

  $("#stats").innerHTML = `
    <div class="stat"><div class="k">Participantes</div><div class="v">${J.length}</div><div class="d">${nuevos ? nuevos + (nuevos>1?" nuevos":" nuevo") + " en esta jornada" : "Sin altas nuevas"}</div></div>
    <div class="stat gold"><div class="k">Puntuaron en Bobby Fischer</div><div class="v">${bfPlayers.length}</div><div class="d">${bfTop ? "Mejor: " + esc(short(bfTop.name)) + " · " + bfTop.pts[BF] + " pts" : "Sin puntos en esta categoría"}</div></div>
    <div class="stat"><div class="k">Mayor ascenso</div><div class="v">${best && best.d>0 ? "▲ " + best.d : "—"}</div><div class="d">${best && best.d>0 ? esc(short(best.r.name)) + " · ahora " + best.r.pos + ".º" : "Nadie subió de lugar"}</div></div>
    <div class="stat"><div class="k">Ventaja del líder</div><div class="v">${lead.total - J[1].total} pts</div><div class="d">sobre ${esc(short(J[1].name))}</div></div>`;

  const pod = i => {
    const r = J[i], played = r.pts.filter(Boolean).length;
    return `<div class="pod p${i+1}">
      <div class="medal">${i+1}</div>
      <div class="nm">${nameHTML(r)}</div>
      <div class="pts"><b>${r.total}</b><span>pts</span></div>
      <div class="foot">${moveTag(r)}<span class="tag">${played} torneo${played>1?"s":""} con puntos</span>${r.pts[BF]?`<span class="tag bf">+${r.pts[BF]} en B. Fischer</span>`:""}</div>
    </div>`;
  };
  $("#podium").innerHTML = pod(1) + pod(0) + pod(2);
}

function renderTable(){
  const tbl = $("#tbl");
  tbl.className = view;
  $("#hint").style.display = view === "compact" ? "" : "none";
  const head = `<thead><tr>
    <th class="c-pos">#</th><th class="c-name l">Participante</th><th class="c-elo">Elo</th>
    ${T.slice(0,BF).map(t=>`<th class="hist">${t}</th>`).join("")}
    <th class="bf">B. Fischer</th><th class="tot">Total</th><th class="prev">Ant.</th><th>Mov.</th></tr></thead>`;
  const rows = cur.jugadores.filter(r => !query || norm(r.name).includes(norm(query)));
  const body = rows.map(r => {
    const top = r.pos <= 3 ? ` top r${r.pos}` : "";
    return `<tr class="row${top}" data-pos="${r.pos}">
      <td class="c-pos"><span>${r.pos}</span></td>
      <td class="c-name l">${nameHTML(r, query)}<svg class="chev" viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>${r.elo?`<span class="elo">Elo ${r.elo}</span>`:""}</td>
      <td class="c-elo">${r.elo ?? "<span style='color:#c3cad3'>—</span>"}</td>
      ${r.pts.slice(0,BF).map(p=>`<td class="hist h${p?"":" z"}">${p ?? "CCM"}</td>`).join("")}
      <td class="bf${r.pts[BF]?"":" z"}">${r.pts[BF] ?? "·"}</td>
      <td class="tot">${r.total}</td>
      <td class="prev">${r.prev ?? "—"}</td>
      <td>${moveHTML(r)}</td></tr>`;
  }).join("");
  tbl.innerHTML = head + `<tbody>${body || `<tr><td colspan="17" class="empty">Ningún jugador coincide con “${esc(query)}” en ${cur.nombre}.</td></tr>`}</tbody>`;

  tbl.querySelectorAll("tr.row").forEach(tr => tr.onclick = () => {
    if (view !== "compact") return;
    const nx = tr.nextElementSibling;
    if (nx && nx.classList.contains("detail")){ nx.remove(); tr.classList.remove("open"); return; }
    const r = cur.jugadores.find(x => x.pos == tr.dataset.pos);
    const chips = r.pts.map((p,i)=>p?`<span class="chip${i===BF?" bfc":""}">${T[i]}<b>${p}</b></span>`:"").join("");
    const ant = `<div class="ant">Lugar anterior: <b>${r.prev ?? "nuevo en el circuito"}</b>${r.elo?` · Elo <b>${r.elo}</b>`:""}</div>`;
    const d = document.createElement("tr");
    d.className = "detail";
    d.innerHTML = `<td colspan="17">${ant}<div class="chips">${chips || '<span class="none">Sin puntos registrados</span>'}</div></td>`;
    tr.after(d); tr.classList.add("open");
  });
}

function setView(v){
  view = v;
  $("#vCompact").setAttribute("aria-pressed", v==="compact");
  $("#vFull").setAttribute("aria-pressed", v==="full");
  renderTable();
}
function select(id, push){
  cur = DATA.categorias.find(c=>c.id===id) || DATA.categorias[0];
  if (push) history.replaceState(null, "", "#" + cur.id);
  document.title = `${cur.nombre} · 11.º Circuito de Ajedrez Campeones Mundiales`;
  renderTabs(); renderHead(); renderTable();
}

$("#vCompact").onclick = () => setView("compact");
$("#vFull").onclick = () => setView("full");
$("#q").addEventListener("input", e => { query = e.target.value.trim(); renderTable(); });
window.addEventListener("hashchange", () => select(location.hash.slice(1)));
window.addEventListener("beforeprint", () => { if (view === "compact"){ view = "full"; renderTable(); view = "compact"; } });
window.addEventListener("afterprint", () => renderTable());

$("#vCompact").setAttribute("aria-pressed", view==="compact");
$("#vFull").setAttribute("aria-pressed", view==="full");
select(location.hash.slice(1) || "abierta");



/*
 * EFECTO DE DESVANECIMIENTO DEL LOGO AL HACER SCROLL
 * Hace que el logo sea transparente a medida que baja la página.
 */
document.addEventListener("DOMContentLoaded", () => {
  const logo = document.querySelector(".club-logo");
  if (!logo) return;

  // Definimos el rango de scroll (en píxeles) en el que ocurrirá el efecto.
  // Empieza a desvanecerse a los 50px y es totalmente invisible a los 350px.
  const scrollStart = 50; 
  const scrollEnd = 350;

  window.addEventListener("scroll", () => {
    const scrollY = window.scrollY || window.pageYOffset;
    
    // Calculamos la opacidad. Si está entre scrollStart y scrollEnd, se va desvaneciendo.
    // Si es mayor a scrollEnd, la opacidad es 0.
    let opacity = 1;
    
    if (scrollY > scrollStart) {
      opacity = 1 - ((scrollY - scrollStart) / (scrollEnd - scrollStart));
    }
    
    // Aseguramos que la opacidad no baje de 0 ni suba de 1
    opacity = Math.max(0, Math.min(1, opacity));
    
    // Aplicamos la opacidad al logo
    logo.style.opacity = opacity;
    
    // Opcional: Si el logo es totalmente transparente, lo desactivamos para que no interfiera con clics
    logo.style.pointerEvents = opacity < 0.1 ? "none" : "auto";
  }, { passive: true }); // { passive: true } mejora el rendimiento del scroll
});


