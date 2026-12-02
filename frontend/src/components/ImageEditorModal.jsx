import React, { useEffect, useRef, useState } from 'react';
import { RotateCw, ZoomIn } from 'lucide-react';
import Modal from './Modal';

export default function ImageEditorModal({
  file,
  mode = 'avatar',
  onCancel,
  onConfirm,
  uploading = false
}) {
  const [imageSrc, setImageSrc] = useState('');
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [rotation, setRotation] = useState(0);
  const imgRef = useRef(null);

  const isBanner = mode === 'banner';
  const isPost = mode === 'post';
  const outWidth = isBanner ? 1200 : isPost ? 1200 : 512;
  const outHeight = isBanner ? 360 : isPost ? 900 : 512;

  useEffect(() => {
    if (!file) {
      setImageSrc('');
      return;
    }
    const url = URL.createObjectURL(file);
    setImageSrc(url);
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setRotation(0);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleApply = async () => {
    const img = imgRef.current;
    if (!img) return;

    const canvas = document.createElement('canvas');
    canvas.width = outWidth;
    canvas.height = outHeight;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outWidth, outHeight);

    const rad = (rotation * Math.PI) / 180;
    const swapped = rotation % 180 !== 0;
    const natW = swapped ? img.naturalHeight : img.naturalWidth;
    const natH = swapped ? img.naturalWidth : img.naturalHeight;

    const baseScale = Math.max(outWidth / natW, outHeight / natH);
    const scale = baseScale * zoom;

    ctx.save();
    ctx.translate(outWidth / 2 + (offsetX / 100) * (outWidth * 0.45), outHeight / 2 + (offsetY / 100) * (outHeight * 0.45));
    ctx.rotate(rad);
    ctx.scale(scale, scale);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const filename = isBanner ? 'banner.jpg' : isPost ? 'post-photo.jpg' : 'avatar.jpg';
        const editedFile = new File([blob], filename, {
          type: 'image/jpeg'
        });
        onConfirm(editedFile);
      },
      'image/jpeg',
      0.92
    );
  };

  return (
    <Modal
      isOpen={Boolean(file)}
      onClose={onCancel}
      title={
        isBanner ? 'Edit & Crop Banner Photo' : isPost ? 'Edit & Crop Post Photo' : 'Edit & Crop Profile Photo'
      }
      maxWidth={560}
    >
      {imageSrc && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            style={{
              width: '100%',
              height: isBanner ? 180 : isPost ? 280 : 260,
              borderRadius: isBanner || isPost ? 12 : 16,
              overflow: 'hidden',
              background: '#1a0c06',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              border: '1px solid var(--color-border)'
            }}
          >
            <div
              style={{
                width: isBanner || isPost ? '100%' : 240,
                height: isBanner || isPost ? '100%' : 240,
                borderRadius: isBanner || isPost ? 0 : '50%',
                overflow: 'hidden',
                border: '2px dashed rgba(255,255,255,0.85)',
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <img
                ref={imgRef}
                src={imageSrc}
                alt="Preview"
                style={{
                  maxWidth: 'none',
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transform: `translate(${offsetX * 0.45}%, ${offsetY * 0.45}%) scale(${zoom}) rotate(${rotation}deg)`,
                  transition: 'transform 0.08s linear'
                }}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ZoomIn size={14} /> Zoom ({zoom.toFixed(1)}x)
            </label>
            <input
              type="range"
              min="1"
              max="3"
              step="0.05"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
          </div>

          <div className="grid-2">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Horizontal Position</label>
              <input
                type="range"
                min="-100"
                max="100"
                value={offsetX}
                onChange={(e) => setOffsetX(Number(e.target.value))}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Vertical Position</label>
              <input
                type="range"
                min="-100"
                max="100"
                value={offsetY}
                onChange={(e) => setOffsetY(Number(e.target.value))}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setRotation((r) => (r + 90) % 360)}
            >
              <RotateCw size={14} /> Rotate 90°
            </button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={uploading}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handleApply} disabled={uploading}>
                {uploading ? 'Uploading...' : 'Save & Upload'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
