import type { ChartData } from "@/lib/chat-task";

export class CsvAnalysisError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CsvAnalysisError";
  }
}

export type CsvAnalysis = { findings: string[]; chart: ChartData | null };

function parseCsv(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  let afterQuote = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
        afterQuote = true;
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"' && field.length === 0 && !afterQuote) {
      quoted = true;
    } else if (character === ",") {
      record.push(field.trim());
      field = "";
      afterQuote = false;
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      record.push(field.trim());
      if (record.some((value) => value !== "")) records.push(record);
      record = [];
      field = "";
      afterQuote = false;
      if (records.length > 1_001)
        throw new CsvAnalysisError("CSV files may contain at most 1,000 data rows.");
    } else {
      if (afterQuote && character?.trim())
        throw new CsvAnalysisError("CSV contains characters after a quoted field.");
      field += character;
    }
  }

  if (quoted) throw new CsvAnalysisError("CSV contains an unterminated quoted field.");
  record.push(field.trim());
  if (record.some((value) => value !== "")) records.push(record);
  if (records.length < 2) throw new CsvAnalysisError("CSV must contain a header and at least one data row.");
  const columnCount = records[0]?.length ?? 0;
  if (records.some((row) => row.length !== columnCount))
    throw new CsvAnalysisError("CSV rows must contain the same number of columns.");
  if (columnCount > 30) throw new CsvAnalysisError("CSV files may contain at most 30 columns.");
  return records;
}

function formatNumber(value: number): string {
  return Number(value.toPrecision(5)).toString();
}

export function analyzeCsv(input: string): CsvAnalysis {
  const text = input.replace(/^\uFEFF/, "");
  const [headers, ...rows] = parseCsv(text);
  if (!headers || headers.some((header) => !header))
    throw new CsvAnalysisError("CSV column names cannot be empty.");

  const numericColumns = headers.flatMap((header, columnIndex) => {
    const values = rows.map((row) => row[columnIndex] ?? "");
    const numericValues = values.filter((value) => value !== "").map(Number);
    if (!numericValues.length || numericValues.some((value) => !Number.isFinite(value))) return [];
    const sum = numericValues.reduce((total, value) => total + value, 0);
    if (!Number.isFinite(sum)) throw new CsvAnalysisError("CSV numeric values exceed the supported range.");
    return [
      {
        header,
        columnIndex,
        values: numericValues,
        minimum: Math.min(...numericValues),
        maximum: Math.max(...numericValues),
        mean: sum / numericValues.length,
      },
    ];
  });

  const findings = [
    `${rows.length} data rows and ${headers.length} columns were read from the CSV.`,
    ...numericColumns.map(
      (column) =>
        `${column.header}: ${column.values.length} numeric values; minimum ${formatNumber(column.minimum)}, maximum ${formatNumber(column.maximum)}, mean ${formatNumber(column.mean)}.`,
    ),
  ];
  const chartColumn = numericColumns.find((column) => column.columnIndex > 0) ?? numericColumns[0];
  const chartRows = chartColumn
    ? rows.filter((row) => row[chartColumn.columnIndex] !== "").slice(0, 40)
    : [];
  const chart: ChartData | null = chartColumn
    ? {
        title: `${chartColumn.header} by ${headers[0] ?? "row"}`,
        labels: chartRows.map((row, index) => row[0] || `Row ${index + 1}`),
        values: chartRows.map((row) => Number(row[chartColumn.columnIndex])),
      }
    : null;

  return { findings, chart };
}
