import React, { useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useScanner } from '../hooks/useScanner';
import { db } from '../db/db';
import { getProductByBarcode } from '../services/openFoodFactsService';
import { normalizeToEan13 } from '../utils/barcode';
import { useDebounce } from '../hooks/useDebounce';
import type { OpenFoodFactsProduct } from '../types';

type ScanStatus = 'IDLE' | 'SCANNING' | 'DETECTED' | 'LOOKUP' | 'SUCCESS' | 'NOT_FOUND' | 'ERROR';

const StatusMessage: React.FC<{ status: ScanStatus, error?: string, code?: string }> = ({ status, error, code }) => {
    const messages: Record<ScanStatus, string> = {
        IDLE: 'Initializing camera...',
        SCANNING: 'Point your camera at a barcode',
        DETECTED: `Barcode detected: ${code}`,
        LOOKUP: 'Looking up product...',
        SUCCESS: 'Product found! Redirecting...',
        NOT_FOUND: `Product not found. You can add it manually.`,
        ERROR: error || 'An error occurred.',
    };

    return (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-black/60 text-white px-4 py-2 rounded-md text-center backdrop-blur-sm">
            <p>{messages[status]}</p>
        </div>
    );
};

export const ScanPage: React.FC = () => {
    const navigate = useNavigate();
    const [status, setStatus] = useState<ScanStatus>('IDLE');
    const [error, setError] = useState('');
    const [detectedCode, setDetectedCode] = useState('');
    const lastScannedCode = useRef<string | null>(null);

    const handleScanResult = useCallback(async ({ rawValue, format }: { rawValue: string; format: string }) => {
        if (rawValue === lastScannedCode.current) return;
        lastScannedCode.current = rawValue;
        
        scanner.stop();
        if ('vibrate' in navigator) navigator.vibrate(100);
        setDetectedCode(rawValue);
        setStatus('DETECTED');

        const ean13 = normalizeToEan13(rawValue);
        setStatus('LOOKUP');

        // 1. Check cache first
        const cached = await db.barcodeCache.get(ean13);
        const thirtyDays = 30 * 24 * 60 * 60 * 1000;
        if (cached && (Date.now() - cached.fetchedAt < thirtyDays)) {
            setStatus('SUCCESS');
            setTimeout(() => navigate('/', { state: { scannedProduct: cached.product } }), 500);
            return;
        }

        // 2. Fetch from API
        const product = await getProductByBarcode(ean13);
        if (product) {
            await db.barcodeCache.put({ codeRaw: rawValue, codeEan13: ean13, format, product, fetchedAt: Date.now() });
            setStatus('SUCCESS');
            setTimeout(() => navigate('/', { state: { scannedProduct: product } }), 500);
        } else {
            setStatus('NOT_FOUND');
            setTimeout(() => {
                lastScannedCode.current = null;
                scanner.start();
                setStatus('SCANNING');
            }, 3000);
        }
    }, [navigate]);

    const handleScanError = (err: Error) => {
        console.error("Scanner Error:", err);
        let message = 'An unknown error occurred.';
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
            message = 'Camera permission denied. Please enable it in your browser settings.';
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
            message = 'No camera found on this device.';
        } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
             message = 'Cannot access camera. It might be in use by another application.';
        }
        setError(message);
        setStatus('ERROR');
    };
    
    const scanner = useScanner({ onResult: handleScanResult, onError: handleScanError });
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleScanFromFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Use ZXing to decode from an image file
        try {
            const { BrowserMultiFormatReader } = await import('@zxing/browser');
            const reader = new BrowserMultiFormatReader();
            const imageUrl = URL.createObjectURL(file);
            try {
                const result = await reader.decodeFromImageUrl(imageUrl);
                handleScanResult({ rawValue: result.getText(), format: String(result.getBarcodeFormat()) });
            } finally {
                URL.revokeObjectURL(imageUrl);
            }
        } catch (err) {
            handleScanError(new Error("Could not decode barcode from image."));
        }
    };

    React.useEffect(() => {
        scanner.start().then(() => setStatus('SCANNING'));
        return () => scanner.stop();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className="fixed inset-0 bg-black text-white flex flex-col items-center justify-center">
            <video ref={scanner.videoRef} className="absolute top-0 left-0 w-full h-full object-cover" muted />
            
            {/* Viewfinder Overlay */}
            <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-[80vw] max-w-lg h-48 border-4 border-white/50 rounded-lg shadow-lg relative">
                     <div className="absolute top-0 left-0 w-full h-1 bg-red-500 animate-[scan_3s_ease-in-out_infinite] opacity-50"></div>
                </div>
            </div>

            <style>{`
                @keyframes scan {
                    0% { transform: translateY(0); }
                    50% { transform: translateY(188px); }
                    100% { transform: translateY(0); }
                }
            `}</style>

            <header className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center bg-gradient-to-b from-black/50 to-transparent">
                <h1 className="text-xl font-bold">Scan Food Barcode</h1>
                <button onClick={() => navigate(-1)} className="text-2xl"><ion-icon name="close-circle-outline"></ion-icon></button>
            </header>

            <StatusMessage status={status} error={error} code={detectedCode} />

            <footer className="absolute bottom-0 left-0 right-0 p-4 flex justify-around items-center bg-gradient-to-t from-black/50 to-transparent">
                <button onClick={() => fileInputRef.current?.click()} className="flex flex-col items-center text-sm p-2">
                    <ion-icon name="image-outline" className="text-3xl"></ion-icon>
                    <span>Upload</span>
                </button>
                <input type="file" accept="image/*" ref={fileInputRef} onChange={handleScanFromFile} className="hidden" />

                {scanner.torchSupported && (
                    <button onClick={scanner.toggleTorch} className={`p-4 rounded-full ${scanner.torchOn ? 'bg-indigo-500' : 'bg-white/20'}`}>
                        <ion-icon name={scanner.torchOn ? 'flash' : 'flash-off-outline'} className="text-3xl"></ion-icon>
                    </button>
                )}
                {scanner.cameras.length > 1 && (
                    <button onClick={scanner.switchCamera} className="flex flex-col items-center text-sm p-2">
                        <ion-icon name="camera-reverse-outline" className="text-3xl"></ion-icon>
                        <span>Switch</span>
                    </button>
                )}
            </footer>
        </div>
    );
};