/** Opening drawings in the browser: PDFs with pdf.js, and pictures. Each page can draw any part of itself at any size. */
import type { PDFDocumentProxy } from "pdfjs-dist";
import { SnapIndex, segmentsOf } from "@/core/takeoff/snap";

export type RenderJob = { done: Promise<void>; cancel: () => void };
export type PageSource = {
  w: number;
  h: number;
  /** PDFs know their size on paper, so a printed scale (1:50) can be used. */
  paper: boolean;
  /** Draw onto `canvas`, with (x, y) of the page at its top left and `k` pixels for each unit. */
  render: (canvas: HTMLCanvasElement, x: number, y: number, k: number) => RenderJob;
  snaps: () => Promise<SnapIndex | null>;
};
export type Drawing = { pages: number; page: (n: number) => Promise<PageSource> };

const pdfjs = () => import("pdfjs-dist/legacy/build/pdf.mjs");
const ASSETS = "/pdfjs/";

export class DrawingError extends Error {}

async function openPdf(data: Uint8Array): Promise<Drawing> {
  const lib = await pdfjs();
  lib.GlobalWorkerOptions.workerSrc = `${ASSETS}pdf.worker.min.mjs?v=${lib.version}`;
  let pdf: PDFDocumentProxy;
  try {
    // No compiled code in the page: our security policy doesn't allow it, and pdf.js has plain versions of everything.
    pdf = await lib.getDocument({
      data,
      cMapUrl: `${ASSETS}cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${ASSETS}standard_fonts/`,
      wasmUrl: `${ASSETS}wasm/`,
      iccUrl: `${ASSETS}iccs/`,
      useWasm: false,
      isEvalSupported: false,
    } as Parameters<typeof lib.getDocument>[0]).promise;
  } catch (error) {
    if ((error as Error).name === "PasswordException") throw new DrawingError("This PDF has a password. Save a copy without one and add that.");
    throw new DrawingError("This PDF couldn't be opened. It may be damaged: ask for it to be exported again.");
  }
  const open = async (n: number): Promise<PageSource> => {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    let snaps: Promise<SnapIndex | null> | null = null;
    return {
      w: base.width,
      h: base.height,
      paper: true,
      render(canvas, x, y, k) {
        const task = page.render({ canvas, viewport: page.getViewport({ scale: k, offsetX: -x * k, offsetY: -y * k }), background: "#fff" });
        return { done: task.promise, cancel: () => task.cancel() };
      },
      snaps: () =>
        (snaps ??= page.getOperatorList().then(
          (list) => new SnapIndex(segmentsOf(list, lib.OPS, base.transform)),
          () => null,
        )),
    };
  };
  const pages = new Map<number, Promise<PageSource>>();
  return {
    pages: pdf.numPages,
    page: (n) => pages.get(n) ?? (pages.set(n, open(Math.min(Math.max(1, n), pdf.numPages))), pages.get(n)!),
  };
}

async function openPicture(blob: Blob): Promise<Drawing> {
  const bitmap = await createImageBitmap(blob).catch(() => {
    throw new DrawingError("This picture couldn't be opened. Try saving it as a JPEG.");
  });
  const source: PageSource = {
    w: bitmap.width,
    h: bitmap.height,
    paper: false,
    render(canvas, x, y, k) {
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, -x * k, -y * k, bitmap.width * k, bitmap.height * k);
      return { done: Promise.resolve(), cancel: () => {} };
    },
    snaps: async () => null,
  };
  return { pages: 1, page: async () => source };
}

const isPdf = (b: Uint8Array) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;
export async function openDrawing(blob: Blob): Promise<Drawing> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return isPdf(bytes) ? openPdf(bytes) : openPicture(blob);
}

/** Drawings already opened on this screen, by file. */
const opened = new Map<string, Promise<Drawing>>();
export function drawing(fileId: string): Promise<Drawing> {
  let d = opened.get(fileId);
  if (!d) {
    d = (async () => {
      const res = await fetch(`/app/takeoffs/files/${fileId}`).catch(() => null);
      if (!res) throw new DrawingError("No connection, so the drawing couldn't be loaded.");
      if (!res.ok) throw new DrawingError("The drawing couldn't be loaded. Reload the page to try again.");
      return openDrawing(await res.blob());
    })();
    opened.set(fileId, d);
    // Let another try start fresh.
    d.catch(() => opened.delete(fileId));
  }
  return d;
}
/** A file just added doesn't need downloading again. */
export const remember = (fileId: string, d: Drawing) => void opened.set(fileId, Promise.resolve(d));
