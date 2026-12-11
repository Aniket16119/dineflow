import { useEffect, useRef, useState } from 'react';

export default function CameraFeed({ camera, onMediaReady, sharedStream }) {
  const videoRef = useRef(null);
  const imgRef = useRef(null);
  const [errorInfo, setErrorInfo] = useState({ camKey: '', message: '' });

  const camId = camera?.id || '';
  const camType = camera?.type || '';
  const deviceId = camera?.deviceId || '';
  const camKey = `${camId}:${camType}:${deviceId}`;

  useEffect(() => {
    let stream = null;
    let cancelled = false;
    if (camType === 'device' && sharedStream) {
      if (videoRef.current) {
        videoRef.current.srcObject = sharedStream;
        if (onMediaReady) onMediaReady(videoRef.current);
      }
      return;
    }

    if (camType !== 'device') {
      if (videoRef.current) videoRef.current.srcObject = null;
      if (onMediaReady) {
        onMediaReady(camType === 'stream' ? imgRef.current || videoRef.current : null);
      }
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      queueMicrotask(() => {
        if (!cancelled) {
          setErrorInfo({ camKey, message: 'This browser does not support webcam/USB camera capture.' });
        }
      });
      return;
    }

    const constraints = {
      video: deviceId ? { deviceId: { exact: deviceId } } : true,
      audio: false,
    };

    navigator.mediaDevices
      .getUserMedia(constraints)
      .then((mediaStream) => {
        if (cancelled) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = mediaStream;
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          if (onMediaReady) onMediaReady(videoRef.current);
        }
        setErrorInfo({ camKey, message: '' });
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorInfo({
            camKey,
            message: err?.message || 'Unable to access the selected camera device.',
          });
        }
      });

    return () => {
      cancelled = true;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [camKey, camType, deviceId, onMediaReady, sharedStream]);

  if (!camera) return null;

  const activeError = errorInfo.camKey === camKey ? errorInfo.message : '';

  if (camera.type === 'device') {
    return (
      <>
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            background: '#1E1612',
          }}
        />
        {activeError && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 24,
              textAlign: 'center',
              background: 'rgba(30,22,18,0.88)',
              color: '#F3C9A6',
              fontSize: 13,
            }}
          >
            {activeError}
          </div>
        )}
      </>
    );
  }

  if (camera.type === 'stream' && camera.streamUrl) {
    const isVideoFile = /\.(mp4|webm|ogg)(\?.*)?$/i.test(camera.streamUrl);
    if (isVideoFile) {
      return (
        <video
          ref={videoRef}
          src={camera.streamUrl}
          crossOrigin="anonymous"
          autoPlay
          loop
          muted
          playsInline
          onLoadedData={() => onMediaReady && onMediaReady(videoRef.current)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      );
    }
    return (
      <img
        ref={imgRef}
        src={camera.streamUrl}
        crossOrigin="anonymous"
        alt={camera.name}
        onLoad={() => onMediaReady && onMediaReady(imgRef.current)}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        }}
      />
    );
  }

  return (
    <div
      aria-hidden
      style={{
        position: 'absolute',
        inset: 0,
        background: 'repeating-linear-gradient(0deg,rgba(255,255,255,0.025) 0 2px,transparent 2px 6px)',
      }}
    />
  );
}
