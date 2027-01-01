const logger = require("../config/logger");

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err.statusCode || 500;

  logger.error("Request error", {
    message: err.message,
    statusCode,
    method: req.method,
    path: req.originalUrl,
    stack: process.env.NODE_ENV === "production" ? undefined : err.stack,
  });

  return res.status(statusCode).json({
    success: false,
    message: statusCode === 500 ? "Internal server error" : err.message,
  });
};

module.exports = errorHandler;
