import PDFDocument from "pdfkit";
import type { Writable } from "node:stream";
import type { ProgressSummary } from "./progress.service";

const INK = "#2f3b45";
const MUTED = "#6b7782";
const ACCENT = "#7fa7c9";

/** Renders a calm one-page summary a parent can print or share without any account. */
export function writeSummaryPdf(summary: ProgressSummary, out: Writable) {
  const doc = new PDFDocument({
    size: "A4",
    margin: 56,
    info: { Title: `Progress summary for ${summary.child.name}` },
  });
  doc.pipe(out);

  doc.fillColor(INK).fontSize(24).text(`${summary.child.name}'s progress`);
  doc
    .moveDown(0.3)
    .fontSize(11)
    .fillColor(MUTED)
    .text(
      `Last ${summary.period.days} days, up to ${summary.period.to.toISOString().slice(0, 10)}`,
    );

  const stats: [string, number][] = [
    ["Words practised", summary.totals.cardsUsed],
    ["Routines started", summary.totals.routinesStarted],
    ["Routines finished", summary.totals.routinesCompleted],
    ["Days active", summary.totals.activeDays],
  ];
  doc.moveDown(1.5);
  stats.forEach(([label, value]) => {
    doc
      .fillColor(INK)
      .fontSize(13)
      .text(`${label}: `, { continued: true })
      .fillColor(ACCENT)
      .text(String(value));
  });

  doc
    .moveDown(1.5)
    .fillColor(INK)
    .fontSize(16)
    .text("Most used words")
    .moveDown(0.4);
  if (summary.topCards.length === 0)
    doc.fontSize(12).fillColor(MUTED).text("No words used in this period yet.");
  summary.topCards.forEach((card) =>
    doc.fontSize(13).fillColor(INK).text(`${card.text}  (${card.count})`),
  );

  doc
    .moveDown(1.5)
    .fillColor(INK)
    .fontSize(16)
    .text("Activity by day")
    .moveDown(0.6);
  const chartTop = doc.y;
  const chartHeight = 90;
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const slot = width / summary.daily.length;
  const peak = Math.max(1, ...summary.daily.map((d) => d.count));
  summary.daily.forEach((day, i) => {
    const height = (day.count / peak) * chartHeight;
    doc
      .rect(
        doc.page.margins.left + i * slot + slot * 0.15,
        chartTop + chartHeight - height,
        slot * 0.7,
        Math.max(height, 1),
      )
      .fill(day.count ? ACCENT : "#dfe5ea");
  });

  doc.end();
}
