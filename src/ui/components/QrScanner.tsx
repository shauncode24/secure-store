// The camera, reading frames until it finds a QR code. It runs only while this is on screen.
import jsQR from 'jsqr';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ErrorText } from './Screen.tsx';
import styles from './Qr.module.css';

const INTERVAL_MS = 150;
const MAX_WIDTH = 800;

export function QrScanner({ onText }: { onText: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');
  const found = useEffectEvent(onText);

  useEffect(() => {
    const element = video.current;
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });

    function scan() {
      if (stopped || !element || !context) return;
      const { videoWidth, videoHeight } = element;
      if (videoWidth > 0) {
        const scale = Math.min(1, MAX_WIDTH / videoWidth);
        canvas.width = Math.round(videoWidth * scale);
        canvas.height = Math.round(videoHeight * scale);
        context.drawImage(element, 0, 0, canvas.width, canvas.height);
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(image.data, image.width, image.height);
        if (code?.data) found(code.data);
      }
      timer = setTimeout(scan, INTERVAL_MS);
    }

    async function start() {
      const camera = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (stopped || !element) {
        for (const track of camera.getTracks()) track.stop();
        return;
      }
      stream = camera;
      element.srcObject = camera;
      await element.play();
      scan();
    }

    start().catch(() => {
      if (!stopped) setError('The camera isn’t available. Type the code instead.');
    });

    return () => {
      stopped = true;
      clearTimeout(timer);
      for (const track of stream?.getTracks() ?? []) track.stop();
    };
  }, []);

  if (error) return <ErrorText>{error}</ErrorText>;
  return (
    <div className={styles.viewfinder}>
      <video ref={video} className={styles.video} muted playsInline />
      <div className={styles.frame} />
    </div>
  );
}
