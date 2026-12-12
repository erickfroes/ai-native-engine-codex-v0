const size = 48;
const ink = "#091621";
const shadow = "#050f1b85";
const mint = "#a1f5cb";
const gold = "#ffd781";

function pixels(context) {
  function rect(color, x, y, width, height = 1) {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  }

  function shape(color, points) {
    const firstRow = Math.min(...points.map((point) => point[1]));
    const lastRow = Math.max(...points.map((point) => point[1]));
    for (let y = firstRow; y < lastRow; y += 1) {
      const crossings = [];
      for (let index = 0; index < points.length; index += 1) {
        const [x1, y1] = points[index];
        const [x2, y2] = points[(index + 1) % points.length];
        const row = y + 0.5;
        if (row < Math.min(y1, y2) || row >= Math.max(y1, y2)) continue;
        crossings.push(x1 + ((row - y1) * (x2 - x1)) / (y2 - y1));
      }
      crossings.sort((left, right) => left - right);
      for (let index = 0; index < crossings.length; index += 2) {
        const start = Math.ceil(crossings[index] - 0.5);
        const end = Math.ceil(crossings[index + 1] - 0.5);
        if (end > start) rect(color, start, y, end - start);
      }
    }
  }

  function oval(color, x, y, radiusX, radiusY) {
    for (let row = -radiusY; row <= radiusY; row += 1) {
      const half = Math.floor(radiusX * Math.sqrt(1 - (row / radiusY) ** 2));
      rect(color, x - half, y + row, half * 2 + 1);
    }
  }

  return { rect, shape, oval };
}

function randomFrom(seed) {
  let state = seed;
  return (limit) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * limit);
  };
}

function glint({ rect }, x, y, color) {
  rect(color, x - 2, y, 5);
  rect(color, x, y - 2, 1, 5);
  rect("#fff2c7", x, y, 1);
}

function ground({ rect, oval }, variant) {
  const bases = ["#112b32", "#122c34", "#132d34", "#112b33",
    "#132e35", "#122c33", "#132c34", "#112c33"];
  const random = randomFrom(311 + variant * 47);
  rect(bases[variant], 0, 0, size, size);
  for (let index = 0; index < 8; index += 1) {
    oval(index % 2 ? "#10303980" : "#0b222950",
      random(size), random(size), 3 + random(7), 1 + random(3));
  }
  const flecks = ["#19353c", "#0e262e", "#1b373e", "#163038"];
  for (let index = 0; index < 65; index += 1) {
    rect(flecks[random(flecks.length)], random(size), random(size), 1 + random(3));
  }
  for (let index = 0; index < 3 + variant % 4; index += 1) {
    const x = 4 + random(40);
    const y = 6 + random(37);
    if (variant % 2 === 0) {
      rect("#1c4245", x, y - 2, 1, 3);
      rect("#1d383e", x + 1, y - 1, 2);
      rect("#10272f", x - 2, y + 1, 6);
    } else {
      rect("#214047", x, y, 3);
      rect("#0e252d", x + 1, y + 1, 3);
      rect("#24434a", x + 4, y - 1, 1);
    }
  }
}

function pine(art, variant) {
  const { rect, shape, oval } = art;
  const peak = [22, 27, 20][variant];
  const width = [17, 15, 18][variant];
  oval(shadow, 25, 39, 20, 6);
  shape("#352b35", [[peak - 4, 30], [peak + 5, 30], [peak + 4, 42], [peak - 3, 42]]);
  rect("#795649", peak - 2, 35, 2, 5);
  const greens = [
    ["#123936", "#1d5448", "#368268"],
    ["#153940", "#255354", "#448775"],
    ["#173d34", "#286248", "#4b9370"],
  ][variant];
  for (const [tip, half, base] of [[15, width, 37], [9, width - 3, 29], [4, width - 7, 21]]) {
    shape(ink, [[peak, tip - 1], [peak + half + 2, base - 3], [peak + half - 2, base + 1],
      [peak - half + 6, base + 1], [peak - half - 2, base - 3]]);
    shape(greens[0], [[peak, tip + 1], [peak + half, base - 4], [peak + half - 3, base - 1],
      [peak - half + 5, base - 1], [peak - half, base - 4]]);
    shape(greens[1], [[peak, tip + 1], [peak + 4, base - 8], [peak - 1, base - 5],
      [peak - half + 2, base - 4]]);
    rect(greens[2], peak - 4, base - 10, 3);
    rect(greens[2], peak - 7, base - 7, 4);
    rect("#317369", peak + 5, base - 5, 3);
  }
  rect("#b2bd77", peak - 7, 31, 1);
  rect("#64ac86", peak + 7, 31, 2);
}

function broadleaf({ rect, oval }, variant) {
  const crowns = [
    [[17, 19, 9, 9], [28, 14, 10, 9], [34, 24, 10, 10], [21, 28, 13, 10]],
    [[15, 23, 10, 10], [23, 15, 11, 10], [33, 19, 10, 8], [31, 30, 11, 9]],
    [[16, 15, 9, 9], [29, 15, 12, 10], [34, 27, 9, 10], [19, 27, 13, 11]],
  ][variant];
  const colors = [
    ["#123c3b", "#245a4d", "#38836b", "#67ad82"],
    ["#183b3d", "#28554e", "#42816a", "#83b27a"],
    ["#123d40", "#205951", "#378578", "#64bb9b"],
  ][variant];
  oval(shadow, 25, 39, 20, 6);
  oval(ink, 24, 35, 8, 7);
  rect("#54413a", 20, 30, 8, 11);
  rect("#927357", 21, 34, 2, 6);
  rect("#54413a", 17, 40, 6);
  for (const [x, y, rx, ry] of crowns) oval(ink, x, y, rx + 2, ry + 2);
  for (const [x, y, rx, ry] of crowns) {
    oval(colors[0], x, y, rx, ry);
    oval(colors[1], x - 1, y - 2, rx - 1, ry - 2);
    oval(colors[2], x - 3, y - 4, rx - 5, 2);
    rect(colors[3], x - 4, y - 5, 3);
    rect(colors[2], x + 3, y, 3);
    rect(colors[1], x + 4, y + 3, 2);
    rect(colors[3], x - 5, y - 2, 1);
  }
}

function rock({ rect, shape, oval }, variant) {
  const stones = [
    [[8, 31], [13, 22], [24, 16], [34, 19], [41, 31], [37, 37], [14, 39]],
    [[12, 33], [16, 15], [24, 11], [33, 16], [37, 29], [33, 39], [18, 40]],
    [[5, 33], [12, 24], [24, 20], [37, 23], [44, 30], [40, 37], [10, 39]],
    [[9, 34], [12, 26], [22, 19], [32, 15], [39, 24], [40, 34], [28, 39], [15, 39]],
  ][variant];
  oval(shadow, 25, 37, 19, 6);
  shape(ink, stones.map(([x, y]) => [x, y + 2]));
  shape("#29404f", stones);
  const [left, ridge, top, crest, right] = stones;
  shape("#456375", [left, ridge, top, crest, [right[0] - 5, right[1] - 2], [23, 31], [13, 34]]);
  shape("#61808a", [ridge, top, crest, [25, top[1] + 5], [14, ridge[1] + 4]]);
  shape("#314957", [[23, 31], [right[0] - 5, right[1] - 2], right, [30, 37], [21, 36]]);
  rect("#243744", 23, 31, 2, 4);
  rect("#315e54", 14 + variant, 34, 8, 2);
  rect("#4a8874", 16 + variant, 33, 5);
  rect("#88b394", 15 + variant, 32, 2);
  rect("#78949a", top[0] - 3, top[1] + 3, 4);
  rect("#446575", 31, 32, 3);
}

function bloom({ rect, oval }, variant) {
  const bouquets = [
    [[18, 27], [25, 19], [32, 28]],
    [[15, 29], [20, 22], [28, 25], [33, 18]],
    [[19, 20], [27, 26], [33, 31]],
    [[14, 30], [21, 26], [26, 17], [33, 25]],
  ][variant];
  const [deep, light, center] = [
    ["#447e79", "#9deac4", "#e9ffe0"],
    ["#80649a", "#c5a6db", "#fff0bf"],
    ["#936542", "#edb465", "#fff0bc"],
    ["#536f9f", "#a3c7ef", "#ddf7ff"],
  ][variant];
  oval(shadow, 24, 38, 14, 4);
  for (const [x, y] of bouquets) {
    rect("#2f6555", x, y + 2, 2, 37 - y);
    rect("#478e69", x - 3, y + 5, 4, 2);
    rect("#397d65", x + 2, y + 8, 3, 2);
    oval(deep, x, y, 4, 3);
    rect(light, x - 1, y - 4, 3, 7);
    rect(light, x - 3, y - 1, 7, 2);
    rect(center, x, y, 2);
  }
  rect("#315b4e", 19, 38, 10);
}

function fox({ rect, shape, oval }) {
  oval(shadow, 24, 40, 17, 5);
  shape(ink, [[18, 31], [10, 27], [5, 28], [5, 34], [10, 40], [21, 41],
    [31, 43], [36, 38], [35, 29], [31, 25], [20, 26]]);
  shape("#ae4935", [[21, 33], [10, 29], [6, 29], [7, 35], [12, 39], [23, 38]]);
  shape("#ffe0ae", [[6, 29], [12, 29], [13, 33], [10, 36], [7, 34]]);
  oval("#c15738", 26, 33, 9, 8);
  oval("#ef9250", 24, 30, 6, 6);
  rect("#55313b", 20, 38, 5, 3);
  rect("#55313b", 28, 39, 5, 3);
  shape("#594037", [[19, 26], [22, 26], [34, 35], [31, 37]]);
  rect("#3b2935", 29, 29, 11, 10);
  rect("#ac693c", 30, 30, 9, 8);
  rect("#e3a85c", 30, 30, 9, 3);
  rect(gold, 34, 33, 2, 2);
  shape(ink, [[10, 20], [10, 6], [14, 5], [22, 12], [28, 12], [35, 5],
    [38, 7], [37, 21], [40, 24], [36, 30], [29, 33], [20, 33], [12, 29], [8, 24]]);
  shape("#d96239", [[12, 21], [12, 7], [21, 14], [29, 14], [36, 7], [35, 21],
    [38, 24], [34, 29], [28, 31], [21, 31], [14, 28], [10, 24]]);
  shape("#753645", [[14, 11], [19, 16], [14, 18]]);
  shape("#753645", [[34, 11], [30, 16], [34, 18]]);
  shape("#f9a457", [[20, 15], [28, 14], [33, 19], [29, 25], [20, 25], [15, 21]]);
  shape("#ffe6ba", [[10, 24], [17, 24], [24, 28], [31, 24], [38, 24],
    [33, 29], [28, 31], [21, 31], [15, 28]]);
  rect(ink, 17, 21, 3, 4);
  rect(ink, 29, 21, 3, 4);
  rect("#fff5da", 17, 21, 1);
  rect("#fff5da", 29, 21, 1);
  rect("#462735", 23, 27, 4, 2);
  rect("#d48d75", 18, 27, 2);
  rect("#d48d75", 31, 27, 2);
  rect("#226658", 21, 32, 9, 2);
  rect(mint, 22, 32, 5);
}

function owl({ rect, shape, oval }) {
  oval(shadow, 25, 40, 19, 5);
  shape(ink, [[6, 19], [12, 21], [12, 12], [9, 6], [16, 7], [22, 11],
    [28, 11], [35, 7], [39, 6], [37, 13], [38, 21], [43, 18], [45, 25],
    [42, 34], [34, 37], [28, 42], [21, 42], [14, 37], [6, 34], [3, 25]]);
  shape("#433256", [[5, 23], [14, 25], [16, 35], [8, 33], [5, 29]]);
  shape("#4e385f", [[35, 25], [43, 21], [43, 29], [39, 34], [33, 36]]);
  oval("#59436f", 24, 26, 13, 13);
  oval("#836496", 24, 31, 9, 7);
  shape("#765988", [[12, 9], [20, 13], [29, 13], [37, 9], [35, 18],
    [38, 23], [34, 29], [24, 31], [15, 27], [11, 21], [14, 16]]);
  oval("#30213e", 18, 22, 6, 5);
  oval("#30213e", 31, 22, 6, 5);
  shape("#af80a5", [[12, 16], [18, 16], [24, 22], [31, 17], [37, 16], [35, 20],
    [31, 20], [25, 25], [23, 25], [17, 20], [14, 20]]);
  rect("#f44e68", 16, 22, 5, 3);
  rect("#f44e68", 28, 22, 5, 3);
  rect("#ffacaa", 17, 22, 2);
  rect("#ffacaa", 29, 22, 2);
  shape("#dfa46d", [[22, 25], [27, 25], [25, 30]]);
  rect("#ab87ae", 19, 32, 3);
  rect("#ab87ae", 26, 32, 3);
  rect("#ab87ae", 23, 35, 3);
  rect("#ac7861", 18, 39, 4, 2);
  rect("#ac7861", 27, 39, 4, 2);
}

function letter(art) {
  const { rect, shape, oval } = art;
  oval("#f9b54a17", 24, 25, 20, 14);
  oval("#f9b54a22", 24, 25, 17, 11);
  rect("#5c3e3b", 9, 16, 30, 19);
  rect("#cf8545", 10, 15, 28, 18);
  rect("#f8c578", 11, 16, 26, 15);
  shape("#ffda86", [[11, 31], [23, 21], [25, 21], [37, 31]]);
  shape("#bd7847", [[10, 16], [38, 16], [26, 27], [22, 27]]);
  shape("#ffe6a0", [[11, 15], [37, 15], [25, 25], [23, 25]]);
  rect("#fff3bd", 12, 15, 23);
  rect("#a34e4b", 22, 23, 5, 5);
  rect("#f48c68", 23, 23, 3, 2);
  rect(gold, 13, 29, 6);
  glint(art, 9, 11, gold);
  glint(art, 39, 34, gold);
  rect("#e9ad61", 34, 10, 2);
}

function bell(art) {
  const { rect, shape, oval } = art;
  oval("#58ddbb25", 24, 26, 17, 16);
  oval(shadow, 24, 39, 12, 3);
  oval("#175451", 24, 11, 5, 5);
  oval("#65dabc", 24, 11, 3, 3);
  rect("#1f6e66", 23, 10, 3, 3);
  shape(ink, [[20, 13], [28, 13], [33, 17], [34, 28], [39, 33],
    [37, 37], [28, 38], [26, 41], [22, 41], [19, 38], [10, 37], [9, 33], [14, 28], [15, 18]]);
  oval("#d19760", 24, 36, 4, 4);
  shape("#2c9c8d", [[20, 14], [28, 14], [31, 18], [33, 29], [37, 33],
    [33, 35], [15, 35], [11, 33], [16, 28], [17, 18]]);
  shape("#66dac0", [[20, 15], [25, 15], [26, 20], [24, 29], [15, 31], [18, 21]]);
  rect(mint, 20, 18, 2, 7);
  rect("#23766f", 13, 33, 22, 3);
  rect("#82e3c6", 13, 32, 21);
  rect("#bbffdb", 18, 32, 7);
  glint(art, 36, 16, mint);
  rect("#65dabc", 9, 24, 2);
}

function mailbox(art) {
  const { rect, shape, oval } = art;
  oval(shadow, 25, 41, 19, 5);
  rect("#362b35", 19, 29, 10, 15);
  rect("#775545", 20, 32, 6, 10);
  rect("#a98160", 21, 33, 2, 8);
  shape(ink, [[7, 18], [12, 12], [31, 10], [38, 13], [42, 20],
    [42, 33], [37, 36], [12, 36], [6, 32]]);
  shape("#922f49", [[8, 19], [13, 14], [32, 12], [39, 16], [40, 21],
    [40, 32], [35, 34], [12, 34], [8, 31]]);
  shape("#e56c61", [[9, 19], [14, 14], [31, 12], [37, 15], [32, 20], [9, 22]]);
  rect("#ff9c79", 15, 15, 14);
  rect("#ab3b4c", 9, 22, 18, 9);
  shape("#ca4e53", [[34, 17], [37, 17], [39, 21], [39, 31], [29, 32], [29, 22]]);
  rect("#552b40", 30, 22, 8, 4);
  rect("#ffe2a0", 31, 23, 6, 2);
  rect("#f1a164", 32, 28, 4);
  rect("#632b43", 12, 31, 15, 2);
  rect("#622c42", 22, 7, 3, 16);
  rect("#e55659", 21, 7, 2, 14);
  rect("#ef6a62", 14, 6, 10, 5);
  rect("#ffab83", 15, 6, 8);
  rect(gold, 22, 21, 2, 2);
}

function heart({ rect, shape }) {
  const outline = [[8, 19], [11, 13], [17, 11], [24, 15], [31, 11], [37, 13],
    [40, 19], [38, 26], [24, 39], [10, 26]];
  shape(ink, outline);
  shape("#aa3d61", [[10, 19], [13, 14], [18, 13], [24, 17], [30, 13], [35, 14],
    [38, 19], [36, 25], [24, 36], [12, 25]]);
  shape("#ed6680", [[11, 19], [14, 15], [18, 14], [24, 18], [30, 14], [35, 15],
    [36, 21], [30, 26], [23, 29], [15, 24]]);
  rect("#ffc7ad", 14, 17, 5, 2);
  rect("#ffc7ad", 13, 19, 2, 2);
  rect("#fc8d9b", 29, 16, 4);
  rect("#d95070", 23, 31, 3, 2);
}

function moon(art) {
  const { rect, shape, oval } = art;
  oval("#b3ddba18", 22, 24, 17, 18);
  oval("#b3ddba25", 20, 24, 12, 15);
  const crescent = [[28, 8], [22, 11], [19, 17], [19, 23], [23, 29],
    [29, 32], [36, 31], [32, 36], [25, 39], [18, 38], [12, 34], [8, 28],
    [7, 21], [10, 14], [15, 10], [21, 8]];
  shape("#769b83", crescent);
  shape("#e0dca1", [[26, 9], [20, 12], [17, 18], [18, 25], [23, 31],
    [29, 34], [34, 33], [30, 36], [23, 37], [16, 35], [11, 29], [9, 22],
    [12, 15], [17, 11]]);
  rect("#fff1b8", 13, 16, 3, 4);
  rect("#fff1b8", 11, 21, 3, 5);
  rect("#bdbe90", 14, 29, 4, 2);
  rect("#bdbe90", 19, 33, 3);
  glint(art, 33, 17, mint);
  rect(gold, 28, 23, 1);
  rect(mint, 39, 25, 2);
}

function star(art) {
  const { rect, shape, oval } = art;
  oval("#ecc47e20", 24, 24, 17, 17);
  const points = [[24, 6], [28, 18], [39, 21], [30, 28], [32, 39], [24, 33],
    [15, 39], [17, 28], [8, 21], [20, 18]];
  shape("#a87447", points);
  shape("#f6bd64", [[24, 9], [27, 19], [37, 22], [29, 27], [30, 35], [24, 31],
    [17, 35], [19, 27], [11, 22], [21, 19]]);
  shape("#ffdc8e", [[24, 11], [26, 21], [34, 22], [27, 25], [24, 30],
    [21, 26], [14, 22], [22, 21]]);
  rect("#fff3bf", 23, 20, 3, 5);
  rect("#fff3bf", 21, 22, 7);
  glint(art, 37, 12, gold);
  rect("#d79a5b", 10, 32, 2);
}

function mist({ rect, shape, oval }) {
  oval("#86d0c017", 24, 26, 21, 10);
  oval("#97dfca1e", 21, 27, 17, 7);
  shape("#86cdbe2b", [[3, 28], [10, 25], [23, 25], [29, 22], [42, 22],
    [46, 24], [32, 24], [26, 28], [13, 28], [9, 30], [3, 30]]);
  shape("#83cbce39", [[7, 33], [17, 30], [30, 30], [35, 27], [44, 27],
    [41, 29], [36, 29], [31, 33], [16, 33], [10, 35]]);
  rect("#bbe8cf48", 12, 26, 10);
  rect("#bbe8cf51", 29, 23, 8);
  rect("#bbe8cf39", 18, 32, 11);
  rect("#78babe2e", 5, 21, 7);
  rect("#78babe2e", 36, 34, 8);
}

function mushroom({ rect, shape, oval }) {
  oval(shadow, 24, 39, 17, 5);
  oval("#a1f5cb18", 25, 27, 17, 14);
  shape("#415651", [[20, 25], [30, 25], [28, 34], [30, 39], [19, 39], [21, 33]]);
  shape("#bdd1a0", [[22, 26], [28, 26], [26, 34], [28, 37], [21, 37]]);
  shape("#173d3e", [[11, 25], [14, 18], [21, 13], [29, 13], [36, 18], [40, 25],
    [35, 30], [18, 30]]);
  shape("#4ea38d", [[12, 24], [16, 18], [22, 14], [29, 14], [35, 18], [38, 24],
    [33, 27], [18, 27]]);
  shape("#75c9a4", [[15, 23], [18, 18], [23, 15], [29, 15], [34, 19], [28, 22], [21, 23]]);
  rect("#bdf5bb", 21, 17, 3, 2);
  rect("#d2f6bd", 28, 19, 4, 2);
  rect(mint, 16, 22, 2);
  rect("#e4ecb0", 20, 27, 12);
  rect("#709b79", 24, 28, 1, 4);
  rect("#577b65", 13, 35, 4, 5);
  oval("#4b8b78", 14, 34, 5, 3);
  rect(mint, 12, 32, 3);
  rect("#8ac89f", 35, 33, 2);
  rect("#89ab76", 30, 38, 3);
}

export function makeArt() {
  const sprites = new Map();

  function add(key, draw, variant) {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    context.imageSmoothingEnabled = false;
    draw(pixels(context), variant);
    sprites.set(key, canvas);
  }

  for (let index = 0; index < 8; index += 1) add(`ground${index}`, ground, index);
  for (let index = 0; index < 3; index += 1) add(`tree${index}`, pine, index);
  for (let index = 0; index < 3; index += 1) add(`tree${index + 3}`, broadleaf, index);
  for (let index = 0; index < 4; index += 1) add(`rock${index}`, rock, index);
  for (let index = 0; index < 4; index += 1) add(`flower${index}`, bloom, index);
  add("fox", fox);
  add("owl", owl);
  add("letter", letter);
  add("bell", bell);
  add("house", mailbox);
  add("heart", heart);
  add("moon", moon);
  add("star", star);
  add("mist", mist);
  add("mushroom", mushroom);
  return sprites;
}
