export function toJSONTransform(_doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  return ret;
}

export const jsonOptions = { transform: toJSONTransform };