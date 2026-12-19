function gameArt(k, roll = 5) {
  if (k === 11) return collectible(102);
  const ink = "#301e39",
    white = "#fff0bf",
    gold = "#ffca55",
    rose = "#ff6871",
    mint = "#86edbf";
  const r = (x, y, w, h, c = ink) =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" fill="' +
    c +
    '"/>';
  const path = (d, c) => '<path d="' + d + '" fill="' + c + '"/>';
  const block = (x, y, w, h, c) =>
    r(x, y, w, h) + r(x + 1, y + 1, w - 2, h - 2, c);
  let a = r(3, 18, 14, 1, "#43243955");
  if (k === 0) {
    a += block(1, 1, 18, 17, "#b17042") + r(2, 2, 16, 14, white);
    for (const i of [7, 12]) a += r(i, 2, 1, 14) + r(2, i - 1, 16, 1);
    for (const [x, y] of [
      [3, 3],
      [8, 8],
      [14, 12],
    ])
      a += path(
        "M" + x + " " + y + "h1v1h1v-1h1v1h-1v1h1v1h-1v-1h-1v1h-1v-1h1v-1h-1z",
        "#be393e",
      );
    a += block(13, 2, 4, 4, "#5bded2") + block(3, 11, 4, 4, "#5bded2");
  } else if (k === 1) {
    a +=
      block(3, 3, 14, 15, "#c09389") + r(4, 4, 12, 10, white) + r(4, 14, 12, 1);
    if (roll % 2) a += r(9, 8, 2, 2);
    if (roll >= 2) a += r(5, 5, 2, 2) + r(13, 11, 2, 2);
    if (roll >= 4) a += r(13, 5, 2, 2) + r(5, 11, 2, 2);
    if (roll === 6) a += r(5, 8, 2, 2) + r(13, 8, 2, 2);
  } else if (k === 2) {
    a +=
      block(2, 4, 11, 14, white) +
      r(4, 7, 6, 1, "#c19067") +
      r(4, 9, 5, 1, "#c19067");
    for (let i = 0; i < 10; i++)
      a +=
        r(8 + i, 3 + i, 2, 2) +
        r(17 - i, 3 + i, 2, 2) +
        r(8 + i, 3 + i, 1, 1, "#aec2e9") +
        r(18 - i, 3 + i, 1, 1, white);
    a +=
      block(7, 12, 6, 6, rose) +
      block(14, 12, 6, 6, rose) +
      r(9, 14, 2, 2) +
      r(16, 14, 2, 2);
  } else if (k === 3) {
    a +=
      r(9, 2, 5, 2) +
      r(9, 3, 2, 4) +
      r(7, 5, 6, 2) +
      r(4, 7, 12, 10) +
      r(2, 9, 16, 6) +
      r(6, 16, 8, 2) +
      r(5, 8, 10, 7, "#505276") +
      r(4, 10, 12, 3, "#505276") +
      r(6, 9, 3, 2, white) +
      r(6, 12, 8, 2, rose) +
      r(14, 0, 2, 6, gold) +
      r(12, 2, 6, 2, rose);
  } else if (k === 4) {
    a +=
      r(9, 1, 2, 17) +
      r(7, 5, 6, 10) +
      r(5, 7, 10, 6) +
      r(6, 8, 8, 4, white) +
      r(8, 6, 4, 3, rose) +
      r(6, 8, 8, 2, rose) +
      r(8, 12, 4, 2, rose) +
      r(9, 2, 2, 2, gold) +
      r(1, 16, 6, 1, mint) +
      r(13, 16, 6, 1, mint) +
      r(5, 18, 10, 1, "#77b9ee");
  } else if (k === 5) {
    a +=
      block(1, 6, 18, 9, "#d6426b") +
      block(4, 4, 12, 13, rose) +
      r(6, 5, 3, 11, white) +
      r(10, 5, 3, 11, gold) +
      r(5, 6, 9, 2, "#ffb2b1") +
      r(5, 14, 10, 2, "#ad3755");
  } else if (k === 6) {
    a +=
      block(4, 5, 12, 11, "#ab6544") +
      block(5, 3, 10, 8, "#ab6544") +
      r(5, 6, 10, 5, "#ab6544") +
      r(6, 7, 2, 2) +
      r(12, 7, 2, 2) +
      block(7, 10, 6, 4, rose) +
      r(2, 15, 16, 3) +
      r(1, 16, 18, 2) +
      r(3, 15, 14, 2, "#cf8b54") +
      r(5, 13, 2, 3, white) +
      r(13, 13, 2, 3, white);
  } else if (k === 7) {
    a +=
      r(9, 13, 2, 5) +
      r(11, 17, 2, 2) +
      r(6, 1, 8, 14) +
      r(4, 3, 12, 10) +
      r(3, 5, 14, 6) +
      r(5, 4, 10, 8, rose) +
      r(4, 5, 12, 6, rose) +
      r(7, 2, 6, 12, rose) +
      r(6, 5, 2, 4, white) +
      r(8, 4, 2, 2, white) +
      r(8, 14, 4, 2, "#c83c5e");
  } else if (k === 8) {
    a +=
      block(2, 2, 11, 14, "#7ab7ee") +
      block(7, 4, 11, 14, white) +
      r(9, 6, 7, 10, "#a265c9") +
      r(12, 8, 1, 6, gold) +
      r(10, 10, 5, 2, gold);
  } else if (k === 9) {
    a +=
      block(2, 7, 16, 10, "#68bd68") +
      block(3, 4, 6, 6, mint) +
      block(11, 4, 6, 6, mint) +
      r(4, 9, 12, 6, mint) +
      r(5, 6, 2, 2) +
      r(13, 6, 2, 2) +
      r(7, 11, 6, 1) +
      r(5, 13, 10, 3, white) +
      r(1, 16, 6, 2) +
      r(13, 16, 6, 2);
  } else {
    a +=
      r(4, 4, 12, 14) +
      r(2, 6, 16, 10) +
      r(1, 8, 18, 6) +
      r(8, 2, 3, 3) +
      r(10, 1, 4, 2) +
      r(5, 5, 10, 12, "#4bb86b") +
      r(3, 7, 14, 8, "#4bb86b") +
      r(2, 9, 16, 4, "#4bb86b");
    for (const x of [5, 9, 13])
      a +=
        r(x, 7, 2, 8, "#19644e") +
        r(x, 5, 1, 2, "#19644e") +
        r(x, 15, 1, 2, "#19644e");
    a += r(6, 6, 3, 2, "#daf69d");
  }
  if (k === 12)
    a +=
      r(4, 6, 9, 10, "#f7596e") +
      r(3, 8, 2, 6, "#ffaf89") +
      r(4, 6, 1, 10, white) +
      r(7, 8, 1, 2) +
      r(10, 12, 1, 2) +
      r(6, 13, 1, 2);
  return (
    '<svg class="toy gameArt" aria-hidden="true" viewBox="0 0 20 20" shape-rendering="crispEdges">' +
    a +
    "</svg>"
  );
}
