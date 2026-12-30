/** Endereço público. Na Vercel, usa o domínio de produção quando APP_URL não foi definido. */
export const appUrl = () => {
  if (process.env.APP_URL) return process.env.APP_URL;
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return host ? `https://${host}` : "http://localhost:3000";
};
export const onVercel = () => !!process.env.VERCEL;
