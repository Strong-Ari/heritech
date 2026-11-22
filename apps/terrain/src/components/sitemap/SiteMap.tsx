import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';

// react-native-webview's class typings do not match React 19's JSX types yet
const WV = WebView as unknown as React.ComponentType<any>;
import { MAP_HTML, type MapCommand, type MapData, type MapEvent } from './html';

export interface SiteMapHandle {
  send: (c: MapCommand) => void;
}

/** Satellite map of the permit (Leaflet in a WebView). */
export const SiteMap = forwardRef<SiteMapHandle, { data: MapData; onEvent?: (e: MapEvent) => void; style?: StyleProp<ViewStyle> }>(function SiteMap({ data, onEvent, style }, ref) {
  const web = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const send = (c: MapCommand) => web.current?.injectJavaScript(`window.__cmd && window.__cmd(${JSON.stringify(JSON.stringify(c))}); true;`);
  useImperativeHandle(ref, () => ({ send }));
  useEffect(() => {
    if (ready) send({ type: 'data', data });
  }, [ready, data]);
  return (
    <View style={[{ flex: 1, backgroundColor: '#1d2329' }, style]}>
      <WV
        ref={web}
        originWhitelist={['*']}
        source={{ html: MAP_HTML, baseUrl: 'https://heritech.local/' }}
        onMessage={(e: { nativeEvent: { data: string } }) => {
          const m = JSON.parse(e.nativeEvent.data) as MapEvent;
          if (m.type === 'ready') setReady(true);
          onEvent?.(m);
        }}
        style={{ flex: 1, backgroundColor: '#1d2329' }}
        javaScriptEnabled
        domStorageEnabled
        cacheEnabled
        setSupportMultipleWindows={false}
        overScrollMode="never"
        bounces={false}
      />
    </View>
  );
});
