import { defineContentScript } from 'wxt/utils/define-content-script';

import { startCollector } from '../collector/collector';

export default defineContentScript({
  matches: ['https://www.facebook.com/*'],
  runAt: 'document_idle',
  main(context) {
    const stop = startCollector('facebook');
    context.onInvalidated(stop);
  },
});
