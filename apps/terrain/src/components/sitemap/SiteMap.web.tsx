import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { MAP_HTML, type MapCommand, type MapData, type MapEvent } from './html';

export interface SiteMapHandle {
  send: (c: MapCommand) => void;
}

/** Web preview: same Leaflet page, in an iframe. */
export const SiteMap = forwardRef<SiteMapHandle, { data: MapData; onEvent?: (e: MapEvent) => void; style?: StyleProp<ViewStyle> }>(function SiteMap({ data, onEvent, style }, ref) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const [ready, setReady] = useState(false);
  const send = (c: MapCommand) => frame.current?.contentWindow?.postMessage({ __sitemapCmd: true, cmd: c }, '*');
  useImperativeHandle(ref, () => ({ send }));
  useEffect(() => {
    const h = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || !e.data?.__sitemap) return;
      const m = JSON.parse(e.data.payload) as MapEvent;
      if (m.type === 'ready') setReady(true);
      onEvent?.(m);
    };
    window.addEventListener('message', h);
    return () => window.removeEventListener('message', h);
  }, [onEvent]);
  useEffect(() => {
    if (ready) send({ type: 'data', data });
  }, [ready, data]);
  return (
    <View style={[{ flex: 1, backgroundColor: '#1d2329' }, style]}>
      {React.createElement('iframe', { ref: frame, srcDoc: MAP_HTML, style: { border: 0, width: '100%', height: '100%' }, title: 'Carte du site' })}
    </View>
  );
});
