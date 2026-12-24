export const read = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
export const write = { ...read, readOnlyHint: false, idempotentHint: false };
export const update = { ...write, destructiveHint: true };
export const idempotentWrite = { ...write, idempotentHint: true };
export const idempotentUpdate = { ...update, idempotentHint: true };
