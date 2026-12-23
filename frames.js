// The ring of images. Each holds the next at child: [centre x, centre y, scale], as fractions of its width.
const FRAMES = [
  {"id": "wide", "src": "img/wide.webp", "name": "Novi Sad, on the quay", "width": 1.25, "child": [0.508, 0.338, 0.333], "tone": 0.6},
  {"id": "portrait", "src": "img/portrait.webp", "name": "A man", "width": 0.42, "child": [0.419, 0.474, 0.27], "tone": 0.55, "tick": 1},
  {"id": "face", "src": "img/face.webp", "name": "His face", "width": 0.113, "child": [0.4985, 0.497, 0.27], "tone": 0.5},
  {"id": "eye", "src": "img/eye.webp", "name": "His eye", "width": 0.036, "child": [0.509, 0.515, 0.31], "tone": 0.4, "tick": 1},
  {"id": "iris", "src": "img/iris.webp", "name": "The iris", "width": 0.0112, "child": [0.52, 0.7, 0.27], "tone": 0.3, "live": 0.5},
  {"id": "fibers", "src": "img/fibers.webp", "name": "Iris fibres", "width": 0.0022, "child": [0.5, 0.5, 0.3], "tone": 0.3, "live": 1, "dust": 0.25},
  {"id": "tissue", "reveal": 0.6, "src": "img/tissue.webp", "name": "Living tissue", "width": 0.00022, "child": [0.5558, 0.5504, 0.2225], "tone": 0.35, "live": 1.4, "dust": 0.7, "tick": 1},
  {"id": "cell", "reveal": 0.5, "src": "img/cell.webp", "name": "A single cell", "width": 2.4e-05, "child": [0.5015, 0.5017, 0.3014], "tone": 0.4, "live": 1.5, "dust": 0.8},
  {"id": "nucleus", "reveal": 0.45, "src": "img/nucleus.webp", "name": "The nucleus", "width": 6e-06, "child": [0.5, 0.53, 0.28], "tone": 0.25, "live": 1.3, "dust": 0.7, "dustCol": [0.55, 0.75, 1.0]},
  {"id": "dna", "src": "img/dna.webp", "name": "DNA", "width": 2.4e-08, "child": [0.5, 0.5, 0.26], "tone": 0.3, "live": 0.9, "dust": 0.5, "stars": 0.2, "tick": 1, "glow": 1, "dustCol": [0.55, 0.75, 1.0]},
  {"id": "web", "src": "img/web.webp", "name": "The cosmic web", "width": 4.7e+24, "child": [0.5, 0.5, 0.27], "tone": 0.15, "stars": 0.25, "glow": 1},
  {"id": "cluster", "src": "img/cluster.webp", "name": "A field of galaxies", "width": 4.5e+22, "child": [0.5, 0.5, 0.23047], "tone": 0.05, "stars": 0.4, "tick": 1, "glow": 1},
  {"id": "galaxy", "src": "img/galaxy.webp", "name": "The Milky Way", "width": 1.2e+21, "child": [0.245, 0.56, 0.24], "tone": 0.2, "stars": 0.6},
  {"id": "arm", "src": "img/arm.webp", "name": "The Orion Arm", "width": 2.5e+20, "child": [0.5, 0.5, 0.26], "tone": 0.15, "stars": 1.1},
  {"id": "solar", "src": "img/solar.webp", "name": "Our Solar System", "width": 400000000000.0, "child": [0.5, 0.5, 0.2], "tone": 0.1, "stars": 0.6, "glow": 1},
  {"id": "earth", "src": "img/earth.webp", "name": "Earth", "width": 26000000.0, "child": [0.5, 0.5, 0.21538], "tone": 0.45, "stars": 0.12, "tick": 1},
  {"id": "europe", "src": "img/europe.webp", "name": "Europe", "width": 5600000.0, "child": [0.5, 0.5, 0.30357], "tone": 0.55},
  {"id": "central", "src": "img/central.webp", "name": "Central Europe and the Balkans", "width": 1700000.0, "child": [0.5, 0.5, 0.31765], "tone": 0.6},
  {"id": "region", "src": "img/region.webp", "name": "Serbia and the Pannonian Plain", "width": 540000.0, "child": [0.5, 0.5, 0.22222], "tone": 0.6, "tick": 1},
  {"id": "mid", "src": "img/mid.webp", "name": "Vojvodina", "width": 120000.0, "child": [0.5, 0.5, 0.2], "tone": 0.65},
  {"id": "city", "src": "img/city.webp", "name": "Novi Sad", "width": 24000.0, "child": [0.5325, 0.506, 0.25], "tone": 0.7, "tick": 1},
  {"id": "city6", "src": "img/city6.webp", "name": "The Danube at Petrovaradin", "width": 6000.0, "child": [0.5, 0.5, 0.24], "tone": 0.7, "cut": 1}
];
// Open slightly wider than the portrait, so the whole man is in view
const START_DEPTH = F => F[1].at - .40;
