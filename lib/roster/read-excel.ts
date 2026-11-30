import { unzipSync } from "fflate";
import { DOMParser } from "@xmldom/xmldom";

const decoder = new TextDecoder("utf-8");
const MAX_INFLATED_BYTES = 16_000_000;
const MAX_ROWS = 100;
const MAX_SHEETS = 3;
const MAX_COLS = 18;

export type ExcelSheet = { sheet: string; rows: string[][] };
export type ExcelRoster = { sheets: ExcelSheet[]; truncated: boolean };

function zipEntriesAreSafe(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return false;
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  if (!count || count > 3000) return false;
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) return false;
    const flags = view.getUint16(offset + 8, true);
    if ((flags & 1) !== 0) return false; // Encrypted workbooks are not supported.
    const expanded = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const next = offset + 46 + nameLength + extraLength + commentLength;
    if (next > bytes.length || expanded === 0xffffffff) return false;
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if (/^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/i.test(name)) {
      total += expanded;
      if (expanded > MAX_INFLATED_BYTES || total > MAX_INFLATED_BYTES) return false;
    }
    offset = next;
  }
  return true;
}

function xmlDocument(input: Uint8Array) {
  const xml = decoder.decode(input);
  // Reject DTDs/entities rather than expanding user-supplied XML directives.
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("Die Excel-Datei enthält nicht unterstützte XML-Inhalte.");
  return new DOMParser({ errorHandler: { warning: () => {}, error: () => {}, fatalError: () => {} } }).parseFromString(xml, "text/xml");
}

function textFrom(node: Element): string {
  const parts: string[] = [];
  const texts = node.getElementsByTagName("t");
  for (let i = 0; i < texts.length; i++) parts.push(texts.item(i)?.textContent ?? "");
  return parts.join("");
}

function columnIndex(ref: string): number {
  const letters = ref.match(/^[A-Z]+/i)?.[0].toUpperCase() ?? "";
  let column = 0;
  for (const char of letters) column = column * 26 + char.charCodeAt(0) - 64;
  return column - 1;
}

export function readExcelRoster(buffer: Uint8Array): ExcelRoster {
  if (buffer.length < 100 || !zipEntriesAreSafe(buffer)) {
    throw new Error("Ungültige, geschützte oder zu große Excel-Datei.");
  }
  const files = unzipSync(buffer, {
    filter: file => /^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/i.test(file.name),
  });
  const sharedContent = Object.entries(files).find(([name]) => name.toLowerCase() === "xl/sharedstrings.xml")?.[1];
  const shared: string[] = [];
  if (sharedContent) {
    const doc = xmlDocument(sharedContent);
    const strings = doc.getElementsByTagName("si");
    if (strings.length > 20000) throw new Error("Excel-Datei enthält zu viele Texte.");
    for (let i = 0; i < strings.length; i++) shared.push(textFrom(strings.item(i)!));
  }
  const worksheetFiles = Object.entries(files)
    .filter(([name]) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(name))
    .sort(([a],[b]) => Number(a.match(/sheet(\d+)/i)?.[1]) - Number(b.match(/sheet(\d+)/i)?.[1]));
  if (!worksheetFiles.length) throw new Error("Keine Excel-Tabelle gefunden.");
  const sheets: ExcelSheet[] = [];
  let truncated = worksheetFiles.length > MAX_SHEETS;
  for (const [name, content] of worksheetFiles.slice(0, MAX_SHEETS)) {
    const doc = xmlDocument(content);
    const nodes = doc.getElementsByTagName("row");
    const rows: string[][] = [];
    for (let ri = 0; ri < nodes.length; ri++) {
      const row = nodes.item(ri)!;
      const cells = row.getElementsByTagName("c");
      const values = Array<string>(MAX_COLS).fill("");
      for (let ci = 0; ci < cells.length; ci++) {
        const cell = cells.item(ci)!;
        const col = columnIndex(cell.getAttribute("r") || "");
        if (col < 0 || col >= MAX_COLS) continue;
        const type = cell.getAttribute("t");
        const raw = cell.getElementsByTagName("v").item(0)?.textContent ?? "";
        const value = type === "s" ? shared[Number(raw)] ?? "" :
          type === "inlineStr" ? textFrom(cell) : raw;
        values[col] = value.trim().slice(0, 180);
      }
      while (values.length && !values[values.length - 1]) values.pop();
      if (values.some(Boolean)) rows.push(values);
      if (rows.length >= MAX_ROWS) { truncated = ri < nodes.length - 1; break; }
    }
    if (rows.length) sheets.push({sheet: name.split("/").pop() || name, rows});
  }
  if (!sheets.length) throw new Error("Die Excel-Datei enthält keine lesbaren Einträge.");
  return { sheets, truncated };
}
