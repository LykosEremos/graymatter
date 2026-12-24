(() => {
  const root = document.documentElement;
  const themeToggles = [...document.querySelectorAll('[data-theme-toggle]')];
  const themeColor = document.querySelector('[data-theme-color]');
  const setTheme = (theme, persist = false) => {
    const dark = theme === 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.landingTheme = dark ? 'dark' : 'light';
    themeToggles.forEach(toggle => {
      toggle.setAttribute('aria-checked', String(dark));
      const current = dark ? '\u591c\u95f4' : '\u65e5\u95f4';
      const next = dark ? '\u65e5\u95f4' : '\u591c\u95f4';
      toggle.title = `\u5f53\u524d${current}\u6a21\u5f0f\uff0c\u5207\u6362\u5230${next}\u6a21\u5f0f`;
      toggle.setAttribute('aria-label', toggle.title);
      const icon = toggle.querySelector('[data-theme-icon]');
      const iconBase = toggle.dataset.iconBase || '';
      icon?.style.setProperty('--icon', `url(\"${iconBase}/${dark ? 'moon' : 'sun'}.svg\")`);
    });
    if (themeColor) themeColor.content = dark ? '#11161d' : '#ffffff';
    if (persist) {
      try {
        localStorage.setItem('site-theme', dark ? 'dark' : 'light');
        localStorage.setItem('landing-theme', dark ? 'dark' : 'light');
      } catch (_) {}
    }
  };
  setTheme(root.dataset.theme || 'light');
  themeToggles.forEach(toggle => toggle.addEventListener('click', () => {
    setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
  }));

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  addEventListener('pageshow', () => {
    if (location.hash) return;
    const scrollToTop = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    scrollToTop();
    requestAnimationFrame(() => requestAnimationFrame(scrollToTop));
  });

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const link = target?.closest('a[href]');
    if (!link || link.target || link.hasAttribute('download')) return;
    const destination = new URL(link.href, location.href);
    if (destination.origin !== location.origin || destination.hash) return;
    history.scrollRestoration = 'manual';
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, true);

  document.addEventListener('change', event => {
    const select = event.target;
    if (!(select instanceof HTMLSelectElement) || !select.matches('.page-jump') || !select.value) return;
    history.scrollRestoration = 'manual';
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, true);

  const formatDate = value => {
    const match = typeof value === 'string' && value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : (value || '');
  };

  // Retained pages get current site metadata without being rebuilt individually.
  const siteFooter = document.querySelector('[data-site-metadata-url]');
  if (siteFooter) {
    fetch(siteFooter.dataset.siteMetadataUrl, { cache: 'no-cache' })
      .then(response => {
        if (!response.ok) throw new Error('Site metadata request failed');
        return response.json();
      })
      .then(metadata => {
        const version = siteFooter.querySelector('[data-generator-version]');
        if (version && typeof metadata.generator_version === 'string') {
          version.textContent = `v${metadata.generator_version}`;
        }
        const setDate = (selector, value, title) => {
          if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value)) return;
          const time = siteFooter.querySelector(selector);
          if (!time) return;
          time.dateTime = value;
          time.textContent = value.slice(0, 10);
          time.title = `${title} ${value} (UTC)`;
        };
        setDate('[data-assets-date]', metadata.assets_date, '\u8d44\u6e90\u66f4\u65b0');
        setDate('[data-myelinated-at]', metadata.myelinated_at, '\u7f51\u7ad9\u66f4\u65b0');
      })
      .catch(() => {}); // The generated HTML remains usable without JavaScript/network.
  }

  const inatBio = document.querySelector('[data-inat-bio]');
  if (inatBio) {
    const userId = encodeURIComponent(inatBio.dataset.inatUserId);
    const fetchJson = url => fetch(url, { headers: { Accept: 'application/json' } }).then(response => {
      if (!response.ok) throw new Error('iNaturalist profile request failed');
      return response.json();
    });
    fetchJson(`https://api.inaturalist.org/v1/users/${userId}`)
      .then(payload => {
        const user = payload.results?.[0] || payload.user || payload;
        if (typeof user.description === 'string' && user.description.trim()) {
          inatBio.textContent = user.description.trim();
          inatBio.hidden = false;
        }
      })
      .catch(() => {});

    const stats = document.querySelector('[data-inat-stats]');
    if (stats) {
      const params = new URLSearchParams({ user_id: stats.dataset.inatUserId, per_page: '1' });
      fetchJson(`https://api.inaturalist.org/v1/observations/observers?${params}`)
        .then(payload => {
          const observer = payload.results?.[0];
          if (!observer) return;
          const observationCount = stats.querySelector('[data-inat-observation-count]');
          const speciesCount = stats.querySelector('[data-inat-species-count]');
          if (observationCount && Number.isFinite(observer.observation_count)) observationCount.textContent = observer.observation_count.toLocaleString();
          if (speciesCount && Number.isFinite(observer.species_count)) speciesCount.textContent = observer.species_count.toLocaleString();
        })
        .catch(() => {});
    }
  }

  const inatGallery = document.querySelector('[data-inat-gallery]');
  if (inatGallery) {
    const status = document.querySelector('[data-inat-status]');
    const galleryCount = document.querySelector('[data-inat-gallery-count]');
    const params = new URLSearchParams({
      user_login: inatGallery.dataset.inatUser,
      per_page: '12',
      order_by: 'date_added',
      order: 'desc',
      quality_grade: inatGallery.dataset.inatGrade || 'research',
    });
    params.append('has[]', 'photos');
    const endpoint = `https://api.inaturalist.org/v1/observations?${params}`;

    const node = (tag, className, text) => {
      const element = document.createElement(tag);
      if (className) element.className = className;
      if (text !== undefined) element.textContent = text;
      return element;
    };

    fetch(endpoint, { headers: { Accept: 'application/json' } })
      .then(response => {
        if (!response.ok) throw new Error('iNaturalist request failed');
        return response.json();
      })
      .then(payload => {
        const observations = Array.isArray(payload) ? payload : (payload.results || []);
        const recentLink = document.querySelector('[data-inat-recent-link]');
        const recentObservation = observations[0];
        if (recentLink && recentObservation) {
          recentLink.href = `https://www.inaturalist.org/observations/${recentObservation.id}`;
          recentLink.textContent = recentObservation.taxon?.preferred_common_name || recentObservation.species_guess || recentObservation.taxon?.name || 'iNaturalist observation';
        }
        inatGallery.replaceChildren();
        for (const observation of observations) {
          const photo = observation.photos?.[0];
          if (!photo) continue;
          const commonName = observation.taxon?.preferred_common_name || observation.species_guess || observation.taxon?.name || 'Unidentified observation';
          const scientificName = observation.taxon?.name || '';
          const item = node('li');
          const card = node('article', 'inat-card interactive-card');
          card.setAttribute('aria-label', commonName);
          const link = node('a', 'inat-card-link');
          link.href = `https://www.inaturalist.org/observations/${observation.id}`;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';

          const image = node('img', 'inat-photo');
          const photoUrl = photo.medium_url || photo.url || '';
          image.src = photoUrl.replace('/square.', '/medium.');
          image.alt = commonName;
          image.loading = 'lazy';
          image.decoding = 'async';

          const details = node('div', 'inat-card-copy');
          details.append(node('p', 'card-title', commonName));
          if (scientificName && scientificName !== commonName) {
            const scientific = node('p', 'supplementary-info inat-scientific-name');
            scientific.append(node('i', '', scientificName));
            details.append(scientific);
          }
          const meta = node('p', 'supplementary-info inat-observation-meta');
          if (observation.observed_on) {
            const time = node('time', '', formatDate(observation.observed_on));
            time.dateTime = observation.observed_on;
            meta.append(time);
          }
          if (observation.place_guess) {
            if (meta.childNodes.length) meta.append(' \u00b7 ');
            meta.append(observation.place_guess);
          }
          if (meta.childNodes.length) details.append(meta);
          link.append(image, details);
          card.append(link);
          item.append(card);
          inatGallery.append(item);
        }
        if (galleryCount) {
          galleryCount.textContent = `${inatGallery.children.length} observations`;
          galleryCount.hidden = false;
        }
        if (status) {
          if (inatGallery.children.length) status.remove();
          else status.textContent = '\u76ee\u524d\u6ca1\u6709\u53ef\u663e\u793a\u7684\u516c\u5f00\u7814\u7a76\u7ea7\u5730\u70b9';
        }
      })
      .catch(() => {
        if (status) status.textContent = 'iNaturalist map is temporarily unavailable.';
      });
  }

  const inatMap = document.querySelector('[data-inat-map]');
  if (inatMap) {
    const status = inatMap.querySelector('[data-inat-map-status]');
    const params = new URLSearchParams({
      user_login: inatMap.dataset.inatUser,
      per_page: '100',
      order_by: 'date_added',
      order: 'desc',
    });
    params.append('has[]', 'geo');
    const endpoint = `https://api.inaturalist.org/v1/observations?${params}`;
    fetch(endpoint, { headers: { Accept: 'application/json' } })
      .then(response => {
        if (!response.ok) throw new Error('iNaturalist map request failed');
        return response.json();
      })
      .then(payload => {
        const observations = Array.isArray(payload) ? payload : (payload.results || []);
        const locations = new Map();
        for (const observation of observations) {
          let latitude = Number(observation.latitude);
          let longitude = Number(observation.longitude);
          if ((!Number.isFinite(latitude) || !Number.isFinite(longitude)) && typeof observation.location === 'string') {
            [latitude, longitude] = observation.location.split(',').map(Number);
          }
          if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
          locations.set(String(observation.id), {
            latitude,
            longitude,
            name: observation.place_guess || 'iNaturalist observation',
          });
        }
        if (!locations.size) {
          if (status) status.textContent = '\u6700\u8fd1 100 \u6761\u89c2\u5bdf\u4e2d\u6ca1\u6709\u53ef\u516c\u5f00\u663e\u793a\u7684\u5750\u6807\u5730\u70b9\u3002';
          return;
        }

        const points = [...locations.values()];
        const latitudeY = latitude => {
          const bounded = Math.max(-85.05112878, Math.min(85.05112878, latitude));
          const radians = bounded * Math.PI / 180;
          return (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2;
        };
        const xs = points
          .map(point => ((point.longitude + 180) / 360 + 1) % 1)
          .sort((a, b) => a - b);
        let startX = xs[0];
        let spanX = 0;
        if (xs.length > 1) {
          let largestGap = -1;
          let gapIndex = 0;
          for (let index = 0; index < xs.length; index++) {
            const next = index === xs.length - 1 ? xs[0] + 1 : xs[index + 1];
            const gap = next - xs[index];
            if (gap > largestGap) {
              largestGap = gap;
              gapIndex = index;
            }
          }
          startX = xs[(gapIndex + 1) % xs.length];
          spanX = Math.max(0.0001, 1 - largestGap);
        }
        const ys = points.map(point => latitudeY(point.latitude));
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);
        const spanY = Math.max(0.0001, maxY - minY);
        const width = Math.max(120, inatMap.clientWidth || 260);
        const height = Math.max(120, inatMap.clientHeight || width);
        const padding = Math.min(width, height) * 0.14;
        const availableWidth = Math.max(1, width - padding * 2);
        const availableHeight = Math.max(1, height - padding * 2);
        const zoomX = Math.log2(availableWidth / (512 * (spanX || 0.025)));
        const zoomY = Math.log2(availableHeight / (512 * (spanY || 0.025)));
        const zoom = Math.max(1, Math.min(7, zoomX, zoomY));
        const centerX = ((startX + spanX / 2) % 1 + 1) % 1;
        const centerY = (minY + maxY) / 2;
        const centerLatitude = Math.atan(Math.sinh(Math.PI * (1 - 2 * centerY))) * 180 / Math.PI;
        const centerLongitude = centerX * 360 - 180;

        const canvas = document.createElement('div');
        canvas.className = 'inat-map-canvas';
        inatMap.setAttribute('aria-label', `\u663e\u793a\u6700\u8fd1 ${points.length} \u6761 iNaturalist \u89c2\u5bdf\u5730\u70b9\u7684\u5730\u56fe`);
        const tileStatus = document.createElement('span');
        tileStatus.className = 'inat-map-status';
        tileStatus.textContent = '\u6b63\u5728\u52a0\u8f7d\u77e2\u91cf\u5730\u56fe\u2026';
        inatMap.replaceChildren(canvas, tileStatus);

        const attribution = document.createElement('details');
        attribution.className = 'inat-map-attribution';
        const attributionToggle = document.createElement('summary');
        attributionToggle.textContent = 'i';
        attributionToggle.setAttribute('aria-label', '\u5730\u56fe\u6765\u6e90\u4e0e\u7248\u6743');
        attributionToggle.title = '\u5730\u56fe\u6765\u6e90\u4e0e\u7248\u6743';
        const attributionText = document.createElement('span');
        const providerLink = document.createElement('a');
        providerLink.href = 'https://openfreemap.org';
        providerLink.target = '_blank';
        providerLink.rel = 'noopener noreferrer';
        providerLink.textContent = 'OpenFreeMap';
        attributionText.append(providerLink, document.createTextNode(' \u00a9 OpenMapTiles \u00b7 '));
        const osmLink = document.createElement('a');
        osmLink.href = 'https://www.openstreetmap.org/copyright';
        osmLink.target = '_blank';
        osmLink.rel = 'noopener noreferrer';
        osmLink.textContent = 'OpenStreetMap contributors';
        attributionText.append(osmLink);
        attribution.append(attributionToggle, attributionText);
        inatMap.append(attribution);

        if (!window.maplibregl) {
          tileStatus.textContent = '\u5730\u56fe\u7ec4\u4ef6\u6682\u65f6\u65e0\u6cd5\u52a0\u8f7d\u3002';
          return;
        }
        const markerColor = getComputedStyle(document.documentElement).getPropertyValue('--map-marker').trim() || '#d84d3f';
        const mapStyle = 'https://tiles.openfreemap.org/styles/bright';
        const map = new maplibregl.Map({
          container: canvas,
          style: mapStyle,
          center: [centerLongitude, centerLatitude],
          zoom,
          minZoom: zoom,
          maxZoom: zoom,
          interactive: false,
          attributionControl: false,
          renderWorldCopies: true,
          cooperativeGestures: false,
        });
        map.on('style.load', () => {
          if (map.getSource('inat-observations')) return;
          const features = points.map(point => ({
            type: 'Feature',
            properties: { name: point.name },
            geometry: { type: 'Point', coordinates: [point.longitude, point.latitude] },
          }));
          map.addSource('inat-observations', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features },
          });
          map.addLayer({
            id: 'inat-observation-glow',
            type: 'circle',
            source: 'inat-observations',
            paint: {
              'circle-radius': 9,
              'circle-color': markerColor,
              'circle-opacity': 0.26,
              'circle-blur': 0.8,
            },
          });
          map.addLayer({
            id: 'inat-observation-points',
            type: 'circle',
            source: 'inat-observations',
            paint: {
              'circle-radius': 4,
              'circle-color': markerColor,
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 1.4,
            },
          });
        });
        map.on('idle', () => { tileStatus.hidden = true; });
        map.on('error', () => {
          if (!tileStatus.hidden) tileStatus.textContent = '\u77e2\u91cf\u5730\u56fe\u74e6\u7247\u6682\u65f6\u65e0\u6cd5\u52a0\u8f7d\u3002';
        });
        new ResizeObserver(() => map.resize()).observe(inatMap);
      })
      .catch(() => {
        if (status) status.textContent = '\u89c2\u5bdf\u5730\u70b9\u6682\u65f6\u65e0\u6cd5\u4ece iNaturalist \u52a0\u8f7d\u3002';
      });
  }

  const siteMenu = document.querySelector('.site-menu');
  const siteHeader = document.querySelector('.site-header');
  const menuPanel = siteMenu?.querySelector('.menu-panel');
  const menuToggle = siteMenu?.querySelector('.menu-toggle');
  const menuClose = siteMenu?.querySelector('.menu-close');
  let backgroundInertState = [];
  let lockedScrollY = 0;
  let savedBodyScrollStyles = null;
  const lockPageScroll = () => {
    if (!document.body || savedBodyScrollStyles) return;
    lockedScrollY = window.scrollY || window.pageYOffset || 0;
    const { style } = document.body;
    savedBodyScrollStyles = {
      position: style.position,
      top: style.top,
      left: style.left,
      right: style.right,
      width: style.width,
    };
    style.position = 'fixed';
    style.top = `${-lockedScrollY}px`;
    style.left = '0';
    style.right = '0';
    style.width = '100%';
  };
  const unlockPageScroll = () => {
    if (!document.body || !savedBodyScrollStyles) return;
    Object.assign(document.body.style, savedBodyScrollStyles);
    savedBodyScrollStyles = null;
    window.scrollTo?.(0, lockedScrollY);
  };
  const setBackgroundInert = inert => {
    if (!document.body || !siteHeader) return;
    if (inert) {
      lockPageScroll();
      backgroundInertState = [...document.body.children]
        .filter(child => child !== siteHeader)
        .map(child => [child, child.inert]);
      backgroundInertState.forEach(([child]) => { child.inert = true; });
    } else {
      backgroundInertState.forEach(([child, previous]) => { child.inert = previous; });
      backgroundInertState = [];
      unlockPageScroll();
    }
  };
  const focusableMenuItems = () => [...(menuPanel?.querySelectorAll(
    'a[href], button:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
  ) || [])].filter(item => !item.hidden && item.getAttribute('aria-hidden') !== 'true');
  let menuCloseTimer = null;
  const finishMenuClose = () => {
    if (!siteMenu?.open) return;
    siteMenu.open = false;
    menuPanel?.classList.remove('swipe-enter-left', 'swipe-enter-right', 'swipe-exit-left', 'swipe-exit-right');
    setBackgroundInert(false);
    menuToggle?.focus();
  };
  const closeMenu = direction => {
    if (!siteMenu?.open) return;
    if (direction === 'left' || direction === 'right') {
      menuPanel?.classList.remove('swipe-enter-left', 'swipe-enter-right');
      menuPanel?.classList.add(`swipe-exit-${direction}`);
      clearTimeout(menuCloseTimer);
      menuCloseTimer = setTimeout(finishMenuClose, 210);
      return;
    }
    clearTimeout(menuCloseTimer);
    finishMenuClose();
  };
  let closedSwipeStart = null;
  document.addEventListener('touchstart', event => {
    if (siteMenu?.open || !matchMedia('(max-width: 620px)').matches) return;
    const touch = event.changedTouches[0];
    const edge = Math.min(24, innerWidth * .06);
    closedSwipeStart = touch.clientX <= edge ? { x: touch.clientX, y: touch.clientY, edge: 'left' }
      : touch.clientX >= innerWidth - edge ? { x: touch.clientX, y: touch.clientY, edge: 'right' } : null;
  }, { passive: true });
  document.addEventListener('touchend', event => {
    if (!closedSwipeStart || siteMenu?.open) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - closedSwipeStart.x;
    const dy = touch.clientY - closedSwipeStart.y;
    const opensFromEdge = closedSwipeStart.edge === 'left' ? dx > 72 : dx < -72;
    const swipeEdge = closedSwipeStart.edge;
    closedSwipeStart = null;
    if (opensFromEdge && Math.abs(dy) < 64 && matchMedia('(max-width: 620px)').matches) {
      menuPanel?.classList.remove('swipe-exit-left', 'swipe-exit-right', 'swipe-enter-left', 'swipe-enter-right');
      menuPanel?.classList.add(swipeEdge === 'left' ? 'swipe-enter-left' : 'swipe-enter-right');
      siteMenu.open = true;
    }
  }, { passive: true });
  let openSwipeStart = null;
  menuPanel?.addEventListener('touchstart', event => {
    if (!siteMenu?.open) return;
    const touch = event.changedTouches[0];
    openSwipeStart = { x: touch.clientX, y: touch.clientY };
  }, { passive: true });
  menuPanel?.addEventListener('touchend', event => {
    if (!siteMenu?.open || !openSwipeStart) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - openSwipeStart.x;
    const dy = touch.clientY - openSwipeStart.y;
    openSwipeStart = null;
    if (Math.abs(dx) > 96 && Math.abs(dx) > Math.abs(dy) * 1.3) closeMenu(dx < 0 ? 'left' : 'right');
  }, { passive: true });
  menuClose?.addEventListener('click', closeMenu);
  siteMenu?.addEventListener('toggle', () => {
    if (siteMenu.open) {
      setBackgroundInert(true);
      menuClose?.focus();
    } else {
      setBackgroundInert(false);
    }
  });
  menuPanel?.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (link && menuPanel.contains(link)) closeMenu();
  });
  window.addEventListener?.('keydown', event => {
    if (!siteMenu?.open) return;
    if (event.key === 'Escape') {
      closeMenu();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = focusableMenuItems();
    if (!focusable.length) {
      event.preventDefault();
      menuClose?.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !menuPanel?.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !menuPanel?.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  });
  if (siteHeader) {
    let previousScrollY = scrollY;
    let scrollFrameQueued = false;
    window.addEventListener?.('scroll', () => {
      if (scrollFrameQueued) return;
      scrollFrameQueued = true;
      requestAnimationFrame(() => {
        scrollFrameQueued = false;
        const currentScrollY = scrollY;
        if (document.activeElement?.matches('select')) {
          previousScrollY = currentScrollY;
          return;
        }
        const movingDown = currentScrollY > previousScrollY + 3;
        const movingUp = currentScrollY < previousScrollY - 3;
        const keyboardFocusInHeader = siteHeader.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
        if (currentScrollY < 40 || siteMenu?.open || keyboardFocusInHeader || movingUp) {
          siteHeader.classList.remove('is-retracted');
        } else if (movingDown) {
          siteHeader.classList.add('is-retracted');
        }
        previousScrollY = currentScrollY;
      });
    }, { passive: true });
  }

  const pageRail = document.querySelector('.page-layout > .page-rail, .reading-layout > .page-rail');
  const menuContext = document.querySelector('.menu-context');
  const mobileSiteMap = document.querySelector('.mobile-site-map');
  const sidebarContent = pageRail?.querySelector('.listing-filters')
    ? pageRail
    : pageRail?.querySelector('.post-sidebar-toc, .page-toc-section');
  if (sidebarContent && menuContext && mobileSiteMap) {
    const originalParent = sidebarContent.parentElement;
    const originalNextSibling = sidebarContent.nextSibling;
    const sidebarTitle = sidebarContent === pageRail ? Object.assign(document.createElement('h2'), {
      className: 'mobile-toc-title mobile-context-title',
      textContent: pageRail.getAttribute('aria-label') || '鏈〉渚ф爮',
    }) : null;
    const moveSidebarContent = () => {
      if (matchMedia('(max-width: 620px)').matches) {
        if (sidebarTitle) menuContext.append(sidebarTitle);
        menuContext.append(sidebarContent);
        mobileSiteMap.classList.add('mobile-site-map-has-context');
        mobileSiteMap.classList.remove('mobile-site-map-primary');
      } else {
        sidebarTitle?.remove();
        originalParent.insertBefore(sidebarContent, originalNextSibling);
        mobileSiteMap.classList.remove('mobile-site-map-has-context');
        mobileSiteMap.classList.add('mobile-site-map-primary');
      }
    };
    moveSidebarContent();
    matchMedia('(max-width: 620px)').addEventListener('change', moveSidebarContent);
  } else if (menuContext && mobileSiteMap) {
    const siteMapTitle = mobileSiteMap.querySelector('.mobile-site-map-title');
    const siteMapNav = mobileSiteMap.querySelector('.nav-links');
    if (siteMapTitle && siteMapNav) {
      const siteMapList = document.createElement('ul');
      const normalizePath = path => path.replace(/\/index\.html$/, '/').replace(/\/{2,}/g, '/').replace(/\/$/, '') || '/';
      const currentPath = normalizePath(location.pathname);
      [...siteMapNav.querySelectorAll('a')].forEach(sourceLink => {
        const item = document.createElement('li');
        const row = document.createElement('div');
        const link = document.createElement('a');
        const label = document.createElement('span');
        row.className = 'toc-parent-row';
        link.className = 'toc-chapter';
        link.href = sourceLink.href;
        link.title = sourceLink.title;
        link.setAttribute('aria-label', sourceLink.getAttribute('aria-label') || sourceLink.textContent.trim());
        label.textContent = sourceLink.textContent.trim();
        link.append(label);
        if (normalizePath(new URL(sourceLink.href).pathname) === currentPath) {
          link.classList.add('active');
          link.setAttribute('aria-current', 'page');
        }
        row.append(link);
        item.append(row);
        siteMapList.append(item);
      });
      siteMapNav.className = 'toc site-map-toc';
      siteMapNav.replaceChildren(siteMapList);
      siteMapTitle.classList.add('sidebar-title');
      menuContext.classList.add('menu-context-site-map', 'sidebar-section', 'page-toc-section');
      menuContext.classList.add('menu-context-site-map');
      menuContext.append(siteMapTitle, siteMapNav);
      mobileSiteMap.classList.add('mobile-site-map-close-only');
    }
  }

  const forms = [...document.querySelectorAll('[data-listing-filters]')];
  const grid = document.querySelector('[data-post-list]');
  const timeline = document.querySelector('[data-archive-timeline]');
  const viewToggle = document.querySelector('[data-archive-view]');
  const sortControl = document.querySelector('[data-filter-sort]');
  const sortWrap = document.querySelector('[data-archive-sort]');
  const searchInput = document.querySelector('[data-archive-search]');
  const searchResults = document.querySelector('#archive-search-results');

  if (forms.length && grid) {
    const total = document.querySelector('[data-filter-total]');
    const staticPagination = document.querySelector('[data-static-pagination]');
    const status = document.querySelector('[data-listing-status]');
    const pageSize = Number(grid.dataset.pageSize) || 20;
    const pager = document.createElement('nav');
    pager.className = 'post-pagination client-pagination';
    pager.setAttribute('aria-label', '鏂囩珷鍒楄〃鍒嗛〉');
    grid.after(pager);
    const timelineCanvas = timeline?.querySelector('[data-timeline-canvas]');

    const controls = form => ({
      series: [...form.querySelectorAll('[data-filter-series]')],
      years: [...form.querySelectorAll('[data-filter-year]')],
      matches: [...form.querySelectorAll('[data-filter-match]')],
      tags: [...form.querySelectorAll('[data-filter-tag]')],
    });
    const postTags = post => Array.isArray(post.tags) ? post.tags : [];

    const stateFromUrl = () => {
      const params = new URLSearchParams(location.search);
      return {
        year: params.get('year') || '',
        series: params.get('series') || '',
        view: params.get('view') === 'timeline' ? 'timeline' : 'cards',
        sort: ['oldest', 'title'].includes(params.get('sort')) ? params.get('sort') : 'newest',
        match: params.get('match') === 'all' ? 'all' : 'any',
        tags: params.getAll('tag'),
        page: Math.max(1, Number(params.get('page')) || 1),
      };
    };

    const syncControls = state => {
      if (sortWrap) sortWrap.hidden = state.view === 'timeline';
      if (viewToggle) {
        const timelineView = state.view === 'timeline';
        const currentView = timelineView ? '\u65f6\u95f4\u8f74' : '\u5361\u7247';
        const nextView = timelineView ? '\u5361\u7247' : '\u65f6\u95f4\u8f74';
        viewToggle.setAttribute('aria-pressed', String(timelineView));
        viewToggle.setAttribute('aria-label', `\u5f53\u524d\u89c6\u56fe\uff1a${currentView}\uff0c\u5207\u6362\u5230${nextView}\u89c6\u56fe`);
        viewToggle.title = `\u5207\u6362\u5230${nextView}\u89c6\u56fe`;
        const baseUrl = forms[0].dataset.baseUrl || '';
        viewToggle.querySelector('.archive-view-icon')?.style.setProperty('--icon', `url("${baseUrl}/assets/icons/archive-${timelineView ? 'timeline' : 'cards'}.svg")`);
      }
      if (sortControl) {
        const labels = { newest: '\u6700\u65b0\u4f18\u5148', oldest: '\u6700\u65e9\u4f18\u5148', title: '\u6807\u9898\u987a\u5e8f' };
        const description = `\u6392\u5e8f\u65b9\u5f0f\uff1a${labels[state.sort]}\uff08\u70b9\u51fb\u5207\u6362\uff09`;
        sortControl.dataset.sortMode = state.sort;
        sortControl.title = description;
        sortControl.setAttribute('aria-label', description);
        const icon = sortControl.querySelector('[data-sort-icon]');
        const baseUrl = forms[0].dataset.baseUrl || '';
        icon?.style.setProperty('--icon', `url("${baseUrl}/assets/icons/sort-${state.sort}.svg")`);
      }
      for (const form of forms) {
        const c = controls(form);
        c.series.forEach(button => button.setAttribute('aria-pressed', String(button.value === state.series)));
        c.years.forEach(button => button.setAttribute('aria-pressed', String(button.value === state.year)));
        c.matches.forEach(button => {
          const isAny = state.match === 'any';
          button.value = state.match;
          button.dataset.matchMode = isAny ? 'any' : 'all';
          const description = isAny ? '\u4e3b\u9898\u5339\u914d\uff1a\u4efb\u4e00\uff08OR\uff09' : '\u4e3b\u9898\u5339\u914d\uff1a\u5168\u90e8\uff08AND\uff09';
          button.setAttribute('aria-pressed', String(!isAny));
          button.setAttribute('aria-label', description);
          button.title = description;
        });
        c.tags.forEach(button => button.setAttribute('aria-pressed', String(state.tags.includes(button.value))));
        form.hidden = false;
      }
      updateFacetCounts(state);
    };

    const updateFacetCounts = state => {
      const currentTagSet = new Set(state.tags);
      const tagMatch = post => {
        if (state.series && post.series?.slug !== state.series) return false;
        if (!currentTagSet.size) return true;
        const postTagSlugs = new Set(postTags(post).map(tag => tag.slug));
        return state.match === 'all'
          ? [...currentTagSet].every(tag => postTagSlugs.has(tag))
          : [...currentTagSet].some(tag => postTagSlugs.has(tag));
      };
      for (const form of forms) {
        const c = controls(form);
        for (const button of c.series) {
          const count = window.archiveFacetCounts.countSeriesFacet(posts, state, button.value);
          const countNode = button.querySelector('[data-filter-count]');
          if (countNode) countNode.textContent = String(count);
        }
        for (const button of c.years) {
          const count = posts.filter(post =>
            (!button.value || post.date.startsWith(`${button.value}-`)) && tagMatch(post)
          ).length;
          const countNode = button.querySelector('[data-filter-count]');
          if (countNode) countNode.textContent = String(count);
        }
        for (const button of c.tags) {
          const count = window.archiveFacetCounts.countTagFacet(posts, state, button.value);
          const countNode = button.querySelector('[data-filter-count]');
          if (countNode) countNode.textContent = String(count);
        }
      }
    };

    const setUrl = state => {
      const params = new URLSearchParams(location.search);
      params.delete('year');
      params.delete('series');
      params.delete('view');
      params.delete('sort');
      params.delete('match');
      params.delete('tag');
      params.delete('page');
      if (state.year) params.set('year', state.year);
      if (state.series) params.set('series', state.series);
      if (state.view === 'timeline') params.set('view', 'timeline');
      if (state.sort !== 'newest') params.set('sort', state.sort);
      if (state.tags.length) {
        state.tags.forEach(tag => params.append('tag', tag));
        params.set('match', state.match);
      }
      if (state.page > 1) params.set('page', String(state.page));
      const query = params.toString();
      history.pushState({}, '', `${location.pathname}${query ? `?${query}` : ''}`);
    };

    const make = (tag, className, text) => {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    };

    const card = (post, baseUrl) => {
      const item = make('li', 'post-card');
      const article = make('article', 'post-card-article');
      article.setAttribute('aria-label', post.title);
      const link = make('a', 'post-card-link interactive-card');
      link.href = post.link;
      const banner = make('figure', 'post-card-banner');
      if (post.cover) {
        const image = make('img', 'post-card-cover');
        image.src = post.cover.startsWith('/assets/') ? `${baseUrl}${post.cover}` : post.cover;
        image.alt = '';
        image.loading = 'lazy';
        image.decoding = 'async';
        banner.append(image);
      } else {
        banner.append(make('span', 'post-card-image-placeholder'));
      }
      const copy = make('div', 'post-card-copy');
      const top = make('div', 'post-card-top');
      const time = make('time');
      time.className = 'supplementary-info';
      time.dateTime = post.date;
      time.textContent = formatDate(post.date);
      top.append(time);
      if (post.series?.label) top.append(make('span', 'series-chip', post.series.label));
      const tags = make('ul', 'card-tags');
      tags.setAttribute('aria-label', '\u6807\u7b7e');
      for (const tag of postTags(post)) tags.append(make('li', 'tag-chip', tag.label));
      if (tags.children.length) top.append(tags);
      copy.append(top, make('p', 'card-title', post.title));
      if (post.digest) copy.append(make('p', 'post-card-digest', post.digest));
      link.append(banner, copy);
      article.append(link);
      item.append(article);
      return item;
    };

    const foldedTimelineYears = new Set();
    let timelinePosts = [];
    let timelineWidth = 0;
    const renderTimeline = matchedPosts => {
      if (!timelineCanvas) return;
      timelineCanvas.replaceChildren();
      const postsByDate = [...matchedPosts].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
      if (!postsByDate.length) {
        timelineCanvas.append(make('p', 'empty-state', '\u6ca1\u6709\u7b26\u5408\u5f53\u524d\u7b5b\u9009\u6761\u4ef6\u7684\u6587\u7ae0'));
        return;
      }

      const width = Math.max(300, timelineCanvas.clientWidth || 720);
      timelineWidth = width;
      const narrow = width < 560;
      timelineCanvas.classList.toggle('is-narrow', narrow);
      const axisX = narrow ? 90 : 150;
      timelineCanvas.style.setProperty('--timeline-axis-x', `${axisX}px`);
      const byYear = new Map();
      postsByDate.forEach(post => {
        const year = post.date.slice(0, 4);
        if (!byYear.has(year)) byYear.set(year, []);
        byYear.get(year).push(post);
      });
      const rows = [];
      for (const [year, yearPosts] of byYear) {
        if (!foldedTimelineYears.has(year)) yearPosts.forEach(post => rows.push({ type: 'post', year, date: post.date, post }));
      }

      const folds = [];
      const minimumPostGap = 80;
      const pixelsPerDay = 2;
      const monthTickGap = 24;
      const rowDates = rows.map(row => Date.parse(`${row.date}T00:00:00Z`));
      const originDate = new Date(`${postsByDate[0].date}T00:00:00Z`);
      const originYear = originDate.getUTCFullYear();
      const originMonth = originDate.getUTCMonth() + 1;
      const lastDate = new Date(`${postsByDate[postsByDate.length - 1].date}T00:00:00Z`);
      const lastYear = lastDate.getUTCFullYear();
      const lastMonth = lastDate.getUTCMonth() + 1;
      const monthTicks = [];
      const yearTicks = new Map();
      const yPositions = new Array(rows.length);
      const rowsByMonth = new Map();
      rows.forEach((row, index) => {
        const monthKey = row.date.slice(0, 7);
        if (!rowsByMonth.has(monthKey)) rowsByMonth.set(monthKey, []);
        rowsByMonth.get(monthKey).push({ row, index });
      });
      let segmentY = 36;
      for (let year = originYear; year <= lastYear; year++) {
        const yearKey = String(year);
        const yearIsFolded = foldedTimelineYears.has(yearKey) || !byYear.has(yearKey);
        const finalMonth = year === lastYear ? lastMonth : 12;
        yearTicks.set(yearKey, segmentY);
        const firstMonth = year === originYear ? originMonth : 1;
        monthTicks.push({ year, month: firstMonth, y: segmentY });
        if (yearIsFolded) {
          segmentY += monthTickGap;
          continue;
        }
        for (let month = firstMonth; month <= finalMonth; month++) {
          if (month > firstMonth) monthTicks.push({ year, month, y: segmentY });
          const monthKey = `${year}-${String(month).padStart(2, '0')}`;
          const monthRows = rowsByMonth.get(monthKey) || [];
          const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
          monthRows.forEach(({ index }, ordinal) => {
            yPositions[index] = segmentY + monthTickGap + ordinal * minimumPostGap;
          });
          segmentY += monthRows.length
            ? monthTickGap + Math.max(daysInMonth * pixelsPerDay, monthRows.length * minimumPostGap) + monthTickGap
            : monthTickGap;
        }
      }
      monthTicks.forEach(tick => { tick.label = true; });
      const canvasHeight = segmentY + 48;
      timelineCanvas.style.height = `${canvasHeight}px`;

      const axis = make('span', 'timeline-axis-line');
      axis.style.left = `${axisX}px`;
      timelineCanvas.append(axis);
      for (const tickData of monthTicks) {
        const tick = make('span', `timeline-month-tick${tickData.month === 1 ? ' is-year-tick' : ''}`);
        tick.style.top = `${tickData.y}px`;
        tick.setAttribute('aria-hidden', 'true');
        timelineCanvas.append(tick);
        if (tickData.label) {
          const label = make('span', 'timeline-month-label', String(tickData.month).padStart(2, '0'));
          label.style.top = `${tickData.y - 6}px`;
          label.setAttribute('aria-hidden', 'true');
          timelineCanvas.append(label);
        }
      }
      for (const [year, tickY] of yearTicks) {
        const yearPosts = byYear.get(year) || [];
        const yearIsFolded = foldedTimelineYears.has(year);
        const yearLabel = yearPosts.length
          ? make('button', 'timeline-year', year)
          : make('span', 'timeline-year is-empty-year', year);
        yearLabel.style.top = `${tickY - 10}px`;
        yearLabel.style.left = narrow ? '0px' : `${axisX - 96}px`;
        yearLabel.style.width = narrow ? '42px' : '48px';
        if (yearPosts.length) {
          yearLabel.type = 'button';
          if (yearIsFolded) yearLabel.append(make('span', 'timeline-year-state', '+'));
          yearLabel.setAttribute('aria-expanded', String(!yearIsFolded));
          yearLabel.setAttribute('aria-label', `${year} \u5e74\uff0c${yearPosts.length} \u7bc7\uff0c${yearIsFolded ? '\u5c55\u5f00' : '\u6298\u53e0'}`);
          yearLabel.title = yearIsFolded ? '\u5c55\u5f00\u8fd9\u4e00\u5e74' : '\u6298\u53e0\u8fd9\u4e00\u5e74';
          yearLabel.addEventListener('click', () => {
            if (yearIsFolded) foldedTimelineYears.delete(year);
            else foldedTimelineYears.add(year);
            renderTimeline(timelinePosts);
          });
        } else {
          yearLabel.setAttribute('aria-label', `${year} \u5e74\uff0c0 \u7bc7`);
        }
        timelineCanvas.append(yearLabel);
      }
      const list = make('ol', 'timeline-event-list');
      list.setAttribute('aria-label', '\u6309\u521b\u5efa\u65e5\u671f\u6392\u5217\u7684\u6587\u7ae0');
      for (const [year, tickY] of yearTicks) {
        const yearPosts = byYear.get(year) || [];
        if (!yearPosts.length || !foldedTimelineYears.has(year)) continue;
        const item = make('li', 'timeline-event is-year-folded');
        item.style.top = `${tickY}px`;
        const dot = make('span', 'timeline-dot');
        dot.setAttribute('aria-hidden', 'true');
        const count = make('span', 'timeline-fold-count', `${yearPosts.length} \u7bc7`);
        item.append(dot, count);
        list.append(item);
      }
      rows.forEach((row, index) => {
        const item = make('li', `timeline-event${row.type === 'year-fold' ? ' is-year-folded' : ''}`);
        item.style.top = `${yPositions[index]}px`;
        const article = make('article', 'timeline-event-card');
        article.classList.add('timeline-side-right');
        if (row.type === 'year-fold') {
          article.append(make('span', 'timeline-fold-summary', `${row.count} \u7bc7\u6587\u7ae0\uff0c\u70b9\u51fb\u5e74\u4efd\u5c55\u5f00`));
        } else {
          const date = make('time', 'timeline-event-date', formatDate(row.post.date));
          date.dateTime = row.post.date;
          const link = make('a', 'timeline-event-title', row.post.title);
          link.href = row.post.link;
          const meta = make('div', 'timeline-event-meta');
          meta.append(date);
          if (row.post.series?.label) meta.append(make('span', 'series-chip', row.post.series.label));
          article.append(link, meta);
        }
        const dot = make('span', 'timeline-dot');
        dot.setAttribute('aria-hidden', 'true');
        item.append(dot, article);
        list.append(item);
      });
      timelineCanvas.append(list);
    };
    const timelineResizeObserver = timelineCanvas && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          if (!timeline?.hidden && timelineCanvas.clientWidth !== timelineWidth) renderTimeline(timelinePosts);
        })
      : null;
    if (timelineCanvas) timelineResizeObserver?.observe(timelineCanvas);

    const closeSearchResults = () => {
      if (!searchInput || !searchResults) return;
      searchResults.hidden = true;
      searchInput.setAttribute('aria-expanded', 'false');
      searchInput.removeAttribute('aria-activedescendant');
    };

    const updateSearchResults = () => {
      if (!searchInput || !searchResults) return;
      const query = searchInput.value.trim().toLocaleLowerCase();
      searchResults.replaceChildren();
      searchInput.removeAttribute('aria-activedescendant');
      if (!query) {
        closeSearchResults();
        return;
      }
      const matches = posts.map(post => {
        const title = (post.title || '').toLocaleLowerCase();
        const digest = (post.digest || '').toLocaleLowerCase();
        const tags = postTags(post).map(tag => tag.label || '').join(' ').toLocaleLowerCase();
        const rank = title.startsWith(query) ? 0 : title.includes(query) ? 1 : digest.includes(query) ? 2 : tags.includes(query) ? 3 : 99;
        return { post, rank };
      }).filter(match => match.rank < 99)
        .sort((a, b) => a.rank - b.rank || b.post.date.localeCompare(a.post.date))
        .slice(0, 8);
      if (!matches.length) {
        const empty = make('div', 'archive-search-empty', '娌℃湁鎵惧埌鍖归厤鏂囩珷');
        empty.setAttribute('role', 'option');
        empty.setAttribute('aria-disabled', 'true');
        searchResults.append(empty);
      } else {
        matches.forEach(({ post }, index) => {
          const option = make('a', 'archive-search-option');
          option.id = `archive-search-option-${index}`;
          option.href = post.link;
          option.setAttribute('role', 'option');
          option.setAttribute('aria-selected', 'false');
          const title = make('span', 'archive-search-title', post.title);
          const meta = make('span', 'archive-search-meta');
          if (post.date) {
            const date = make('time', 'archive-search-date', formatDate(post.date));
            date.dateTime = post.date;
            meta.append(date);
          }
          if (post.series?.label) meta.append(make('span', 'series-chip', `绯诲垪锛?{post.series.label}`));
          for (const tag of postTags(post)) meta.append(make('span', 'tag-chip archive-search-tag', tag.label));
          option.append(title, meta);
          searchResults.append(option);
        });
      }
      searchResults.hidden = false;
      searchInput.setAttribute('aria-expanded', 'true');
    };

    const render = (posts, state) => {
      const baseUrl = forms[0].dataset.baseUrl || '';
      const selected = new Set(state.tags);
      const filtered = posts.filter(post => {
        if (state.series && post.series?.slug !== state.series) return false;
        if (state.year && !post.date.startsWith(`${state.year}-`)) return false;
        if (!selected.size) return true;
        const postTagSlugs = new Set(postTags(post).map(tag => tag.slug));
        return state.match === 'all'
          ? [...selected].every(tag => postTagSlugs.has(tag))
          : [...selected].some(tag => postTagSlugs.has(tag));
      });
      if (state.sort === 'oldest') filtered.sort((a, b) => a.date.localeCompare(b.date));
      else if (state.sort === 'title') filtered.sort((a, b) => a.title.localeCompare(b.title));
      else filtered.sort((a, b) => b.date.localeCompare(a.date));
      const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
      state.page = Math.min(state.page, pages);
      if (total) total.textContent = String(filtered.length);
      if (staticPagination) staticPagination.hidden = true;
      if (state.view === 'timeline' && timeline) {
        grid.hidden = true;
        pager.hidden = true;
        timeline.hidden = false;
        timelinePosts = filtered;
        renderTimeline(timelinePosts);
        return filtered;
      }
      grid.hidden = false;
      pager.hidden = false;
      if (timeline) timeline.hidden = true;
      const shown = filtered.slice((state.page - 1) * pageSize, state.page * pageSize);
      grid.replaceChildren();
      if (shown.length) {
        shown.forEach(post => grid.append(card(post, baseUrl)));
      } else {
        const conditions = [];
        if (state.series) {
          const seriesName = controls(forms[0]).series.find(button => button.value === state.series)?.childNodes[0]?.textContent.trim();
          conditions.push(`绯诲垪 ${seriesName || state.series}`);
        }
        if (state.year) conditions.push(`骞翠唤 ${state.year}`);
        if (selected.size) {
          const tagNames = controls(forms[0]).tags
            .filter(button => selected.has(button.value))
            .map(button => button.childNodes[0]?.textContent.trim() || button.textContent.trim());
          const rule = state.match === 'all' ? '鍏ㄩ儴婊¤冻' : '浠讳竴婊¤冻';
          conditions.push(`Tags ${tagNames.join(', ')} (${rule})`);
        }
        const message = conditions.length
          ? `No posts match: ${conditions.join('; ')}`
          : 'No posts';
        grid.append(make('li', 'empty-state', message));
      }
      if (total) total.textContent = String(filtered.length);
      if (staticPagination) staticPagination.hidden = true;
      pager.replaceChildren();
      if (pages > 1) {
        const links = make('div', 'pagination-links');
        const previous = make('button', 'nav-arrow');
        const previousIcon = make('span', 'ui-icon');
        previousIcon.setAttribute('aria-hidden', 'true');
        previousIcon.style.setProperty('--icon', `url("${baseUrl}/assets/icons/arrow-left.svg")`);
        previous.append(previousIcon);
        previous.type = 'button';
        previous.disabled = state.page === 1;
        previous.setAttribute('aria-label', '\u4e0a\u4e00\u9875');
        previous.title = '\u4e0a\u4e00\u9875';
        previous.addEventListener('click', () => changePage(state.page - 1));
        const jump = make('select', 'page-jump');
        jump.setAttribute('aria-label', '\u8df3\u81f3\u5217\u8868\u9875');
        jump.setAttribute('aria-label', '\u8df3\u81f3\u5217\u8868\u9875');
        for (let page = 1; page <= pages; page++) {
          const option = make('option', '', `\u7b2c${page}\u9875`);
          option.value = String(page);
          option.selected = page === state.page;
          jump.append(option);
        }
        jump.addEventListener('change', () => changePage(Number(jump.value)));
        const label = make('span', 'pagination-total', `\uff0f${pages}`);
        const next = make('button', 'nav-arrow');
        const nextIcon = make('span', 'ui-icon');
        nextIcon.setAttribute('aria-hidden', 'true');
        nextIcon.style.setProperty('--icon', `url("${baseUrl}/assets/icons/arrow-right.svg")`);
        next.append(nextIcon);
        next.type = 'button';
        next.disabled = state.page === pages;
        next.setAttribute('aria-label', '\u4e0b\u4e00\u9875');
        next.title = '\u4e0b\u4e00\u9875';
        next.addEventListener('click', () => changePage(state.page + 1));
        links.append(previous, jump, label, next);
        pager.append(links);
      }
      return filtered;
    };

    let posts = [];
    let state = stateFromUrl();
    let activeSearchOption = -1;
    searchInput?.addEventListener('input', () => {
      activeSearchOption = -1;
      updateSearchResults();
    });
    searchInput?.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        closeSearchResults();
        return;
      }
      if (!searchResults || searchResults.hidden) return;
      const options = [...searchResults.querySelectorAll('[role="option"]:not([aria-disabled="true"])')];
      if (!options.length) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const direction = event.key === 'ArrowDown' ? 1 : -1;
        activeSearchOption = (activeSearchOption + direction + options.length) % options.length;
        options.forEach((option, index) => option.setAttribute('aria-selected', String(index === activeSearchOption)));
        searchInput.setAttribute('aria-activedescendant', options[activeSearchOption].id);
      } else if (event.key === 'Enter' && activeSearchOption >= 0) {
        event.preventDefault();
        options[activeSearchOption].click();
      }
    });
    document.addEventListener('pointerdown', event => {
      if (!event.target.closest('[data-archive-search-wrap]')) closeSearchResults();
    });
    const apply = (updateUrl = false) => {
      syncControls(state);
      render(posts, state);
      if (updateUrl) setUrl(state);
      if (updateUrl) window.scrollTo(0, 0);
    };
    const changePage = page => {
      state.page = page;
      apply(true);
    };
    viewToggle?.addEventListener('click', () => {
      state.view = state.view === 'timeline' ? 'cards' : 'timeline';
      state.page = 1;
      apply(true);
    });

    forms.forEach(form => {
      form.addEventListener('click', event => {
        const target = event.target instanceof Element ? event.target : event.target.parentElement;
        const yearButton = target?.closest('[data-filter-year]');
        const seriesButton = target?.closest('[data-filter-series]');
        const tagButton = target?.closest('[data-filter-tag]');
        const matchButton = target?.closest('[data-filter-match]');
        if (!yearButton && !seriesButton && !tagButton && !matchButton) return;
        if (yearButton) state.year = state.year === yearButton.value ? '' : yearButton.value;
        if (seriesButton) state.series = state.series === seriesButton.value ? '' : seriesButton.value;
        if (matchButton) state.match = state.match === 'any' ? 'all' : 'any';
        if (tagButton) {
          state.tags = state.tags.includes(tagButton.value)
            ? state.tags.filter(tag => tag !== tagButton.value)
            : [...state.tags, tagButton.value];
        }
        state.page = 1;
        apply(true);
      });
      form.querySelector('[data-filter-reset-year]')?.addEventListener('click', () => {
        state.year = '';
        state.page = 1;
        apply(true);
      });
      form.querySelector('[data-filter-reset-series]')?.addEventListener('click', () => {
        state.series = '';
        state.page = 1;
        apply(true);
      });
      form.querySelector('[data-filter-reset-tags]')?.addEventListener('click', () => {
        state.tags = [];
        state.match = 'any';
        state.page = 1;
        apply(true);
      });
    });
    sortControl?.addEventListener('click', () => {
      const modes = ['newest', 'oldest', 'title'];
      state.sort = modes[(modes.indexOf(state.sort) + 1) % modes.length];
      state.page = 1;
      apply(true);
    });
    addEventListener('popstate', () => { state = stateFromUrl(); apply(); });

    fetch(forms[0].dataset.postsUrl)
      .then(response => { if (!response.ok) throw new Error('Post index unavailable'); return response.json(); })
      .then(data => { posts = data; status?.remove(); apply(); if (searchInput?.value.trim()) updateSearchResults(); })
      .catch(() => {
        forms.forEach(form => { form.hidden = true; });
        if (sortWrap) sortWrap.hidden = true;
        if (status) status.textContent = 'Post index unavailable. Refresh to try again.';
        else {
          const notice = make('p', 'listing-status', 'Post index unavailable. Refresh to try again.');
          pageRail?.append(notice);
        }
      });
  }

  const lazyImages = [...document.querySelectorAll('img[data-src]')];
  const loadLazyImage = image => {
    const source = image.dataset.src;
    if (!source) return;
    image.loading = 'lazy';
    image.src = source;
    delete image.dataset.src;
    image.classList.remove('lazy');
  };
  if ('IntersectionObserver' in window) {
    const imageObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        loadLazyImage(entry.target);
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '320px 0px' });
    lazyImages.forEach(image => imageObserver.observe(image));
  } else {
    lazyImages.forEach(loadLazyImage);
  }

  const article = document.querySelector('#post-body');
  const progress = document.querySelector('.reading-progress');
  const imageViewer = document.querySelector('.image-viewer');
  if (article && imageViewer) {
    const viewerImage = imageViewer.querySelector('[data-image-viewer-image]');
    const viewerStage = imageViewer.querySelector('[data-image-stage]');
    const position = imageViewer.querySelector('[data-image-position]');
    const zoomValue = imageViewer.querySelector('[data-image-zoom-value]');
    const images = [...article.querySelectorAll('img')];
    let imageIndex = 0;
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;
    let pointers = new Map();
    let pinchStartDistance = 0;
    let pinchStartScale = 1;
    let lastPointer = null;
    let swipeStart = null;

    const paintImage = () => {
      viewerImage.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
      viewerStage.classList.toggle('is-zoomed', scale > 1);
      zoomValue.textContent = `${Math.round(scale * 100)}%`;
    };
    const setScale = value => {
      scale = Math.min(5, Math.max(1, value));
      if (scale === 1) {
        offsetX = 0;
        offsetY = 0;
      }
      paintImage();
    };
    const showImage = index => {
      if (!images.length) return;
      imageIndex = (index + images.length) % images.length;
      const image = images[imageIndex];
      viewerImage.src = image.dataset.src || image.currentSrc || image.src;
      viewerImage.alt = image.alt || '';
      position.textContent = `${imageIndex + 1} / ${images.length}`;
      imageViewer.querySelectorAll('.image-viewer-nav').forEach(button => { button.disabled = images.length < 2; });
      pointers.clear();
      lastPointer = null;
      swipeStart = null;
      setScale(1);
    };
    const openImage = image => {
      imageIndex = images.indexOf(image);
      if (imageIndex < 0) return;
      showImage(imageIndex);
      if (!imageViewer.open) imageViewer.showModal();
    };

    images.forEach(image => {
      image.classList.add('zoomable-image');
      image.tabIndex = 0;
      image.setAttribute('role', 'button');
      image.setAttribute('aria-label', `${image.alt || 'Image'}; open image viewer`);
      image.addEventListener('click', event => {
        if (image.closest('a')) event.preventDefault();
        openImage(image);
      });
      image.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openImage(image);
        }
      });
    });
    imageViewer.querySelector('[data-image-close]')?.addEventListener('click', () => imageViewer.close());
    imageViewer.querySelector('[data-image-prev]')?.addEventListener('click', () => showImage(imageIndex - 1));
    imageViewer.querySelector('[data-image-next]')?.addEventListener('click', () => showImage(imageIndex + 1));
    imageViewer.querySelector('[data-image-zoom-in]')?.addEventListener('click', () => setScale(scale + .25));
    imageViewer.querySelector('[data-image-zoom-out]')?.addEventListener('click', () => setScale(scale - .25));
    imageViewer.querySelector('[data-image-reset]')?.addEventListener('click', () => setScale(1));
    imageViewer.addEventListener('click', event => {
      if (event.target === imageViewer || event.target === viewerStage) imageViewer.close();
    });
    imageViewer.addEventListener('close', () => {
      pointers.clear();
      images[imageIndex]?.focus({ preventScroll: true });
    });
    imageViewer.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft') showImage(imageIndex - 1);
      if (event.key === 'ArrowRight') showImage(imageIndex + 1);
    });

    const pointDistance = (first, second) => Math.hypot(first.x - second.x, first.y - second.y);
    viewerStage.addEventListener('pointerdown', event => {
      if (event.target !== viewerImage) return;
      viewerStage.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) {
        swipeStart = null;
        const [first, second] = [...pointers.values()];
        pinchStartDistance = pointDistance(first, second);
        pinchStartScale = scale;
      } else {
        lastPointer = { x: event.clientX, y: event.clientY };
        swipeStart = scale === 1 ? { x: event.clientX, y: event.clientY, pointerType: event.pointerType } : null;
      }
    });
    viewerStage.addEventListener('pointermove', event => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size >= 2) {
        const [first, second] = [...pointers.values()];
        if (pinchStartDistance > 0) setScale(pinchStartScale * pointDistance(first, second) / pinchStartDistance);
      } else if (scale > 1 && lastPointer) {
        offsetX += event.clientX - lastPointer.x;
        offsetY += event.clientY - lastPointer.y;
        lastPointer = { x: event.clientX, y: event.clientY };
        paintImage();
      }
    });
    const stopPointer = event => {
      const start = swipeStart;
      const deltaX = event.clientX - (start?.x ?? event.clientX);
      const deltaY = event.clientY - (start?.y ?? event.clientY);
      pointers.delete(event.pointerId);
      lastPointer = pointers.size === 1 ? [...pointers.values()][0] : null;
      if (pointers.size < 2) pinchStartDistance = 0;
      swipeStart = null;
      if (start && scale === 1 && Math.abs(deltaX) >= 52 && Math.abs(deltaX) > Math.abs(deltaY) * 1.25) {
        if (deltaX < 0) showImage(imageIndex + 1);
        else showImage(imageIndex - 1);
      }
    };
    viewerStage.addEventListener('pointerup', stopPointer);
    viewerStage.addEventListener('pointercancel', stopPointer);
    viewerStage.addEventListener('lostpointercapture', stopPointer);
    viewerStage.addEventListener('wheel', event => {
      event.preventDefault();
      setScale(scale + (event.deltaY < 0 ? .2 : -.2));
    }, { passive: false });
  }
  const tocArticle = article || document.querySelector('main .prose');
  const headings = tocArticle ? [...tocArticle.querySelectorAll('h1[id], h2[id]')] : [];
  const links = [...document.querySelectorAll('.toc:not(.site-map-toc) a')];
  const expanders = [...document.querySelectorAll('.toc:not(.site-map-toc) [data-toc-expander]')];
  const setExpanded = (button, expanded) => {
    button.setAttribute('aria-expanded', String(expanded));
    button.closest('li')?.classList.toggle('is-expanded', expanded);
    const label = expanded ? button.dataset.labelCollapse : button.dataset.labelExpand;
    if (label) {
      button.setAttribute('aria-label', label);
      button.title = label;
    }
  };
  expanders.forEach(button => button.addEventListener('click', () => {
    const expanded = button.getAttribute('aria-expanded') !== 'true';
    expanders.forEach(other => setExpanded(other, other === button && expanded));
  }));
  if (!links.length || !headings.length) return;
  const headingById = new Map(headings.map(heading => [heading.id, heading]));
  const headingActivationLine = () => {
    const header = document.querySelector('.site-header');
    if (!header || header.classList.contains('is-retracted')) return 0;
    return Math.max(0, header.getBoundingClientRect().bottom);
  };
  let queued = false;
  let programmaticScrollY = null;
  const setActive = active => {
    let activeChapterId = null;
    links.forEach(link => {
      let id = '';
      try { id = decodeURIComponent(link.hash.slice(1)); } catch {}
      const isActive = id === active;
      link.classList.toggle('active', isActive);
      if (isActive) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
      if (isActive) {
        const chapter = link.classList.contains('toc-chapter')
          ? link
          : link.closest('ul')?.parentElement?.querySelector(':scope > .toc-parent-row > .toc-chapter');
        activeChapterId = chapter?.hash.slice(1) || null;
      }
    });
    expanders.forEach(button => {
      const chapter = button.closest('li')?.querySelector(':scope > .toc-parent-row > .toc-chapter');
      setExpanded(button, Boolean(activeChapterId && chapter?.hash.slice(1) === activeChapterId));
    });
  };
  const flashHeading = heading => {
    heading.classList.remove('toc-target-flash');
    void heading.offsetWidth;
    heading.classList.add('toc-target-flash');
    heading.addEventListener('animationend', () => heading.classList.remove('toc-target-flash'), { once: true });
  };
  const update = () => {
    queued = false;
    if (programmaticScrollY !== null && Math.abs(scrollY - programmaticScrollY) <= 1) return;
    programmaticScrollY = null;
    if (progress && tocArticle) {
      const box = tocArticle.getBoundingClientRect();
      const range = Math.max(1, box.height - innerHeight);
      progress.style.transform = `scaleX(${Math.max(0, Math.min(1, -box.top / range))})`;
    }
    const activationLine = headingActivationLine();
    let active = headings[0]?.id;
    for (const heading of headings) {
      if (heading.getBoundingClientRect().top > activationLine) break;
      active = heading.id;
    }
    const documentElement = document.documentElement;
    if (scrollY + innerHeight >= documentElement.scrollHeight - 2) active = headings.at(-1)?.id || active;
    setActive(active);
  };
  links.forEach(link => link.addEventListener('click', event => {
    if (event.defaultPrevented) return;
    let id;
    try { id = decodeURIComponent(link.hash.slice(1)); } catch { return; }
    const heading = headingById.get(id);
    if (!heading) return;
    event.preventDefault();
    closeMenu();
    const activationLine = headingActivationLine();
    const top = Math.max(0, heading.getBoundingClientRect().top + scrollY - activationLine);
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo({ top, behavior: 'instant' });
    root.style.scrollBehavior = previousBehavior;
    programmaticScrollY = scrollY;
    history.pushState(null, '', link.hash);
    setActive(id);
    flashHeading(heading);
  }));
  addEventListener('scroll', () => {
    if (programmaticScrollY !== null) {
      if (Math.abs(scrollY - programmaticScrollY) <= 1) return;
      programmaticScrollY = null;
    }
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });
  update();
})();
