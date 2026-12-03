export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  if (request.method === 'GET' && url.pathname.endsWith('.html')) {
    return env.ASSETS.fetch(request);
  }
  return next();
}
