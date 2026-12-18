import type { RequestHandler } from "express";
import { z } from "zod";
import { AgeBand } from "../../generated/prisma/client";
import { idParam } from "../../lib/schemas";
import { currentUser } from "../../middleware/auth";
import * as children from "./children.service";

const childSchema = z.object({
  name: z.string().trim().min(1, "Enter a first name or nickname.").max(40),
  ageBand: z.enum(AgeBand),
});
export const listChildrenController: RequestHandler = async (req, res) =>
  res.json({ children: await children.listChildren(currentUser(req).id) });
export const createChildController: RequestHandler = async (req, res) =>
  res
    .status(201)
    .json({
      child: await children.createChild(
        currentUser(req).id,
        childSchema.parse(req.body),
      ),
    });
export const getChildController: RequestHandler = async (req, res) =>
  res.json({
    child: await children.getChild(
      currentUser(req).id,
      idParam.parse(req.params).id,
    ),
  });
export const updateChildController: RequestHandler = async (req, res) =>
  res.json({
    child: await children.updateChild(
      currentUser(req).id,
      idParam.parse(req.params).id,
      childSchema.partial().parse(req.body),
    ),
  });
export const deleteChildController: RequestHandler = async (req, res) => {
  await children.deleteChild(currentUser(req).id, idParam.parse(req.params).id);
  res.status(204).end();
};
