import React, { useEffect, useRef, useState } from 'react';
import { RotateCw, ZoomIn } from 'lucide-react';
import Modal from './Modal';

const SIZE_OPTIONS = [
  { key: 'original', label: 'Original (Full)' },
  { key: 'square', label: 'Square (1:1)' },
  { key: 'landscape', label: 'Landscape (16:9)' },
  { key: 'portrait', label: 'Portrait (4:5)' }
];

export default function ImageEditorModal({
  file,
  mode = 'avatar',
  onCancel,
  onConfirm,
  uploading = false
}) {
  const [imageEl, setImageEl] = useState(null);
  const [sizePreset, setSizePreset] = useState(mode === 'post' ? 'original' : mode === 'banner' ? 'banner' : 'square');
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [rotation, setRotation] = useState(0);

  const canvasRef = useRef(null);

  useEffect(() => {
    if (!file) {
      setImageEl(null);
      return;
    }
    const defaultPreset = mode === 'post' ? 'original' : mode === 'banner' ? 'banner' : 'square';
    setSizePreset(defaultPreset);
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setRotation(0);

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setImageEl(img);
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file, mode]);

  const getOutputDimensions = (img, preset, rot) => {
    if (!img) return { width: 800, height: 600 };
    const swapped = rot % 180 !== 0;
    const natW = swapped ? img.naturalHeight : img.naturalWidth;
    const natH = swapped ? img.naturalWidth : img.naturalHeight;

    if (preset === 'original') {
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(natW, natH));
      return { width: Math.round(natW * scale), height: Math.round(natH * scale) };
    }
    if (preset === 'banner') return { width: 1200, height: 360 };
    if (preset === 'square') return { width: mode === 'avatar' ? 512 : 1080, height: mode === 'avatar' ? 512 : 1080 };
    if (preset === 'landscape') return { width: 1280, height: 720 };
    if (preset === 'portrait') return { width: 1080, height: 1350 };
    return { width: 1200, height: 900 };
  };

  const drawToCanvas = (canvas, img, preset, z, ox, oy, rot) => {
    if (!canvas || !img) return;
    const { width, height } = getOutputDimensions(img, preset, rot);
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#140804';
    ctx.fillRect(0, 0, width, height);

    const rad = (rot * Math.PI) / 180;
    const swapped = rot % 180 !== 0;
    const natW = swapped ? img.naturalHeight : img.naturalWidth;
    const natH = swapped ? img.naturalWidth : img.naturalHeight;

    const baseScale =
      preset === 'original'
        ? Math.min(width / natW, height / natH)
        : Math.max(width / natW, height / natH);
    const scale = baseScale * z;

    ctx.save();
    ctx.translate(
      width / 2 + (ox / 100) * (width * 0.45),
      height / 2 + (oy / 100) * (height * 0.45)
    );
    ctx.rotate(rad);
    ctx.scale(scale, scale);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();
  };

  useEffect(() => {
    if (imageEl && canvasRef.current) {
      drawToCanvas(canvasRef.current, imageEl, sizePreset, zoom, offsetX, offsetY, rotation);
    }
  }, [imageEl, sizePreset, zoom, offsetX, offsetY, rotation]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleApply = () => {
    if (!imageEl) return;
    if (mode === 'post' && sizePreset === 'original' && zoom === 1 && offsetX === 0 && offsetY === 0 && rotation === 0) {
      onConfirm(file);
      return;
    }

    const outCanvas = document.createElement('canvas');
    drawToCanvas(outCanvas, imageEl, sizePreset, zoom, offsetX, offsetY, rotation);
    outCanvas.toBlob(
      (blob) => {
        if (!blob) return;
        const filename = mode === 'banner' ? 'banner.jpg' : mode === 'post' ? 'post-photo.jpg' : 'avatar.jpg';
        const editedFile = new File([blob], filename, { type: 'image/jpeg' });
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
        mode === 'banner'
          ? 'Edit & Crop Banner Photo'
          : mode === 'post'
            ? 'Edit & Size Post Photo'
            : 'Edit & Crop Profile Photo'
      }
      maxWidth={600}
    >
      {file && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Size / Aspect Ratio Options */}
          {mode === 'post' && (
            <div>
              <div className="form-label" style={{ marginBottom: 6 }}>Photo Size / Aspect Ratio</div>
              <div className="chip-grid">
                {SIZE_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className={`chip-btn ${sizePreset === opt.key ? 'active' : ''}`}
                    onClick={() => {
                      setSizePreset(opt.key);
                      setZoom(1);
                      setOffsetX(0);
                      setOffsetY(0);
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Live WYSIWYG Canvas Preview */}
          <div
            style={{
              width: '100%',
              maxHeight: 320,
              borderRadius: 12,
              overflow: 'hidden',
              background: '#140804',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid var(--color-border)',
              padding: 6
            }}
          >
            <canvas
              ref={canvasRef}
              style={{
                maxWidth: '100%',
                maxHeight: 304,
                width: 'auto',
                height: 'auto',
                borderRadius: mode === 'avatar' ? '50%' : 8,
                display: 'block'
              }}
            />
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
                {uploading ? 'Uploading...' : 'Save & Attach'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
