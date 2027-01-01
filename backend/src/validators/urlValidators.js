const { body, param } = require("express-validator");

const createUrlValidation = [
  body("originalUrl")
    .trim()
    .notEmpty()
    .withMessage("Original URL is required")
    .isURL({
      protocols: ["http", "https"],
      require_protocol: true,
    })
    .withMessage("Enter a valid HTTP or HTTPS URL"),

  body("customAlias")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Custom alias must be a string")
    .trim()
    .matches(/^[a-zA-Z0-9_-]{3,20}$/)
    .withMessage(
      "Alias must be 3-20 characters using letters, numbers, hyphens or underscores",
    ),

  body("expiresAt")
    .optional({ values: "falsy" })
    .isISO8601()
    .withMessage("Enter a valid expiration date")
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error("Expiration date must be in the future");
      }
      return true;
    }),

  body("isPublic")
    .optional()
    .isBoolean()
    .withMessage("Visibility must be true or false")
    .toBoolean(),
];

const updateUrlValidation = [
  param("id").isInt({ min: 1 }).withMessage("Invalid URL ID"),

  body("originalUrl")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Original URL cannot be empty")
    .isURL({
      protocols: ["http", "https"],
      require_protocol: true,
    })
    .withMessage("Enter a valid HTTP or HTTPS URL"),

  body("isPublic")
    .optional()
    .isBoolean()
    .withMessage("Visibility must be true or false")
    .toBoolean(),

  body().custom((value) => {
    if (value.originalUrl === undefined && value.isPublic === undefined) {
      throw new Error("Provide a destination URL or visibility setting");
    }
    return true;
  }),
];

module.exports = {
  createUrlValidation,
  updateUrlValidation,
};
