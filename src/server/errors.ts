/** Ошибка, текст которой можно показать пользователю. */
export class AppError extends Error {
  constructor(message: string, readonly fields?: Record<string, string>) {
    super(message);
    this.name = "AppError";
  }
}

/** Запись не найдена или принадлежит другой организации — снаружи это неразличимо. */
export class NotFoundError extends AppError {
  constructor(message = "Запись не найдена") {
    super(message);
    this.name = "NotFoundError";
  }
}
