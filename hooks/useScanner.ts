import { useState, useRef, useCallback, useEffect } from 'react';
import { BrowserMultiFormatReader, BarcodeFormat } from '@zxing/browser';
import { DecodeHintType } from '@zxing/library';

interface ScannerProps {
  onResult: (result: { rawValue: string; format: string }) => void;
  onError: (error: Error) => void;
}

// Define BarcodeDetector interface locally to avoid TypeScript errors
// in environments where the DOM typings are not up-to-date.
declare global {
  interface Window {
    BarcodeDetector: any;
  }
  const BarcodeDetector: any;
}

export const useScanner = ({ onResult, onError }: ScannerProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const zxingControlsRef = useRef<any>(null);
  const nativeDetectorRef = useRef<any>(null);
  const scanIntervalRef = useRef<number | null>(null);

  const [isScannerReady, setIsScannerReady] = useState(false);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [activeCameraId, setActiveCameraId] = useState<string | undefined>();
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [isNative, setIsNative] = useState(false);

  const stop = useCallback(() => {
    if (scanIntervalRef.current) {
      window.cancelAnimationFrame(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (zxingControlsRef.current) {
      zxingControlsRef.current.stop();
      zxingControlsRef.current = null;
    }
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsScannerReady(false);
  }, []);

  const start = useCallback(async (deviceId?: string) => {
    stop();

    try {
      const hasNativeSupport = 'BarcodeDetector' in window;
      const detector = hasNativeSupport ? new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] }) : null;
      setIsNative(!!detector);

      if (cameras.length === 0) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(d => d.kind === 'videoinput');
        setCameras(videoDevices);
        if (videoDevices.length > 0) {
          setActiveCameraId(deviceId || videoDevices.find(d => d.label.toLowerCase().includes('back'))?.deviceId || videoDevices[0].deviceId);
        } else {
            throw new Error("No camera found.");
        }
      }
      
      const selectedDeviceId = deviceId || activeCameraId || (cameras.find(d => d.label.toLowerCase().includes('back'))?.deviceId || cameras[0]?.deviceId);
      if (!selectedDeviceId) throw new Error("No camera selected.");
      setActiveCameraId(selectedDeviceId);

      const constraints: MediaStreamConstraints = {
        audio: false,
        video: {
          deviceId: { exact: selectedDeviceId },
          width: { ideal: 1280 },
          height: { ideal: 720 },
          aspectRatio: { ideal: 16/9 },
          facingMode: { ideal: 'environment' }
        }
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (!videoRef.current) throw new Error("Video element not available.");

      videoRef.current.srcObject = stream;
      videoRef.current.setAttribute('playsinline', 'true');
      await videoRef.current.play();

      const track = stream.getVideoTracks()[0];
      const capabilities = track.getCapabilities();
      setTorchSupported(!!capabilities.torch);

      setIsScannerReady(true);

      if (detector) {
        nativeDetectorRef.current = detector;
        const detect = async () => {
            try {
                if (!videoRef.current || videoRef.current.paused || videoRef.current.ended) {
                    scanIntervalRef.current = requestAnimationFrame(detect);
                    return;
                }
                const barcodes = await nativeDetectorRef.current.detect(videoRef.current);
                if (barcodes.length > 0) {
                    onResult({ rawValue: barcodes[0].rawValue, format: barcodes[0].format });
                } else {
                    scanIntervalRef.current = requestAnimationFrame(detect);
                }
            } catch (e) { onError(e as Error); }
        };
        scanIntervalRef.current = requestAnimationFrame(detect);
      } else {
        const reader = new BrowserMultiFormatReader();
        const hints = new Map();
        const formats = [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128];
        hints.set(DecodeHintType.POSSIBLE_FORMATS, formats);
        reader.setHints(hints);
        
        zxingControlsRef.current = await reader.decodeFromStream(stream, videoRef.current, (result, err) => {
            if (result) {
                onResult({ rawValue: result.getText(), format: BarcodeFormat[result.getBarcodeFormat()] });
            } else if (err && !(err.constructor.name === 'NotFoundException')) {
                onError(new Error(err.message));
            }
        });
      }
    } catch (err) {
      onError(err as Error);
    }
  }, [stop, onError, onResult, cameras, activeCameraId]);

  const switchCamera = useCallback(async () => {
    if (cameras.length > 1) {
      const currentIndex = cameras.findIndex(c => c.deviceId === activeCameraId);
      const nextIndex = (currentIndex + 1) % cameras.length;
      const nextCameraId = cameras[nextIndex].deviceId;
      await start(nextCameraId);
    }
  }, [cameras, activeCameraId, start]);

  const toggleTorch = useCallback(async () => {
    if (videoRef.current?.srcObject && torchSupported) {
        const stream = videoRef.current.srcObject as MediaStream;
        const track = stream.getVideoTracks()[0];
        try {
            await track.applyConstraints({ advanced: [{ torch: !torchOn }] });
            setTorchOn(!torchOn);
        } catch(e) {
            console.error('Failed to toggle torch:', e);
        }
    }
  }, [torchOn, torchSupported]);
  
  useEffect(() => {
      return () => stop();
  }, [stop]);

  return { videoRef, start, stop, switchCamera, toggleTorch, isScannerReady, cameras, torchSupported, torchOn, isNative };
};
