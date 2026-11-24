// Ошибки с HTTP-статусом. Сообщения с expose=true безопасно показывать пользователю.
export const httpErr = (status, message) => Object.assign(new Error(message), { status, expose: true });
