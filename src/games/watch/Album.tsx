import { canDecorate, readWallpaper, setWallpaper } from './wallpaper';
import { useEffect, useRef, useState } from 'react';
import { Camera, Download, MapPin, Star, X } from 'lucide-react';
import { registerPlugin } from '@capacitor/core';
import { isNativeAndroid } from '../../platform/nativeBridge';
import { BirdIcon } from '../birds/BirdIcon';
import { habitats, landscape, speciesNames } from '../birds/species';
import { sceneImages, printPhoto } from './scene';
import type { Collection } from './engine';

const canSaveToGallery = isNativeAndroid();
const album = registerPlugin<{ save: (opts: { data: string }) => Promise<void> }>('StudioAlbum');

export function Rating({ n }: { n: number }) {
  return (
    <span className="wt-rating" aria-label={n + ' 星'}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Star key={i} data-bright={i < n} fill={i < n ? 'currentColor' : 'none'} />
      ))}
    </span>
  );
}

export function Album({ photos, close }: { photos: Collection; close: () => void }) {
  const [index, pick] = useState(0);
  const current = photos[index];
  const [background,change]=useState(readWallpaper);
  const showing=!!current && background?.date===current.date && background?.bird===current.bird;
  function decorate(){
    const photo=showing?null:current;
    if(!setWallpaper(photo)){setMessage('保存失败，请检查存储空间');return}
    change(photo);setMessage(showing?'已恢复初始背景':'已设为大厅背景');
  }
  const print = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!current) return;
    let alive = true;
    setReady(false);
    setMessage('');
    const { spot, ids } = current.frame;
    void sceneImages(spot, ids,[current.frame.flyer])
      .then((images) => {
        if (!alive || !print.current) return;
        printPhoto(print.current, images, current);
        setReady(true);
      })
      .catch(() => {
        if (alive) setMessage('读取照片失败');
      });
    return () => {
      alive = false;
    };
  }, [current]);
  async function save() {
    if (!ready || !print.current || saving) return;
    setSaving(true);
    try {
      const url = print.current.toDataURL('image/jpeg', 0.95);
      if (canSaveToGallery) {
        await album.save({ data: url.split(',')[1] });
        setMessage('已存入手机相册 · 羽趣乐园');
      } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = '羽趣乐园-' + speciesNames[current.bird] + '-' + current.date + '.jpg';
        a.click();
        setMessage('已导出照片');
      }
    } catch (e) {
      setMessage(
        (e as { code?: string }).code === 'OLDER_ANDROID'
          ? '导出需要 Android 10 或以上版本'
          : '保存失败，请检查剩余空间',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="wt-layer" role="dialog" aria-label="观鸟相册" aria-modal>
      <section className="wt-book">
        <header>
          <h2>观鸟相册</h2>
          <b>
            {photos.length} / {speciesNames.length}
          </b>
          <small>每种鸟保留最高分照片</small>
          <button className="game-tool" aria-label="关闭相册" onClick={close} data-dismiss>
            <X />
          </button>
        </header>
        {!current ? (
          <div className="wt-empty">
            <Camera />
            <b>快去拍第一张照片吧</b>
            <span>六处栖息地，等你来发现</span>
          </div>
        ) : (
          <div className="wt-sheets">
            <div className="wt-print">
              <canvas
                key={current.date}
                width={1440}
                height={960}
                ref={print}
                aria-label={speciesNames[current.bird] + '的照片'}
              />
              <div>
                <b>{speciesNames[current.bird]}</b>
                <span>
                  {current.moment}
                  {current.poseGrade ? ` · ${current.poseGrade} 姿` : ''}
                  {current.shiny ? ' · 异色' : ''}
                </span>
                <Rating n={current.stars} />
              </div>
            </div>
            <aside>
              <div className="wt-select">
                {photos.map((photo, i) => (
                  <button
                    key={photo.bird} data-gold={canDecorate(photo)}
                    disabled={saving}
                    onClick={() => {
                      if (i !== index) {
                        setReady(false);
                        pick(i);
                      }
                    }}
                    aria-pressed={i === index}
                    aria-label={speciesNames[photo.bird]}
                    style={{ backgroundImage: 'url(' + landscape(photo.frame.spot) + ')' }}
                  >
                    <BirdIcon id={photo.bird} />
                    <small>{speciesNames[photo.bird]}</small>
                  </button>
                ))}
              </div>
              <p role="status">
                {message || (
                  <>
                    <MapPin />
                    {habitats[current.frame.spot].name} · {current.points} 分
                  </>
                )}
              </p>
              <div className="wt-photo-actions">
              <button className="wt-cover" aria-pressed={showing} onClick={decorate} disabled={!ready||!canDecorate(current)}>
                {showing?'恢复默认背景':canDecorate(current)?'设为大厅背景':'三星或 3 姿解锁'}
              </button>
              <button className="wt-gold" onClick={save} disabled={!ready || saving}>
                <Download />
                {saving ? '正在保存…' : canSaveToGallery ? '存入手机相册' : '导出照片'}
              </button>
              </div>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
}
