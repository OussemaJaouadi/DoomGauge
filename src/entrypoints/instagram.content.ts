import { defineContentScript } from 'wxt/utils/define-content-script';

import { startCollector } from '../collector/collector';

export default defineContentScript({
  matches: ['https://www.instagram.com/*'],
  runAt: 'document_idle',
  main(context) {
    const stop = startCollector('instagram');
    context.onInvalidated(stop);
  },
});
