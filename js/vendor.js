// Loads the bundled libraries (SheetJS, jsPDF + AutoTable, html2canvas) on first use.
// - one shared promise per file, so a second tap while a file is still downloading waits for it
//   instead of running before the library exists;
// - the build number is added to every URL, so a phone never keeps an old or broken cached copy;
// - after loading, the AutoTable plugin is checked and attached to jsPDF if the browser did not
//   attach it by itself (the cause of "pdf.autoTable is not a function").
import { BUILD } from './data.js?v=20261219.1549';

const LOADING = new Map();
export function loadScript(src) {
  const url = `${src}?v=${BUILD}`;
  if (LOADING.has(url)) return LOADING.get(url);
  const p = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = url; s.async = false;
    s.onload = () => res();
    s.onerror = () => { LOADING.delete(url); s.remove(); rej(new Error('could not load ' + src + ' — check the connection and try again')); };
    document.head.appendChild(s);
  });
  LOADING.set(url, p);
  return p;
}

export async function loadXlsx() {
  await loadScript('vendor/xlsx.mini.min.js');
  if (!window.XLSX?.utils) throw new Error('the Excel library did not load — reload the page and try again');
  return window.XLSX;
}

const hasAT = () => typeof window.jspdf?.jsPDF?.API?.autoTable === 'function';
/** jsPDF with the AutoTable plugin attached. */
export async function loadPdf({ table = true } = {}) {
  await loadScript('vendor/jspdf.umd.min.js');
  if (!window.jspdf?.jsPDF) throw new Error('the PDF library did not load — reload the page and try again');
  if (!table) return window.jspdf;
  await loadScript('vendor/jspdf.plugin.autotable.min.js');
  if (!hasAT() && typeof window.applyPlugin === 'function') { try { window.applyPlugin(window.jspdf.jsPDF); } catch { } }
  if (!hasAT()) {   // one more try with a fresh copy of the plugin
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = `vendor/jspdf.plugin.autotable.min.js?r=${Date.now()}`; s.onload = res; s.onerror = rej; document.head.appendChild(s); }).catch(() => {});
    if (!hasAT() && typeof window.applyPlugin === 'function') { try { window.applyPlugin(window.jspdf.jsPDF); } catch { } }
  }
  if (!hasAT()) throw new Error('the PDF table module did not load — reload the page and try again');
  return window.jspdf;
}
/** Draw a table: works whichever way the plugin was attached. */
export function autoTable(pdf, opts) {
  if (typeof pdf.autoTable === 'function') return pdf.autoTable(opts);
  return window.jspdf.jsPDF.API.autoTable.call(pdf, opts);
}

export async function loadCanvas() {
  await loadScript('vendor/html2canvas.min.js');
  if (typeof window.html2canvas !== 'function') throw new Error('the image library did not load — reload the page and try again');
  return window.html2canvas;
}
