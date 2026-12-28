// Escapes user input used inside a regex
export const searchRegex = (text) => new RegExp(String(text).trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

// Runs a paginated, sorted list query
export const paginate = async (Model, filter, { page = 1, limit = 20, sort } = {}, populate = []) => {
  const [items, total] = await Promise.all([
    Model.find(filter).sort(sort || { createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate(populate),
    Model.countDocuments(filter),
  ]);
  return { items, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) };
};

// Turns "date" or "-amount" into a Mongo sort object
export const parseSort = (value, allowed, fallback) => {
  if (!value) return fallback;
  const field = value.replace(/^-/, "");
  if (!allowed.includes(field)) return fallback;
  return { [field]: value.startsWith("-") ? -1 : 1, _id: -1 };
};
