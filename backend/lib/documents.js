'use strict';
/*
 * Turn an uploaded file into text, as robustly as possible:
 *
 *   1. Document AI (OCR) when configured – handles scans, faxes, photos.
 *      Large PDFs are split into chunks under the online page limit.
 *   2. PDF text layer via pdf-parse (works offline / without Document AI).
 *   3. Whichever of (1) and (2) produced more real text wins.
 *
 * Returns { text, source: 'docai'|'pdf-text'|'plain'|'', pages, warning }.
 */

const ALLOWED_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/tiff', 'image/gif', 'image/bmp', 'image/webp', 'text/plain']);

let pdfParse = null;
try { pdfParse = require('pdf-parse'); } catch (_) { /* optional */ }
let PDFDocument = null;
try { ({ PDFDocument } = require('pdf-lib')); } catch (_) { /* optional */ }

function isMimeAllowed(mime, name = '') {
  if (ALLOWED_MIME.has(String(mime || '').toLowerCase())) return true;
  return /\.(pdf|png|jpe?g|tiff?|gif|bmp|webp|txt)$/i.test(name);
}

function looksLikeRealText(text) {
  if (!text) return false;
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length < 40) return false;
  const letters = (t.match(/[A-Za-zÀ-ÿ]/g) || []).length;
  return letters / t.length > 0.5;
}

async function pdfTextLayer(buffer) {
  if (!pdfParse) return { text: '', pages: 0 };
  try {
    const data = await pdfParse(buffer);
    return { text: data.text || '', pages: data.numpages || 0 };
  } catch (e) {
    return { text: '', pages: 0, error: e.message };
  }
}

async function splitPdf(buffer, maxPages) {
  if (!PDFDocument) return [buffer];
  const src = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const n = src.getPageCount();
  if (n <= maxPages) return [buffer];
  const chunks = [];
  for (let start = 0; start < n; start += maxPages) {
    const doc = await PDFDocument.create();
    const idx = [];
    for (let i = start; i < Math.min(n, start + maxPages); i++) idx.push(i);
    const pages = await doc.copyPages(src, idx);
    pages.forEach(p => doc.addPage(p));
    chunks.push(Buffer.from(await doc.save()));
  }
  return chunks;
}

/**
 * @param {Buffer} buffer
 * @param {string} mime
 * @param {string} name
 * @param {{ docai?: { client, name: string, maxPages?: number }, allowDocAi?: boolean }} opts
 */
async function getDocumentText(buffer, mime, name, opts = {}) {
  const out = { text: '', source: '', pages: 0, warning: '' };
  if (!isMimeAllowed(mime, name)) {
    out.warning = `Unsupported file type (${mime || 'unknown'}). Please upload a PDF, PNG, JPEG or TIFF.`;
    return out;
  }
  if (mime === 'text/plain' || /\.txt$/i.test(name)) {
    out.text = buffer.toString('utf8'); out.source = 'plain'; return out;
  }
  const isPdf = mime === 'application/pdf' || /\.pdf$/i.test(name);

  // 1. PDF text layer
  let layer = { text: '', pages: 0 };
  if (isPdf) {
    layer = await pdfTextLayer(buffer);
    out.pages = layer.pages;
  }

  // 2. Document AI (client library, or REST with an access token for local checks)
  let ocrText = '';
  const docai = opts.docai;
  if (docai && (docai.client || docai.accessToken) && docai.name && opts.allowDocAi !== false) {
    try {
      const maxPages = docai.maxPages || 15;
      const parts = isPdf ? await splitPdf(buffer, maxPages) : [buffer];
      const texts = [];
      for (const part of parts) {
        const request = {
          name: docai.name,
          rawDocument: { content: part.toString('base64'), mimeType: isPdf ? 'application/pdf' : mime },
          skipHumanReview: true
        };
        let document;
        if (docai.client) {
          const [result] = await docai.client.processDocument(request);
          document = result.document;
        } else {
          const location = /locations\/([^/]+)/.exec(docai.name)[1];
          const res = await fetch(`https://${location}-documentai.googleapis.com/v1/${docai.name}:process`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${docai.accessToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ rawDocument: request.rawDocument, skipHumanReview: true })
          });
          if (!res.ok) throw new Error(`Document AI HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
          document = (await res.json()).document;
        }
        texts.push((document && document.text) || '');
      }
      ocrText = texts.join('\n\n');
      if (isPdf && parts.length > 1) out.warning = `Large document processed in ${parts.length} parts.`;
    } catch (e) {
      out.warning = `OCR failed (${e.message}).`;
    }
  }

  const layerOk = looksLikeRealText(layer.text);
  const ocrOk = looksLikeRealText(ocrText);
  if (ocrOk && (!layerOk || ocrText.length >= layer.text.length * 0.8)) { out.text = ocrText; out.source = 'docai'; }
  else if (layerOk) { out.text = layer.text; out.source = 'pdf-text'; }
  else if (ocrText) { out.text = ocrText; out.source = 'docai'; }

  if (!out.text.trim()) {
    if (!docai || !docai.client) out.warning = isPdf ? 'This PDF appears to be a scanned image and OCR is not configured; the report could not be read.' : 'Image OCR is not configured; the report could not be read.';
    else if (!out.warning) out.warning = 'No readable text was found in this document.';
  }
  return out;
}

module.exports = { getDocumentText, isMimeAllowed, splitPdf, looksLikeRealText, ALLOWED_MIME };
