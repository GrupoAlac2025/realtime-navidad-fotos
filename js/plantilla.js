/* ============================================================
   Plantilla de video con foto + frase + nombre dinámicos.

   El video plantilla trae todas las animaciones. Este script dibuja
   la foto y los textos (datos de Google Sheets) en un <canvas> encima
   del video, y durante la transición del papel rasgado usa un "mapa de
   revelado" (js/mapas/<pais>.js) para que el contenido solo se vea donde
   el papel ya se fue, así parece que siempre estuvo debajo.

   País: ?pais=bolivia|ecuador|panama en la URL (ALAD_CONFIG.plantillas).
   Posiciones y estilos: ALAD_CONFIG.plantilla en js/config.js
   (en píxeles del video original, 768x320).
   ============================================================ */
(function () {
  'use strict';

  var C = window.ALAD_CONFIG || {};
  var P = C.plantilla || {};
  if (P.enabled === false) return;

  /* ---------- País / plantilla según la URL (?pais=ecuador) ---------- */
  function norm(s) {
    s = String(s || '').toLowerCase().trim();
    try { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}  // panamá -> panama
    return s.replace(/[^a-z0-9_-]/g, '');
  }
  function urlParam(names) {
    var q = window.location.search.replace(/^\?/, '').split('&');
    for (var i = 0; i < q.length; i++) {
      var kv = q[i].split('=');
      if (names.indexOf(norm(decodeURIComponent(kv[0] || ''))) !== -1) return decodeURIComponent((kv[1] || '').replace(/\+/g, ' '));
    }
    return '';
  }
  var TPLS = C.plantillas || {};
  var PAIS = norm(urlParam(['pais', 'plantilla', 'country']));
  if (!PAIS || !TPLS[PAIS] || typeof TPLS[PAIS] !== 'object') {
    if (PAIS) { try { console.warn('[plantilla] país desconocido "' + PAIS + '", se usa ' + TPLS.porDefecto); } catch (e) {} }
    PAIS = norm(TPLS.porDefecto);
  }
  var T = TPLS[PAIS] || {};
  window.ALAD_PAIS = PAIS;

  // Variantes por país (posiciones/estilos) sobre la configuración común
  ['foto', 'frase', 'nombre'].forEach(function (k) {
    if (T[k]) P[k] = Object.assign({}, P[k] || {}, T[k]);
  });
  if (T.fotoPosicion) P.fotoPosicion = T.fotoPosicion;
  // Hoja de datos propia del país (se aplica antes de que ad.js consulte la API)
  if (T.apiUrl && C.resources) {
    for (var r = 0; r < C.resources.length; r++) {
      if (C.resources[r].type === 'api') { C.resources[r].url = T.apiUrl; break; }
    }
  }

  var M, W, H, FPS, FROM, TO;
  var S = P.escala || 2;                 // resolución interna del canvas (nitidez del texto)

  var video, out, octx;
  var reveal = null;                     // Uint8Array con el fotograma de revelado por píxel
  var holeCanvas, alphaCanvas, alphaCtx, alphaData;
  var content = document.createElement('canvas');
  var prevContent = document.createElement('canvas');
  var photoLayer = document.createElement('canvas');

  var data = { foto: '', frase: '', nombre: '' };
  var photoImg = null, photoReady = false, contentReady = false, hasData = false;
  var loadSeq = 0;
  var fadeStart = 0, fadeDur = 450, fading = false;
  var lastDrawn = -1, dirty = true;

  function fill(tpl, api) {
    var s = String(tpl || '');
    for (var k in api) {
      if (Object.prototype.hasOwnProperty.call(api, k)) s = s.split(k).join(api[k] == null ? '' : String(api[k]));
    }
    return s.replace(/\{[^}]+\}/g, '').replace(/\s+/g, ' ').trim();
  }

  /* ---------- Mapa de revelado ---------- */
  function loadMap(cb) {
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas');
      c.width = W; c.height = H;
      var x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      var px = x.getImageData(0, 0, W, H).data;
      reveal = new Uint8Array(W * H);
      holeCanvas = document.createElement('canvas');
      holeCanvas.width = W; holeCanvas.height = H;
      var hctx = holeCanvas.getContext('2d');
      var hd = hctx.createImageData(W, H);
      for (var i = 0, p = 0; i < W * H; i++, p += 4) {
        reveal[i] = px[p];               // R
        hd.data[p + 3] = px[p + 1];      // G -> alfa del hueco de la foto
      }
      hctx.putImageData(hd, 0, 0);
      alphaCanvas = document.createElement('canvas');
      alphaCanvas.width = W; alphaCanvas.height = H;
      alphaCtx = alphaCanvas.getContext('2d');
      alphaData = alphaCtx.createImageData(W, H);
      cb();
    };
    img.src = M.src;
  }

  /* ---------- Texto ---------- */
  function wrap(ctx, text, maxW) {
    var words = text.split(' '), lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (line && ctx.measureText(test).width > maxW) { lines.push(line); line = words[i]; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  // Dibuja texto dentro de una caja, reduciendo el tamaño hasta que quepa.
  function drawFitText(ctx, text, b) {
    if (!text) return;
    var x = b.x * S, y = b.y * S, w = b.width * S, h = b.height * S;
    var size = b.fontSize, min = b.minFontSize || 8, lh = b.lineHeight || 1.1, lines;
    for (; size >= min; size -= 1) {
      ctx.font = (b.fontStyle || 'normal') + ' ' + (b.fontWeight || 700) + ' ' + size * S + 'px ' + b.fontFamily;
      lines = b.multiline === false ? [text] : wrap(ctx, text, w);
      var widest = 0;
      for (var i = 0; i < lines.length; i++) widest = Math.max(widest, ctx.measureText(lines[i]).width);
      if (widest <= w && lines.length * size * S * lh <= h) break;
    }
    var lineH = size * S * lh, total = lines.length * lineH;
    var top = b.valign === 'top' ? y : b.valign === 'bottom' ? y + h - total : y + (h - total) / 2;
    ctx.fillStyle = b.color || '#fff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = b.align || 'left';
    var tx = b.align === 'center' ? x + w / 2 : b.align === 'right' ? x + w : x;
    for (var j = 0; j < lines.length; j++) ctx.fillText(lines[j], tx, top + lineH * (j + 0.5));
  }

  /* ---------- Contenido final (foto + frase + nombre) ---------- */
  function buildContent() {
    var ctx = content.getContext('2d');
    ctx.clearRect(0, 0, content.width, content.height);

    if (photoReady) {
      var pc = photoLayer.getContext('2d');
      var b = P.foto || M.photoBox;
      pc.globalCompositeOperation = 'source-over';
      pc.clearRect(0, 0, photoLayer.width, photoLayer.height);
      var iw = photoImg.naturalWidth, ih = photoImg.naturalHeight;
      var bw = b.width * S, bh = b.height * S;
      var sc = Math.max(bw / iw, bh / ih);           // cover
      var dw = iw * sc, dh = ih * sc;
      var pos = P.fotoPosicion || [0.5, 0.5];
      pc.drawImage(photoImg, b.x * S + (bw - dw) * pos[0], b.y * S + (bh - dh) * pos[1], dw, dh);
      pc.globalCompositeOperation = 'destination-in'; // recortar con la forma del marco
      pc.imageSmoothingEnabled = true;
      pc.drawImage(holeCanvas, 0, 0, photoLayer.width, photoLayer.height);
      pc.globalCompositeOperation = 'source-over';
      ctx.drawImage(photoLayer, 0, 0);
    }
    if (P.frase) drawFitText(ctx, data.frase, P.frase);
    if (P.nombre) drawFitText(ctx, data.nombre, P.nombre);
    dirty = true;
    lastDrawn = -1;
  }

  function snapshotPrev() {
    if (!content.width || !content.height) return;
    prevContent.width = content.width;
    prevContent.height = content.height;
    var pctx = prevContent.getContext('2d');
    pctx.clearRect(0, 0, prevContent.width, prevContent.height);
    pctx.drawImage(content, 0, 0);
  }

  function startCrossfade() {
    fadeStart = performance.now ? performance.now() : Date.now();
    fading = true;
    dirty = true;
    var animate = function () {
      if (!fading) return;
      if (video) render(frameOf(video.currentTime));
      if (fading) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }

  function preloadPhoto(urls, i, seq, cb) {
    if (seq !== loadSeq) return;
    if (i >= urls.length) {
      try { console.log('[plantilla] no se pudo cargar la foto', urls[urls.length - 1]); } catch (e) {}
      cb(null);
      return;
    }
    var img = new Image();
    try { img.referrerPolicy = 'no-referrer'; } catch (e) {}
    img.onload = function () { if (seq === loadSeq) cb(img); };
    img.onerror = function () { if (seq === loadSeq) preloadPhoto(urls, i + 1, seq, cb); };
    img.src = urls[i];
  }

  function setData(api) {
    var nd = {
      foto: fill(P.fotoToken || '{Foto}', api),
      frase: fill(P.frase && P.frase.text, api),
      nombre: fill(P.nombre && P.nombre.text, api)
    };
    var photoChanged = nd.foto !== data.foto;
    var textChanged = nd.frase !== data.frase || nd.nombre !== data.nombre;
    if (hasData && !photoChanged && !textChanged) return;

    // Primera carga: dibujar de inmediato para que esté listo antes del revelado
    if (!hasData) {
      hasData = true;
      data = nd;
      contentReady = !!(data.frase || data.nombre || data.foto);
      if (data.foto) loadPhoto(photoUrls(data.foto), 0);
      buildContent();
      return;
    }

    // Rotación posterior (>10s): precargar la nueva foto y hacer fundido suave
    var seq = ++loadSeq;
    var applyNext = function (img) {
      if (seq !== loadSeq) return;
      snapshotPrev();
      data = nd;
      contentReady = !!(data.frase || data.nombre || data.foto);
      if (photoChanged) {
        photoImg = img;
        photoReady = !!img;
      }
      buildContent();
      startCrossfade();
    };

    if (photoChanged && nd.foto) {
      preloadPhoto(photoUrls(nd.foto), 0, seq, applyNext);
    } else {
      applyNext(photoChanged ? null : photoImg);
    }
  }

  /* ---------- Carga de la foto ----------
     Google Drive rechaza las imágenes incrustadas cuando el navegador envía
     el "referrer" (la URL de esta página), por eso se piden sin referrer.
     Si la primera URL falla, se prueba la de miniaturas de Drive. */
  function driveId(url) {
    var m = String(url).match(/googleusercontent\.com\/d\/([\w-]+)/) ||
            String(url).match(/[?&]id=([\w-]+)/) ||
            String(url).match(/\/file\/d\/([\w-]+)/);
    return m ? m[1] : '';
  }

  function photoUrls(url) {
    var id = driveId(url);
    if (!id) return [url];
    return [
      'https://lh3.googleusercontent.com/d/' + id + '=w1200',
      'https://drive.google.com/thumbnail?id=' + id + '&sz=w1200',
      url
    ];
  }

  function loadPhoto(urls, i) {
    photoReady = false;
    if (i >= urls.length) {
      try { console.log('[plantilla] no se pudo cargar la foto', urls[urls.length - 1]); } catch (e) {}
      return;
    }
    var img = new Image();
    try { img.referrerPolicy = 'no-referrer'; } catch (e) {}
    img.onload = function () { if (img === photoImg) { photoReady = true; buildContent(); } };
    img.onerror = function () { if (img === photoImg) loadPhoto(urls, i + 1); };
    photoImg = img;
    img.src = urls[i];
  }

  /* ---------- Render por fotograma ---------- */
  function render(frame) {
    if (!reveal || !contentReady) { out.style.opacity = '0'; return; }
    out.style.opacity = '1';
    var state = frame < FROM ? 'none' : frame > TO + 1 ? 'full' : 'mask';
    if (state !== 'mask' && !fading && !dirty && lastDrawn === state) return;
    octx.clearRect(0, 0, out.width, out.height);
    if (state === 'none') { lastDrawn = state; dirty = false; fading = false; return; }
    if (fading && state === 'full') {
      var now = performance.now ? performance.now() : Date.now();
      var t = Math.min(1, (now - fadeStart) / fadeDur);
      var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      if (prevContent.width && e < 1) {
        octx.globalAlpha = 1 - e;
        octx.drawImage(prevContent, 0, 0);
      }
      octx.globalAlpha = e;
      octx.drawImage(content, 0, 0);
      octx.globalAlpha = 1;
      if (t >= 1) fading = false;
    } else {
      fading = false;
      octx.drawImage(content, 0, 0);
    }
    if (state === 'mask') {
      var a = alphaData.data;
      for (var i = 0, p = 3; i < reveal.length; i++, p += 4) {
        var v = (frame - reveal[i]) * 128 + 128;     // fundido de ~2 fotogramas
        a[p] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
      alphaCtx.putImageData(alphaData, 0, 0);
      octx.globalCompositeOperation = 'destination-in';
      octx.drawImage(alphaCanvas, 0, 0, out.width, out.height);
      octx.globalCompositeOperation = 'source-over';
    }
    lastDrawn = state;
    dirty = false;
  }

  function frameOf(t) { return Math.floor(t * FPS + 0.01); }

  function loop() {
    var step = function (now, meta) {
      var t = meta && meta.mediaTime != null ? meta.mediaTime : video.currentTime;
      render(frameOf(t));
      schedule();
    };
    var schedule = video.requestVideoFrameCallback
      ? function () { video.requestVideoFrameCallback(step); }
      : function () { requestAnimationFrame(function () { step(); }); };
    schedule();
    // requestVideoFrameCallback no se dispara con el video detenido/terminado
    setInterval(function () { if (video.paused || video.ended) render(frameOf(video.currentTime)); }, 250);
  }

  function playVideo() {
    var attempt = function () {
      try { video.muted = true; var pr = video.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    };
    attempt();
    video.addEventListener('canplay', attempt);
    var tries = 0, timer = setInterval(function () {
      if (!video.paused || video.ended || ++tries > 30) { clearInterval(timer); return; }
      attempt();
    }, 1000);
  }

  function loadMapScript(cb) {
    var maps = window.PLANTILLA_MAPS || {};
    if (maps[PAIS]) return cb(maps[PAIS]);
    if (!T.mapa) return cb(null);
    var sc = document.createElement('script');
    sc.src = T.mapa;
    sc.onload = function () { cb((window.PLANTILLA_MAPS || {})[PAIS] || null); };
    sc.onerror = function () { cb(null); };
    document.head.appendChild(sc);
  }

  function init() {
    video = document.getElementById(P.videoId || 'tpl-video');
    out = document.getElementById(P.canvasId || 'tpl-canvas');
    if (!video || !out) return;
    if (!T.video) { try { console.error('[plantilla] sin video para "' + PAIS + '"'); } catch (e) {} return; }
    video.src = T.video;
    video.addEventListener('error', function () {
      try { console.error('[plantilla] no se pudo cargar el video ' + T.video); } catch (e) {}
    });
    playVideo();

    var fonts = [P.frase, P.nombre].filter(Boolean).map(function (b) {
      return (b.fontStyle || 'normal') + ' ' + (b.fontWeight || 700) + ' 20px ' + b.fontFamily;
    });
    var fontsReady = (document.fonts && document.fonts.load)
      ? Promise.all(fonts.map(function (f) { return document.fonts.load(f).catch(function () {}); }))
      : Promise.resolve();

    loadMapScript(function (map) {
      if (!map) { try { console.error('[plantilla] falta el mapa ' + T.mapa + ' (tools/generar_mapa.py)'); } catch (e) {} return; }
      M = map; W = M.width; H = M.height; FPS = M.fps || 30;
      FROM = M.revealFrom; TO = M.revealTo;
      content.width = photoLayer.width = out.width = W * S;
      content.height = photoLayer.height = out.height = H * S;
      octx = out.getContext('2d');
      loadMap(function () {
        fontsReady.then(function () {
          window.addEventListener('alad:data', function (e) { setData(e.detail || {}); });
          if (window.ALAD_DATA) setData(window.ALAD_DATA);
          loop();
        });
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
