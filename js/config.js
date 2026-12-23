window.ALAD_CONFIG = {
  "stageWidth": 1080,
  "stageHeight": 450,
  "fitMode": "cover",
  "bgColor": "#000000",
  "transition": 0.8,
  "backgroundFade": true,
  "clockTimezone": "America/Lima",
  "projectId": "p_mueidxh7aspx93",
  "backgrounds": [],
  "resources": [
    {
      "id": "r_mueieyg02fhvdn",
      "type": "api",
      "url": "https://docs.google.com/spreadsheets/d/15srWgvwc2y-oDT7mrih8COANShyVPragvgMEl_nSD6E/gviz/tq?tqx=out:json&gid=1578970820",
      "refreshMin": 1,
      "cache": false,
      "fields": [
        {
          "token": "{Foto}",
          "path": "[0].Foto"
        },
        {
          "token": "{Frase}",
          "path": "[0].Frase"
        },
        {
          "token": "{SoloNombre}",
          "path": "[0].SoloNombre"
        },
        {
          "token": "{SoloCargo}",
          "path": "[0].SoloCargo"
        }
      ]
    }
  ],
  "weather": {
    "enabled": false,
    "lat": -12.0464,
    "lon": -77.0428,
    "city": "Lima",
    "unit": "celsius",
    "refresh": 15
  },
  "apiRefreshMin": 1,
  // Rotación automática cuando el aviso permanece más de 10 s en pantalla
  "rotateAfterSec": 10,
  "rotateIntervalSec": 6,
  // Plantilla por país, elegida con la URL: index.html?pais=ecuador
  // Si no viene ?pais= (o no existe), se usa "porDefecto".
  // Cada país puede sobrescribir "foto", "frase", "nombre" o "fotoPosicion",
  // y también "apiUrl" si sus datos vienen de otra hoja de Google Sheets.
  // Para agregar un país: python tools/generar_mapa.py <pais> assets/<pais>-plantilla.mp4
  "plantillas": {
    "porDefecto": "bolivia",
    "bolivia": { "video": "assets/bolivia-plantilla.mp4", "mapa": "js/mapas/bolivia.js" },
    "ecuador": { "video": "assets/ecuador-plantilla.mp4", "mapa": "js/mapas/ecuador.js" },
    "panama":  {
      "video": "assets/panama-plantilla.mp4",
      "mapa": "js/mapas/panama.js",
      "foto":   { "x": 43, "y": 41, "width": 523, "height": 486 },
      "frase":  { "x": 660, "y": 104, "width": 705, "height": 270, "fontSize": 83, "minFontSize": 32 },
      "nombre": { "x": 672, "y": 397, "width": 287, "height": 59,  "fontSize": 22, "minFontSize": 11 }
    }
  },
  // Foto y textos dibujados sobre el video (js/plantilla.js), comunes a todos los países.
  // Coordenadas en píxeles del video original (768x320).
  "plantilla": {
    "enabled": true,
    "videoId": "tpl-video",
    "canvasId": "tpl-canvas",
    "escala": 2,
    "fotoToken": "{Foto}",
    "fotoPosicion": [0.5, 0.3],
    "foto": { "x": 22, "y": 27, "width": 286, "height": 266 },
    "frase": {
      "text": "{Frase}",
      "x": 360, "y": 58, "width": 385, "height": 150,
      "fontSize": 46, "minFontSize": 18, "lineHeight": 1.05,
      "fontFamily": "'Myriad Pro', 'Source Sans 3', sans-serif",
      "fontStyle": "italic", "fontWeight": 700,
      "color": "#ffffff", "align": "left", "valign": "center"
    },
    "nombre": {
      "text": "{SoloNombre} {SoloCargo}",
      "x": 367, "y": 221, "width": 157, "height": 33,
      "fontSize": 12, "minFontSize": 6, "lineHeight": 1.1, "multiline": false,
      "fontFamily": "'Myriad Pro', 'Source Sans 3', sans-serif",
      "fontStyle": "normal", "fontWeight": 600,
      "color": "#1a1a1a", "align": "left", "valign": "center"
    }
  },
  "breakpoints": [
    {
      "id": "bp_720x630",
      "name": "720x630",
      "width": 720,
      "height": 630
    }
  ],
  "elements": [
    {
      "id": "foto_api",
      "enabled": false,
      "type": "image",
      "imageSrc": "{Foto}",
      "x": 53,
      "y": 0,
      "width": 47,
      "height": 100,
      "objectFit": "cover",
      "zIndex": 10,
      "overrides": {
        "bp_720x630": {
          "x": 52,
          "y": 0,
          "width": 48,
          "height": 100
        }
      },
      "condition": {
        "type": "showFor",
        "delay": 3,
        "showFor": 99999
      }
    },
    {
      "id": "frase_api",
      "enabled": false,
      "type": "text",
      "text": "{Frase}",
      "x": 8,
      "y": 32,
      "width": 42,
      "height": 38,
      "fitText": true,
      "fontSize": 48,
      "color": "#000000",
      "fontFamilyKey": "Myriad Pro Bold",
      "fontWeight": "normal",
      "align": "left",
      "valign": "center",
      "zIndex": 10,
      "overrides": {
        "bp_720x630": {
          "x": 6,
          "y": 30,
          "width": 43,
          "height": 42,
          "fontSize": 42
        }
      },
      "condition": {
        "type": "showFor",
        "delay": 3.6,
        "showFor": 99999
      }
    },
    {
      "id": "nombre_api",
      "enabled": false,
      "type": "text",
      "text": "{SoloNombre} <span style='color: #f39c12;'>{SoloCargo}</span>",
      "x": 8,
      "y": 72,
      "width": 42,
      "height": 15,
      "fitText": true,
      "fontSize": 20,
      "color": "#000000",
      "fontFamilyKey": "Myriad Pro Semibold",
      "fontWeight": "normal",
      "align": "left",
      "zIndex": 10,
      "overrides": {
        "bp_720x630": {
          "x": 6,
          "y": 74,
          "width": 43,
          "height": 14,
          "fontSize": 18
        }
      },
      "condition": {
        "type": "showFor",
        "delay": 3.6,
        "showFor": 99999
      }
    }
  ]
};
