import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from 'react';
import {useBaseUrlUtils} from '@docusaurus/useBaseUrl';
import styles from './styles.module.css';

export type LearningImage = {
  src: string;
  alt: string;
  caption?: string;
};

type ImagesProps = {
  images: LearningImage[];
};

export default function Images({images}: ImagesProps): ReactElement {
  const {withBaseUrl} = useBaseUrlUtils();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const resolvedImages = Array.isArray(images)
    ? images.map((image) => ({
        ...image,
        src:
          typeof image?.src === 'string' && image.src.length > 0
            ? withBaseUrl(image.src)
            : null,
      }))
    : [];
  const validImages =
    Array.isArray(images) &&
    resolvedImages.every(
      (image) =>
        image.src !== null &&
        typeof image.alt === 'string' &&
        image.alt.trim().length > 0,
    );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (activeIndex === null) {
      if (dialog.open) {
        dialog.close();
      }
      return;
    }

    if (!dialog.open) {
      dialog.showModal();
    }
    closeButtonRef.current?.focus();
  }, [activeIndex]);

  if (!validImages) {
    return (
      <p className={styles.error} role="alert">
        Each gallery image needs a source and descriptive alt text.
      </p>
    );
  }

  if (images.length === 0) {
    return <p>No images are available for this topic yet.</p>;
  }

  const activeImage =
    activeIndex === null ? null : (resolvedImages[activeIndex] ?? null);

  function closeLightbox() {
    if (dialogRef.current?.open) {
      dialogRef.current.close();
    }
    setActiveIndex(null);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function handleDialogKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeLightbox();
      return;
    }
    if (activeIndex === null || images.length < 2) {
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setActiveIndex((activeIndex + 1) % images.length);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setActiveIndex((activeIndex - 1 + images.length) % images.length);
    }
  }

  return (
    <div className={styles.gallery}>
      <div className={styles.grid}>
        {resolvedImages.map((image, index) => (
          <figure className={styles.item} key={`${image.src}-${index}`}>
            <button
              className={styles.thumbnailButton}
              type="button"
              aria-label={`View image: ${image.alt}`}
              onClick={(event) => {
                triggerRef.current = event.currentTarget;
                setActiveIndex(index);
              }}>
              <img src={image.src} alt={image.alt} loading="lazy" />
            </button>
            {image.caption && <figcaption>{image.caption}</figcaption>}
          </figure>
        ))}
      </div>
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-label="Image viewer"
        onClose={() => {
          if (activeIndex !== null) {
            setActiveIndex(null);
          }
        }}
        onKeyDown={handleDialogKeyDown}>
        {activeImage && activeIndex !== null && (
          <div className={styles.viewer}>
            <button
              ref={closeButtonRef}
              className={styles.closeButton}
              type="button"
              aria-label="Close image viewer"
              onClick={closeLightbox}>
              <span aria-hidden="true">×</span>
            </button>
            {images.length > 1 && (
              <button
                className={`${styles.navigation} ${styles.previous}`}
                type="button"
                aria-label="Previous image"
                onClick={() =>
                  setActiveIndex((activeIndex - 1 + images.length) % images.length)
                }>
                <span aria-hidden="true">‹</span>
              </button>
            )}
            <figure className={styles.largeFigure}>
              <img src={activeImage.src} alt={activeImage.alt} />
              <figcaption>
                {activeImage.caption || activeImage.alt}
                <span className={styles.counter}>
                  Image {activeIndex + 1} of {images.length}
                </span>
              </figcaption>
            </figure>
            {images.length > 1 && (
              <button
                className={`${styles.navigation} ${styles.next}`}
                type="button"
                aria-label="Next image"
                onClick={() => setActiveIndex((activeIndex + 1) % images.length)}>
                <span aria-hidden="true">›</span>
              </button>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
