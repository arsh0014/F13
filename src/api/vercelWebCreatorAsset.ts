import { handleWebCreatorAssetApi } from './webCreatorHandler';

export const maxDuration = 30;

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET');
    res.end('Method not allowed');
    return;
  }

  try {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    const targetUrl = reqUrl.searchParams.get('url') || '';
    const refUrl = reqUrl.searchParams.get('ref') || undefined;
    const rangeHeader = typeof req.headers?.range === 'string' ? req.headers.range : undefined;

    const webResponse = await handleWebCreatorAssetApi(targetUrl, refUrl, rangeHeader);
    res.statusCode = webResponse.status;
    webResponse.headers.forEach((val, key) => {
      res.setHeader(key, val);
    });

    if (webResponse.body) {
      const reader = webResponse.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          res.end();
          break;
        }
        res.write(value);
      }
    } else {
      res.end();
    }
  } catch (err: any) {
    console.error('[Vercel /api/web-creator-asset error]:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
    }
    res.end('Asset proxy error');
  }
}
