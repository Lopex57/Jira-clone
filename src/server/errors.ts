export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const badRequest = (m: string) => new HttpError(400, m);
export const forbidden = (m = "Seu perfil não permite esta ação.") => new HttpError(403, m);
export const notFound = (m = "Não encontramos esse item.") => new HttpError(404, m);
export const conflict = (m: string) => new HttpError(409, m);
