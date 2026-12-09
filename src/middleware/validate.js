export const validate = (schema) => (req, res, next) => {
  req.body = schema.parse(req.body); // throws ZodError, which errorHandler formats
  next();
};