import {
  createShift,
  deleteShift,
  endShift,
  getActiveShift,
  listShifts,
  startShift,
} from '../services/shift.service.js';

export async function list(req, res) {
  res.json(await listShifts(req.valid.query));
}

export async function create(req, res) {
  res.status(201).json(await createShift(req.valid.body));
}

export async function start(req, res) {
  res.json(await startShift(req.valid.params.id, req.user));
}

export async function end(req, res) {
  res.json(await endShift(req.valid.params.id, req.user));
}

export async function activeShift(req, res) {
  res.json(await getActiveShift(req.valid.params.userId));
}

export async function remove(req, res) {
  await deleteShift(req.valid.params.id);
  res.status(204).end();
}
