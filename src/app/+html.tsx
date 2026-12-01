import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

// Web-only root HTML used for static rendering. This component runs in Node.js
// at build time, so it must not use DOM or React Native APIs.
const BENGALI_FONT_STACK =
  "'Noto Sans Bengali', 'Hind Siliguri', 'Bangla Sangam MN', 'Nirmala UI', 'Noto Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

export default function Root({ children }: PropsWithChildren) {
  const { headNodes, bodyNodes, htmlAttributes, bodyAttributes } = useServerDocumentContext();

  return (
    <html lang="bn" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <ScrollViewStyleReset />
        {headNodes}
        {/* Keep the brand title after generated head nodes so it is the document title. */}
        <title>আলমের ইনভেন্টরি</title>
        <meta name="description" content="আলমের ইনভেন্টরি — অর্ডার ও স্টক ব্যবস্থাপনা।" />
        <meta name="theme-color" content="#F7F7F5" />
        <style
          dangerouslySetInnerHTML={{
            __html: `html, body { font-family: ${BENGALI_FONT_STACK}; }`,
          }}
        />
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
