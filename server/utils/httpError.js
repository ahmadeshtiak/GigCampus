class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.expose = true;
    if (errors) this.errors = errors; // [{ field, message }]
  }
}
module.exports = HttpError;
