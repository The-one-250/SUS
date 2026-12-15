import assert from "node:assert/strict";
import test from "node:test";
import { analyzeCsv } from "../src/ai/dataAnalysis.js";

test("CSV analysis computes numeric summaries and a bounded chart from actual rows", () => {
    const analysis = analyzeCsv(Buffer.from(
        'year,renewable_share,region\n2022,12.5,"North, coast"\n2023,15.5,South\n2024,18.5,East\n'
    ));

    assert.deepEqual(analysis.findings, [
        "3 data rows and 3 columns were read from the CSV.",
        "year: 3 numeric values; minimum 2022, maximum 2024, mean 2023.",
        "renewable_share: 3 numeric values; minimum 12.5, maximum 18.5, mean 15.5."
    ]);
    assert.deepEqual(analysis.chart, {
        title: "renewable_share by year",
        labels: ["2022", "2023", "2024"],
        values: [12.5, 15.5, 18.5]
    });
});

test("CSV analysis rejects malformed, ragged, and header-only files", () => {
    assert.throws(
        () => analyzeCsv(Buffer.from('a,b\n"unfinished,2')),
        { code: "INVALID_CSV" }
    );
    assert.throws(
        () => analyzeCsv(Buffer.from("a,b\n1,2\n3")),
        { code: "INVALID_CSV" }
    );
    assert.throws(
        () => analyzeCsv(Buffer.from("a,b\n")),
        { code: "INVALID_CSV" }
    );
});
