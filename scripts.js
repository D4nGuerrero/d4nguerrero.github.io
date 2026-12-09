
  const galleryImages = [
    ...document.querySelectorAll('.monopoly-screenshots img')
  ];

  const lightbox = document.getElementById('lightbox');
  const lightboxImage = document.getElementById('lightboxImage');

  const lightboxClose = document.getElementById('lightboxClose');
  const lightboxPrev = document.getElementById('lightboxPrev');
  const lightboxNext = document.getElementById('lightboxNext');

  let currentIndex = 0;
  let previousFocus;

  function openLightbox(index) {
    currentIndex = index;

    lightboxImage.src = galleryImages[currentIndex].src;
    lightboxImage.alt = galleryImages[currentIndex].alt;

    previousFocus = document.activeElement;
    lightbox.inert = false;
    lightbox.classList.add('open');
    lightboxClose.focus();

    document.body.style.overflow = 'hidden';
    document.body.classList.add('lightbox-open');
  }

  function closeLightbox() {
    lightbox.classList.remove('open');
    lightbox.inert = true;
    previousFocus?.focus();
    document.body.style.overflow = '';
    document.body.classList.remove('lightbox-open');
  }

  function showNext() {
    currentIndex = (currentIndex + 1) % galleryImages.length;

    lightboxImage.src = galleryImages[currentIndex].src;
    lightboxImage.alt = galleryImages[currentIndex].alt;
  }

  function showPrev() {
    currentIndex =
      (currentIndex - 1 + galleryImages.length) %
      galleryImages.length;

    lightboxImage.src = galleryImages[currentIndex].src;
    lightboxImage.alt = galleryImages[currentIndex].alt;
  }

  galleryImages.forEach((img, index) => {
    img.addEventListener('click', () => {
      openLightbox(index);
    });
    img.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(index); } });
  });

  lightboxClose.addEventListener('click', closeLightbox);

  lightboxNext.addEventListener('click', showNext);
  lightboxPrev.addEventListener('click', showPrev);

  /* click background closes */
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) {
      closeLightbox();
    }
  });

  /* keyboard */
  document.addEventListener('keydown', (e) => {
    if (!lightbox.classList.contains('open')) return;

    if (e.key === 'Tab') { const controls = [lightboxClose, lightboxPrev, lightboxNext]; const i = controls.indexOf(document.activeElement); e.preventDefault(); controls[(i + (e.shiftKey ? -1 : 1) + controls.length) % controls.length].focus(); }
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowRight') showNext();
    if (e.key === 'ArrowLeft') showPrev();
  });

  /* swipe support */
  let touchStartX = 0;
  let touchEndX = 0;

  lightbox.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
  });

  lightbox.addEventListener('touchend', (e) => {
    touchEndX = e.changedTouches[0].screenX;

    const diff = touchStartX - touchEndX;

    if (Math.abs(diff) < 50) return;

    if (diff > 0) {
      showNext();
    } else {
      showPrev();
    }
  });
