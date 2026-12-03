
const SEARCH = (function () {
  const SOLID = 2;          

  
  function norm(q) {
    return (q || "").toLowerCase().replace(/[^0-9a-z]/g, "");
  }
  
  function blur(s) {
    return s.replace(/zh/g, "z").replace(/ch/g, "c").replace(/sh/g, "s")
            .replace(/ang/g, "an").replace(/eng/g, "en").replace(/ing/g, "in");
  }
  
  function near1(a, b) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    let i = 0, j = 0, slack = 1;
    while (i < la && j < lb) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (!slack--) return false;
      if (la > lb) i++;
      else if (lb > la) j++;
      else { i++; j++; }
    }
    return (la - i) + (lb - j) <= slack;
  }

  
  function pinyin(keys, q) {
    if (!keys) return -1;
    q = norm(q);
    
    if (q.length < 2) return -1;
    const toks = keys.split(" ");
    if (toks.indexOf(q) >= 0) return 0;
    for (const t of toks) if (t.startsWith(q)) return 1;
    if (keys.indexOf(q) >= 0) return 2;
    const bq = blur(q);
    for (const t of toks) if (blur(t).indexOf(bq) >= 0) return 3;
    if (q.length >= 6)
      for (const t of toks) if (near1(blur(t), bq)) return 4;
    return -1;
  }

  
  function batch(keysList, q) {
    const raw = keysList.map(function (k) { return pinyin(k, q); });
    let best = 99;
    for (const s of raw) if (s >= 0 && s < best) best = s;
    if (best > SOLID) return raw;
    return raw.map(function (s) { return s > SOLID ? -1 : s; });
  }

  return { norm: norm, blur: blur, near1: near1, pinyin: pinyin, batch: batch,
           SOLID: SOLID };
})();
