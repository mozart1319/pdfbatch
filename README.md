# PDFBatch — Offline PDF Merge & Split

Offline PDF tool for one narrow job: add several PDFs, put them in order, merge them, and split or extract pages — rotate and delete pages first if you need to. Everything runs on your device; files are never uploaded.

**Price: USD 6.99 one-time purchase** (Microsoft Store listing). No subscription, no in-app purchases, no account, no ads.

## What it does

- Drag & drop or pick multiple PDFs; reorder files with Up/Down to set merge order
- Merge all files into one PDF, applying per-page rotations and deletions
- Split one PDF three ways: by page range/list (e.g. `1-2,4`), every N pages, or each page separate
- Extract pages (e.g. `2,4-5`) into a new PDF
- Rotate any page by 90° steps; delete or restore pages before export
- Optional basic compression (object streams) on export
- Works offline after first load (service worker). Nothing leaves the device.

Deliberately narrow: a merge/split tool, not a full editor. No OCR, no text editing, no signing, no AI features.

## Local run

Serve this folder with any static server, for example:

```bash
python3 -m http.server 8765
```

then open <http://127.0.0.1:8765/>.

## Privacy

See [PRIVACY.md](PRIVACY.md). No account, no analytics, no tracking, no uploads. Files are processed in memory only.

## Credits

Bundled library (offline copy in `assets/vendor/`): pdf-lib 1.17.1 (MIT). See `assets/vendor/LICENSE-pdf-lib.txt`.

USD 6.99 is the planned Microsoft Store one-time purchase price for PDFBatch.
