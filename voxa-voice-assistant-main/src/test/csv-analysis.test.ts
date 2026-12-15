import { describe, expect, it } from "vitest";
import { analyzeCsv, CsvAnalysisError } from "@/lib/csv-analysis";

describe("CSV analysis", () => {
  it("computes numeric summaries and a bounded chart from actual rows", () => {
    const analysis = analyzeCsv(
      'year,renewable_share,region\n2022,12.5,"North, coast"\n2023,15.5,South\n2024,18.5,East\n',
    );

    expect(analysis.findings).toEqual([
      "3 data rows and 3 columns were read from the CSV.",
      "year: 3 numeric values; minimum 2022, maximum 2024, mean 2023.",
      "renewable_share: 3 numeric values; minimum 12.5, maximum 18.5, mean 15.5.",
    ]);
    expect(analysis.chart).toEqual({
      title: "renewable_share by year",
      labels: ["2022", "2023", "2024"],
      values: [12.5, 15.5, 18.5],
    });
  });

  it("rejects malformed, ragged, and header-only files", () => {
    expect(() => analyzeCsv('a,b\n"unfinished,2')).toThrow(CsvAnalysisError);
    expect(() => analyzeCsv("a,b\n1,2\n3")).toThrow("CSV rows must contain the same number of columns.");
    expect(() => analyzeCsv("a,b\n")).toThrow("CSV must contain a header and at least one data row.");
  });

  it("limits charts to the first 40 data rows", () => {
    const csv = `name,value\n${Array.from({ length: 45 }, (_, index) => `row-${index + 1},${index + 1}`).join("\n")}`;
    expect(analyzeCsv(csv).chart?.values).toHaveLength(40);
  });
});
