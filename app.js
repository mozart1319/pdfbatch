(function () {
  "use strict";
  var PDFDocument = window.PDFLib.PDFDocument;
  var degrees = window.PDFLib.degrees;
  var rgb = window.PDFLib.rgb;

  var files = [];
  var selectedId = null;
  var seq = 1;

  var $ = function (id) { return document.getElementById(id); };
  var fileInput = $("fileInput"), dropZone = $("dropZone"), fileList = $("fileList");
  var emptyFiles = $("emptyFiles"), fileCount = $("fileCount");
  var pageList = $("pageList"), emptyPages = $("emptyPages");
  var selectedFileName = $("selectedFileName"), splitTarget = $("splitTarget");
  var statusBox = $("status"), errorBox = $("errorBox");
  var compressInput = $("compressInput");

  function setStatus(msg) { statusBox.textContent = msg || ""; }
  function setError(msg) { errorBox.textContent = msg || ""; if (msg) setStatus(""); }
  function fmtSize(n) {
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
    return (n / 1024 / 1024).toFixed(2) + " MB";
  }
  function baseName(name) {
    var b = (name || "document").replace(/\.pdf$/i, "").replace(/[^\w\-]+/g, "-").replace(/^-+|-+$/g, "");
    return b || "document";
  }
  function delay(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function getFile(id) {
    for (var i = 0; i < files.length; i++) if (files[i].id === id) return files[i];
    return null;
  }
  function getSelected() { return selectedId ? getFile(selectedId) : null; }

  async function loadDoc(bytes) {
    return PDFDocument.load(bytes.slice(0));
  }

  async function pageInfos(doc) {
    var pages = [];
    var count = doc.getPageCount();
    for (var i = 0; i < count; i++) {
      var p = doc.getPage(i);
      var rot = 0;
      try { rot = (p.getRotation().angle || 0) % 360; } catch (e) { rot = 0; }
      pages.push({ w: Math.round(p.getWidth()), h: Math.round(p.getHeight()), baseRot: rot, rot: 0, deleted: false });
    }
    return pages;
  }

  async function addBytes(name, arrayBuffer) {
    var bytes = new Uint8Array(arrayBuffer);
    var doc = await loadDoc(bytes);
    var entry = {
      id: seq++,
      name: name || "document.pdf",
      bytes: bytes,
      size: bytes.length,
      pages: await pageInfos(doc)
    };
    files.push(entry);
    if (!selectedId) selectedId = entry.id;
    return entry;
  }

  async function addFiles(listInput) {
    var list = Array.prototype.slice.call(listInput || []);
    setError("");
    var added = 0, lastError = "";
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") {
        lastError = "Skipped non-PDF file: " + f.name;
        continue;
      }
      try {
        await addBytes(f.name, await f.arrayBuffer());
        added++;
      } catch (e) {
        lastError = "Could not read " + f.name + ": " + (e && e.message ? e.message : e);
      }
    }
    render();
    if (added) setStatus("Added " + added + " file(s).");
    if (lastError) setError(lastError);
  }

  function workingIndexes(file) {
    var out = [];
    file.pages.forEach(function (_, i) { if (!file.pages[i].deleted) out.push(i); });
    return out;
  }

  function render() {
    var totalPages = 0;
    files.forEach(function (f) { totalPages += f.pages.length; });
    fileCount.textContent = files.length + (files.length === 1 ? " file" : " files") + " · " + totalPages + (totalPages === 1 ? " page" : " pages");
    emptyFiles.style.display = files.length ? "none" : "";
    fileList.innerHTML = "";
    files.forEach(function (f, idx) {
      var li = document.createElement("li");
      if (f.id === selectedId) li.className = "selected";
      var name = document.createElement("span"); name.className = "name"; name.textContent = f.name;
      var meta = document.createElement("span"); meta.className = "meta";
      meta.textContent = f.pages.length + (f.pages.length === 1 ? " page" : " pages") + " · " + fmtSize(f.size);
      var sp = document.createElement("span"); sp.className = "sp";
      li.appendChild(name); li.appendChild(meta); li.appendChild(sp);
      function btn(label, action, title) {
        var b = document.createElement("button");
        b.type = "button"; b.textContent = label; b.setAttribute("data-action", action);
        b.setAttribute("data-file-id", String(f.id)); b.title = title || label;
        return b;
      }
      li.appendChild(btn(f.id === selectedId ? "Selected" : "Pages", "select", "Show this file's pages"));
      var up = btn("Up", "up", "Move earlier in merge order"); if (idx === 0) up.disabled = true;
      var down = btn("Down", "down", "Move later in merge order"); if (idx === files.length - 1) down.disabled = true;
      li.appendChild(up); li.appendChild(down);
      li.appendChild(btn("Remove", "remove", "Remove this file"));
      fileList.appendChild(li);
    });
    renderPages();
  }

  function renderPages() {
    var f = getSelected();
    pageList.innerHTML = "";
    if (!f) {
      selectedFileName.textContent = "no file selected";
      splitTarget.textContent = "none selected";
      emptyPages.style.display = "";
      emptyPages.textContent = "No file selected.";
      return;
    }
    selectedFileName.textContent = f.name;
    splitTarget.textContent = f.name;
    emptyPages.style.display = f.pages.length ? "none" : "";
    if (!f.pages.length) emptyPages.textContent = "This PDF has no pages.";
    f.pages.forEach(function (p, i) {
      var card = document.createElement("div");
      card.className = "page" + (p.deleted ? " deleted" : "");
      card.setAttribute("data-page-index", String(i));
      var thumb = document.createElement("div"); thumb.className = "thumb";
      thumb.textContent = "Page " + (i + 1) + " · " + p.w + "×" + p.h;
      var num = document.createElement("div"); num.className = "pnum"; num.textContent = "Page " + (i + 1);
      var size = document.createElement("div"); size.className = "psize";
      size.textContent = p.w + " × " + p.h + " pt" + (p.rot ? " · rotated +" + p.rot + "°" : "") + (p.deleted ? " · deleted" : "");
      var row = document.createElement("div"); row.className = "prow";
      var rb = document.createElement("button"); rb.type = "button"; rb.textContent = "Rotate 90°";
      rb.setAttribute("data-action", "rotate"); rb.setAttribute("data-page-index", String(i));
      var db = document.createElement("button"); db.type = "button";
      db.textContent = p.deleted ? "Restore" : "Delete";
      db.setAttribute("data-action", p.deleted ? "restore" : "delete"); db.setAttribute("data-page-index", String(i));
      row.appendChild(rb); row.appendChild(db);
      card.appendChild(thumb); card.appendChild(num); card.appendChild(size); card.appendChild(row);
      pageList.appendChild(card);
    });
  }

  fileList.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("button[data-action]") : null;
    if (!b) return;
    var id = parseInt(b.getAttribute("data-file-id"), 10);
    var idx = -1;
    files.forEach(function (f, i) { if (f.id === id) idx = i; });
    if (idx < 0) return;
    var action = b.getAttribute("data-action");
    if (action === "select") { selectedId = id; }
    else if (action === "up" && idx > 0) { var t = files[idx - 1]; files[idx - 1] = files[idx]; files[idx] = t; }
    else if (action === "down" && idx < files.length - 1) { var t2 = files[idx + 1]; files[idx + 1] = files[idx]; files[idx] = t2; }
    else if (action === "remove") {
      files.splice(idx, 1);
      if (selectedId === id) selectedId = files.length ? files[0].id : null;
    }
    setError(""); render();
  });

  pageList.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("button[data-action]") : null;
    var f = getSelected();
    if (!b || !f) return;
    var i = parseInt(b.getAttribute("data-page-index"), 10);
    var p = f.pages[i];
    if (!p) return;
    var a = b.getAttribute("data-action");
    if (a === "rotate") { p.rot = (p.rot + 90) % 360; }
    else if (a === "delete") { p.deleted = true; }
    else if (a === "restore") { p.deleted = false; }
    setError(""); renderPages();
    setStatus("Page " + (i + 1) + " updated.");
  });

  function parsePageList(str, max) {
    var out = [], seen = {};
    var tokens = String(str || "").split(",");
    for (var t = 0; t < tokens.length; t++) {
      var tok = tokens[t].trim();
      if (!tok) continue;
      var m = tok.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
      if (!m) throw new Error("Invalid page entry: " + tok + ". Use e.g. 1-3,5.");
      var a = parseInt(m[1], 10);
      var b = m[2] ? parseInt(m[2], 10) : a;
      if (a > b) throw new Error("Invalid range " + tok + ": start is after end.");
      if (a < 1 || b > max) throw new Error("Page " + (a < 1 ? a : b) + " is outside 1-" + max + ".");
      for (var p = a; p <= b; p++) {
        if (!seen[p]) { seen[p] = true; out.push(p); }
      }
    }
    if (!out.length) throw new Error("Enter at least one page, e.g. 1-2,4.");
    return out;
  }

  async function buildPdf(entries, compress) {
    var out = await PDFDocument.create();
    var cache = {};
    for (var i = 0; i < entries.length; i++) {
      var en = entries[i];
      var src = cache[en.file.id];
      if (!src) { src = await loadDoc(en.file.bytes); cache[en.file.id] = src; }
      var copied = await out.copyPages(src, [en.index]);
      var page = copied[0];
      var total = ((en.file.pages[en.index].baseRot || 0) + (en.file.pages[en.index].rot || 0)) % 360;
      page.setRotation(degrees(total));
      out.addPage(page);
    }
    var bytes = await out.save({ useObjectStreams: !!compress });
    return bytes;
  }

  function download(bytes, filename) {
    var blob = new Blob([bytes], { type: "application/pdf" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    return filename;
  }

  function entriesForPages(file, pageNumbers) {
    var entries = [], skipped = [];
    pageNumbers.forEach(function (pn) {
      var idx = pn - 1;
      if (file.pages[idx].deleted) skipped.push(pn);
      else entries.push({ file: file, index: idx });
    });
    return { entries: entries, skipped: skipped };
  }

  function workingEntries(file) {
    return workingIndexes(file).map(function (i) { return { file: file, index: i }; });
  }

  async function doMerge() {
    setError(""); setStatus("");
    if (!files.length) { setError("Add at least one PDF first."); return; }
    var entries = [];
    files.forEach(function (f) { entries = entries.concat(workingEntries(f)); });
    if (!entries.length) { setError("All pages are deleted. Restore a page, then merge."); return; }
    try {
      var compress = compressInput.checked;
      var bytes = await buildPdf(entries, compress);
      var name = files.length === 1 ? baseName(files[0].name) + "-merged.pdf" : "pdfbatch-merged.pdf";
      download(bytes, name);
      setStatus("Merged " + entries.length + " page(s) from " + files.length + " file(s) -> " + name + " (" + fmtSize(bytes.length) + ")" + (compress ? " · basic compression on" : ""));
    } catch (e) { setError("Merge failed: " + (e && e.message ? e.message : e)); }
  }

  async function doSplit() {
    setError(""); setStatus("");
    var f = getSelected();
    if (!f) { setError("Select a file first (click Pages on a file)."); return; }
    var mode = $("splitMode").value;
    var compress = compressInput.checked;
    try {
      if (mode === "range") {
        var nums = parsePageList($("splitRange").value, f.pages.length);
        var r = entriesForPages(f, nums);
        if (!r.entries.length) { setError("Those pages are deleted. Restore them first."); return; }
        var bytes = await buildPdf(r.entries, compress);
        var name = baseName(f.name) + "-range.pdf";
        download(bytes, name);
        setStatus("Split pages " + nums.join(",") + " -> " + name + " (" + fmtSize(bytes.length) + ")" + (r.skipped.length ? " · skipped deleted: " + r.skipped.join(",") : ""));
        return;
      }
      var n = mode === "each" ? 1 : parseInt($("splitN").value, 10);
      if (!n || n < 1) { setError("Every N must be at least 1."); return; }
      var all = workingEntries(f);
      if (!all.length) { setError("All pages are deleted. Restore a page first."); return; }
      var labels = [];
      for (var i = 0, part = 1; i < all.length; i += n, part++) {
        var chunk = all.slice(i, i + n);
        var bts = await buildPdf(chunk, compress);
        var fn = baseName(f.name) + "-part" + String(part).padStart(2, "0") + ".pdf";
        download(bts, fn);
        labels.push(fn);
        await delay(300);
      }
      setStatus("Split " + f.name + " -> " + labels.join(", "));
    } catch (e) { setError("Split failed: " + (e && e.message ? e.message : e)); }
  }

  async function doExtract() {
    setError(""); setStatus("");
    var f = getSelected();
    if (!f) { setError("Select a file first (click Pages on a file)."); return; }
    try {
      var nums = parsePageList($("extractInput").value, f.pages.length);
      var r = entriesForPages(f, nums);
      if (!r.entries.length) { setError("Those pages are deleted. Restore them first."); return; }
      var bytes = await buildPdf(r.entries, compressInput.checked);
      var name = baseName(f.name) + "-extracted.pdf";
      download(bytes, name);
      setStatus("Extracted pages " + nums.join(",") + " -> " + name + " (" + fmtSize(bytes.length) + ")" + (r.skipped.length ? " · skipped deleted: " + r.skipped.join(",") : ""));
    } catch (e) { setError("Extract failed: " + (e && e.message ? e.message : e)); }
  }

  async function makeSample(name, specs) {
    var doc = await PDFDocument.create();
    var font = await doc.embedFont(window.PDFLib.StandardFonts.Helvetica);
    specs.forEach(function (s) {
      var p = doc.addPage([s[0], s[1]]);
      p.drawText(s[2], { x: 24, y: s[1] - 48, size: 18, font: font, color: rgb(0.09, 0.2, 0.31) });
      p.drawText("PDFBatch sample - offline", { x: 24, y: s[1] - 76, size: 11, font: font, color: rgb(0.4, 0.45, 0.5) });
    });
    var bytes = await doc.save();
    return addBytes(name, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  }

  async function loadSamples() {
    setError(""); setStatus("");
    try {
      await makeSample("sample-a.pdf", [[300, 300, "Sample A - page 1"], [400, 400, "Sample A - page 2"], [500, 500, "Sample A - page 3"]]);
      await makeSample("sample-b.pdf", [[350, 350, "Sample B - page 1"], [450, 450, "Sample B - page 2"]]);
      render();
      setStatus("Sample PDFs loaded. Try rotating a page, then merge, split or extract.");
    } catch (e) { setError("Could not load samples: " + (e && e.message ? e.message : e)); }
  }

  fileInput.addEventListener("change", function () {
    var chosen = Array.prototype.slice.call(fileInput.files || []);
    fileInput.value = "";
    addFiles(chosen);
  });
  ["dragenter", "dragover"].forEach(function (ev) {
    dropZone.addEventListener(ev, function (e) { e.preventDefault(); dropZone.classList.add("drag"); });
  });
  ["dragleave", "drop"].forEach(function (ev) {
    dropZone.addEventListener(ev, function (e) { e.preventDefault(); dropZone.classList.remove("drag"); });
  });
  dropZone.addEventListener("drop", function (e) {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  });
  dropZone.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); }
  });
  $("sampleBtn").addEventListener("click", loadSamples);
  $("clearBtn").addEventListener("click", function () {
    files = []; selectedId = null; setError(""); setStatus("Cleared."); render();
  });
  $("mergeBtn").addEventListener("click", doMerge);
  $("splitBtn").addEventListener("click", doSplit);
  $("extractBtn").addEventListener("click", doExtract);

  render();

  if ("serviceWorker" in navigator && /^https?:$/.test(window.location.protocol)) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
