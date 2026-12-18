import type { RequestHandler } from "express";
import { z } from "zod";
import { currentUser } from "../../middleware/auth";
import * as progress from "./progress.service";
import { writeSummaryPdf } from "./summaryPdf";

const batchSchema = z.object({ events: z.array(z.unknown()).min(1).max(100) });
const summaryQuery = z.object({ days: z.coerce.number().int().min(1).max(90).default(7) });
const childParam = z.object({ childId: z.uuid() });

export const recordProgress: RequestHandler = async (req, res) => {
  const { childId } = childParam.parse(req.params);
  const { events } = batchSchema.parse(req.body);
  res
    .status(202)
    .json(await progress.recordEvents(currentUser(req).id, childId, events));
};
export const getProgressSummary: RequestHandler = async (req, res) => {
  const { childId } = childParam.parse(req.params);
  const { days } = summaryQuery.parse(req.query);
  res.json({
    summary: await progress.buildSummary(
      currentUser(req).id,
      childId,
      days,
    ),
  });
};
export const downloadProgressSummary: RequestHandler = async (req, res) => {
  const { childId } = childParam.parse(req.params);
  const { days } = summaryQuery.parse(req.query);
  const summary = await progress.buildSummary(
    currentUser(req).id,
    childId,
    days,
  );
  res
    .type("application/pdf")
    .attachment(`progress-${summary.period.to.toISOString().slice(0, 10)}.pdf`);
  writeSummaryPdf(summary, res);
};
