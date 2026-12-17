import mammoth from "mammoth";
import * as XLSX from "xlsx";
import { AppError } from "../errors.js";
import { analyzeCsv } from "./dataAnalysis.js";

const DOCX_TEXT_LIMIT = 256 * 1024;

async function extractDocxText(buffer) {
    let result;
    try {
        result = await mammoth.extractRawText({ buffer });
    } catch {
        throw new AppError(
            422,
            "DOCUMENT_PARSE_FAILED",
            "The DOCX file could not be read. Make sure it is a valid Word document."
        );
    }
    const text = result.value.trim();
    if (!text) {
        throw new AppError(422, "DOCUMENT_EMPTY", "The DOCX file contains no readable text.");
    }
    if (Buffer.byteLength(text, "utf8") > DOCX_TEXT_LIMIT) {
        throw new AppError(
            413,
            "DOCUMENT_TOO_LARGE",
            "The DOCX text content must be 256 KiB or smaller once extracted."
        );
    }
    return text;
}

function extractXlsxText(buffer) {
    let workbook;
    try {
        workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
    } catch {
        throw new AppError(
            422,
            "DOCUMENT_PARSE_FAILED",
            "The XLSX file could not be read. Make sure it is a valid Excel workbook."
        );
    }
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
        throw new AppError(422, "DOCUMENT_EMPTY", "The XLSX workbook has no readable sheets.");
    }
    const csv = XLSX.utils.sheet_to_csv(workbook.Sheets[firstSheetName], { blankrows: false });
    if (!csv.trim()) {
        throw new AppError(422, "DOCUMENT_EMPTY", "The first XLSX sheet contains no readable data.");
    }
    if (Buffer.byteLength(csv, "utf8") > 256 * 1024) {
        throw new AppError(
            413,
            "DOCUMENT_TOO_LARGE",
            "The XLSX content must be 256 KiB or smaller once converted."
        );
    }
    return csv;
}

export async function extractDocument(file) {
    if (file.mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
        const text = await extractDocxText(file.buffer);
        return { kind: "text", mimeType: "text/plain", text, formatLabel: "DOCX" };
    }
    if (
        file.mimetype === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
        file.mimetype === "application/vnd.ms-excel"
    ) {
        const csv = extractXlsxText(file.buffer);
        return { kind: "spreadsheet", mimeType: "text/csv", text: csv, formatLabel: "XLSX" };
    }
    return { kind: "inline", mimeType: file.mimetype };
}

export function summarizeSpreadsheet(buffer, formatLabel) {
    const analysis = analyzeCsv(buffer);
    return {
        ...analysis,
        findings: [
            `Read from the attached ${formatLabel} sheet.`,
            ...analysis.findings
        ]
    };
}
