import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get('url');

  if (!targetUrl) {
    return new NextResponse('URL parameter is required.', { status: 400 });
  }

  try {
    const res = await fetch(targetUrl, {
        headers: { 'User-Agent': 'ECIPTV-Proxy/1.0' },
        cache: 'no-store'
    });

    // Create a new response with the body and headers from the upstream server
    const response = new NextResponse(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers: res.headers,
    });
    
    // Ensure the browser doesn't cache this proxy response
    response.headers.set('Cache-Control', 'no-store');

    return response;

  } catch (error: any) {
    console.error(`Proxy request to ${targetUrl} failed:`, error);
    // Return a generic server error
    return new NextResponse('An error occurred while proxying the request.', { status: 502 }); // 502 Bad Gateway
  }
}
