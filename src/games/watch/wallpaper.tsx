import { useEffect, useRef } from 'react';
import { loadJson, saveJson } from '../../platform/save';
import { isPhoto, poseGradeOf, type Photo } from './engine';
import { printPhoto, sceneImages } from './scene';
import { speciesNames } from '../birds/species';

export const wallpaperKey = 'yuqu.lobby.photo.v1';
export const canDecorate = (p: Photo) => p.stars >= 3 || (p.poseGrade ?? poseGradeOf(p.moment)) === 3;
export function validWallpaper(p: unknown): p is Photo | null {
  return p === null || (isPhoto(p as Photo) && canDecorate(p as Photo));
}
export function readWallpaper() {
  return loadJson<Photo | null>(wallpaperKey, null, validWallpaper);
}
export function setWallpaper(photo: Photo | null) {
  return validWallpaper(photo) && saveJson(wallpaperKey, photo);
}
export function PhotoBackdrop({ photo }: { photo: Photo }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    void sceneImages(photo.frame.spot, photo.frame.ids, [photo.frame.flyer])
      .then((assets) => {
        if (live && canvas.current) printPhoto(canvas.current, assets, photo);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [photo]);
  return (
    <canvas ref={canvas} aria-label={speciesNames[photo.bird] + '的大厅写真'} width={1440} height={960} />
  );
}
