export const methodTypes = ["card", "bank", "wallet", "cash", "other"];
export const methodType = (method) =>
  methodTypes.includes(method.type) ? method.type : "other";
