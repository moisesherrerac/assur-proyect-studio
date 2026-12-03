import type { CameraDevice } from '../types/cad';

export const CAMERA_MODELS = {
  'camera-bullet': { name: 'Cámara Bullet', fixedAngle: null },
  'camera-dome': { name: 'Cámara domo fija', fixedAngle: null },
  'camera-ptz': { name: 'Domo PTZ 360°', fixedAngle: 360 },
  'camera-fisheye': { name: 'Cámara fisheye 360°', fixedAngle: 360 },
  'camera-lpr': { name: 'Cámara LPR', fixedAngle: null },
  'camera-panoramic-180': { name: 'Cámara panorámica 180°', fixedAngle: 180 },
} as const;

export type CameraModel = keyof typeof CAMERA_MODELS;

export function isCameraModel(type: string): type is CameraModel {
  return Object.hasOwn(CAMERA_MODELS, type);
}

export function cameraCoverageAngle(camera: Pick<CameraDevice, 'type' | 'fovAngle'>): number {
  const fixed = isCameraModel(camera.type) ? CAMERA_MODELS[camera.type].fixedAngle : null;
  return fixed ?? (camera.fovAngle || 52);
}
