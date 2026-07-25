"use client";

import React, { useState, useCallback } from "react";
import Cropper from "react-easy-crop";
import getCroppedImg from "../../utils/cropImage";
import styles from "./profileCropperModal.module.css";
import { MdZoomIn, MdZoomOut, MdClose } from "react-icons/md";

interface ProfileCropperModalProps {
  imageSrc: string;
  onClose: () => void;
  onComplete: (croppedFile: File) => void;
}

const ProfileCropperModal: React.FC<ProfileCropperModalProps> = ({
  imageSrc,
  onClose,
  onComplete,
}) => {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const onCropComplete = useCallback(
    (croppedArea: any, croppedAreaPixels: any) => {
      setCroppedAreaPixels(croppedAreaPixels);
    },
    []
  );

  const handleConfirm = async () => {
    try {
      setIsProcessing(true);
      const croppedImageFile = await getCroppedImg(imageSrc, croppedAreaPixels);
      if (croppedImageFile) {
        onComplete(croppedImageFile);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h3>Ajusta tu foto de perfil</h3>
          <button onClick={onClose} className={styles.closeBtn}>
            <MdClose size={24} />
          </button>
        </div>

        <div className={styles.cropContainer}>
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            onCropChange={setCrop}
            onCropComplete={onCropComplete}
            onZoomChange={setZoom}
          />
        </div>

        <div className={styles.controls}>
          <div className={styles.sliderContainer}>
            <MdZoomOut size={24} color="#666" />
            <input
              type="range"
              value={zoom}
              min={1}
              max={3}
              step={0.1}
              aria-label="Zoom"
              onChange={(e) => setZoom(Number(e.target.value))}
              className={styles.slider}
            />
            <MdZoomIn size={24} color="#666" />
          </div>

          <div className={styles.actions}>
            <button
              onClick={onClose}
              className={styles.cancelBtn}
              disabled={isProcessing}
            >
              Cancelar
            </button>
            <button
              onClick={handleConfirm}
              className={styles.confirmBtn}
              disabled={isProcessing}
            >
              {isProcessing ? "Recortando..." : "Guardar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileCropperModal;
