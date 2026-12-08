function errorHandler(err, req, res, next) {
  // Structured log for observability
  console.error(JSON.stringify({ event: 'error', message: err.message, stack: err.stack || null, status: err.status || 500 }))
  const status = err.status || 500;
  const code = err.code || (err.message && typeof err.message === 'string' && err.message.toUpperCase()) || 'INTERNAL_ERROR'
  const payload = {
    success: false,
    message: err.message || 'Internal Server Error',
    error: { code, message: err.message || 'Internal Server Error' },
    status
  }
  // keep legacy top-level message for compatibility
  res.status(status).json(payload)
}

module.exports = { errorHandler };
