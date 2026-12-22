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
      toggle.title = dark ? '当前：夜间，切换到日间' : '当前：日间，切换到夜间';
      const label = toggle.querySelector('[data-theme-label]');
      if (label) label.textContent = dark ? '夜间' : '日间';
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
    if (!location.hash) window.scrollTo(0, 0);
  });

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
          time.title = `${title} ${value}（UTC）`;
        };
        setDate('[data-assets-date]', metadata.assets_date, '资源最近修改于');
        setDate('[data-myelinated-at]', metadata.myelinated_at, '生成于');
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
            if (meta.childNodes.length) meta.append(' · ');
            meta.append(observation.place_guess);
          }
          if (meta.childNodes.length) details.append(meta);
          link.append(image, details);
          card.append(link);
          item.append(card);
          inatGallery.append(item);
        }
        if (galleryCount) {
          galleryCount.textContent = `${inatGallery.children.length} 条记录`;
          galleryCount.hidden = false;
        }
        if (status) {
          if (inatGallery.children.length) status.remove();
          else status.textContent = '暂无带照片的公开观察。';
        }
      })
      .catch(() => {
        if (status) status.textContent = 'iNaturalist 暂时无法连接，请稍后重试或访问个人主页。';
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
          locations.set(String(observation.id), { latitude, longitude, name: observation.place_guess || 'iNaturalist observation' });
        }
        if (status) status.remove();
        if (!locations.size) {
          inatMap.append(Object.assign(document.createElement('p'), { className: 'inat-map-empty', textContent: '最近 100 条观察中没有可公开显示的坐标地点。' }));
          return;
        }
        const points = [...locations.values()];
        const map = document.createElement('div');
        map.className = 'inat-map-canvas';
        inatMap.setAttribute('aria-label', `显示最近 ${points.length} 条 iNaturalist 观察地点的地图`);
        const mapLayer = document.createElement('div');
        mapLayer.className = 'inat-map-layer';
        const markerLayer = document.createElement('div');
        markerLayer.className = 'inat-map-markers';
        map.append(mapLayer, markerLayer);
        const tileStatus = document.createElement('span');
        tileStatus.className = 'inat-map-status';
        tileStatus.textContent = '正在加载地图瓦片…';
        const credit = document.createElement('small');
        credit.className = 'inat-map-credit';
        credit.innerHTML = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>';
        inatMap.replaceChildren(map, tileStatus, credit);

        const tileSize = 256;
        const minZoom = 1;
        const maxZoom = 7;
        const clampLatitude = latitude => Math.max(-85.05112878, Math.min(85.05112878, latitude));
        const project = (latitude, longitude, level) => {
          const count = 2 ** level;
          const lat = clampLatitude(latitude) * Math.PI / 180;
          return { x: (longitude + 180) / 360 * count * tileSize, y: (1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2 * count * tileSize };
        };
        const meanLatitude = points.reduce((sum, point) => sum + point.latitude, 0) / points.length;
        const longitudeVector = points.reduce((sum, point) => {
          const radians = point.longitude * Math.PI / 180;
          return { x: sum.x + Math.cos(radians), y: sum.y + Math.sin(radians) };
        }, { x: 0, y: 0 });
        let zoom = 2;
        let center = project(meanLatitude, Math.atan2(longitudeVector.y, longitudeVector.x) * 180 / Math.PI, zoom);
        const tileCache = new Map();
        let frame = 0;
        const render = () => {
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(() => {
            const width = map.clientWidth;
            const height = map.clientHeight;
            if (!width || !height) return;
            const count = 2 ** zoom;
            const left = center.x - width / 2;
            const top = center.y - height / 2;
            const firstX = Math.floor(left / tileSize);
            const lastX = Math.floor((left + width) / tileSize);
            const firstY = Math.max(0, Math.floor(top / tileSize));
            const lastY = Math.min(count - 1, Math.floor((top + height) / tileSize));
            const needed = new Set();
            mapLayer.replaceChildren();
            for (let y = firstY; y <= lastY; y++) {
              for (let rawX = firstX; rawX <= lastX; rawX++) {
                const x = ((rawX % count) + count) % count;
                const key = `${zoom}/${x}/${y}`;
                needed.add(key);
                let tile = tileCache.get(key);
                if (!tile) {
                  tile = document.createElement('img');
                  tile.alt = '';
                  tile.draggable = false;
                  tile.src = `https://tile.openstreetmap.org/${key}.png`;
                  tileCache.set(key, tile);
                }
                tile.className = 'inat-map-tile';
                tile.style.left = `${rawX * tileSize - left}px`;
                tile.style.top = `${y * tileSize - top}px`;
                mapLayer.append(tile);
              }
            }
            const markers = [];
            for (const point of points) {
              const location = project(point.latitude, point.longitude, zoom);
              let markerX = location.x - left;
              if (markerX < -width / 2) markerX += count * tileSize;
              if (markerX > width * 1.5) markerX -= count * tileSize;
              const markerY = location.y - top;
              if (markerX < -10 || markerX > width + 10 || markerY < -10 || markerY > height + 10) continue;
              const marker = document.createElement('span');
              marker.className = 'inat-map-marker';
              marker.title = point.name;
              marker.setAttribute('aria-label', point.name);
              marker.style.left = `${markerX}px`;
              marker.style.top = `${markerY}px`;
              markers.push(marker);
            }
            markerLayer.replaceChildren(...markers);
            tileStatus.hidden = [...needed].every(key => tileCache.get(key)?.complete && tileCache.get(key)?.naturalWidth);
          });
        };
        const fitPoints = () => {
          const width = map.clientWidth || 180;
          const height = map.clientHeight || width;
          const projected = points.map(point => project(point.latitude, point.longitude, 0));
          const xs = projected.map(point => point.x).sort((a, b) => a - b);
          let west = 0;
          let spanX = tileSize;
          if (xs.length > 1) {
            let largestGap = -1;
            let gapIndex = 0;
            for (let index = 0; index < xs.length; index++) {
              const next = index === xs.length - 1 ? xs[0] + tileSize : xs[index + 1];
              if (next - xs[index] > largestGap) {
                largestGap = next - xs[index];
                gapIndex = index;
              }
            }
            west = xs[(gapIndex + 1) % xs.length];
            spanX = Math.max(0.0001, tileSize - largestGap);
          }
          const ys = projected.map(point => point.y);
          const spanY = Math.max(.0001, Math.max(...ys) - Math.min(...ys));
          const padding = Math.min(width, height) * 0.14;
          const usableWidth = Math.max(1, width - padding * 2);
          const usableHeight = Math.max(1, height - padding * 2);
          const scale = Math.min(usableWidth / spanX, usableHeight / spanY);
          zoom = Math.max(minZoom, Math.min(7, Math.floor(Math.log2(Math.max(1, scale)))));
          const worldWidth = tileSize * 2 ** zoom;
          const centerX = ((west + spanX / 2) % tileSize + tileSize) % tileSize;
          center = { x: centerX / tileSize * worldWidth, y: ((Math.min(...ys) + Math.max(...ys)) / 2) * 2 ** zoom };
        };
        fitPoints();
        render();
        map.tabIndex = -1;
        new ResizeObserver(render).observe(map);
      })
      .catch(() => {
        if (status) status.textContent = '观察地点暂时无法从 iNaturalist 加载。';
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
  siteMenu?.querySelectorAll('.menu-panel a').forEach(link => link.addEventListener('click', closeMenu));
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
      textContent: pageRail.getAttribute('aria-label') || '本页侧栏',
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
    pager.setAttribute('aria-label', '文章列表分页');
    grid.after(pager);

    const controls = form => ({
      years: [...form.querySelectorAll('[data-filter-year]')],
      matches: [...form.querySelectorAll('[data-filter-match]')],
      topics: [...form.querySelectorAll('[data-filter-topic]')],
    });

    const stateFromUrl = () => {
      const params = new URLSearchParams(location.search);
      return {
        year: params.get('year') || '',
        sort: ['oldest', 'title'].includes(params.get('sort')) ? params.get('sort') : 'newest',
        match: params.get('match') === 'all' ? 'all' : 'any',
        topics: params.getAll('topic'),
        page: Math.max(1, Number(params.get('page')) || 1),
      };
    };

    const syncControls = state => {
      if (sortWrap) sortWrap.hidden = false;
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
        c.years.forEach(button => button.setAttribute('aria-pressed', String(button.value === state.year)));
        c.matches.forEach(button => {
          const isAny = state.match === 'any';
          button.value = state.match;
          button.textContent = isAny ? 'OR' : 'AND';
          const description = isAny ? '主题匹配：任一（OR）' : '主题匹配：全部（AND）';
          button.setAttribute('aria-pressed', String(!isAny));
          button.setAttribute('aria-label', description);
          button.title = description;
        });
        c.topics.forEach(button => button.setAttribute('aria-pressed', String(state.topics.includes(button.value))));
        form.hidden = false;
      }
      updateFacetCounts(state);
    };

    const updateFacetCounts = state => {
      const currentTopicSet = new Set(state.topics);
      const topicMatch = post => {
        if (!currentTopicSet.size) return true;
        const postTopics = new Set((post.categories || []).map(category => category.slug));
        return state.match === 'all'
          ? [...currentTopicSet].every(topic => postTopics.has(topic))
          : [...currentTopicSet].some(topic => postTopics.has(topic));
      };
      for (const form of forms) {
        const c = controls(form);
        for (const button of c.years) {
          const count = posts.filter(post =>
            (!button.value || post.date.startsWith(`${button.value}-`)) && topicMatch(post)
          ).length;
          const countNode = button.querySelector('[data-filter-count]');
          if (countNode) countNode.textContent = String(count);
        }
        for (const button of c.topics) {
          const count = window.archiveFacetCounts.countTopicFacet(posts, state, button.value);
          const countNode = button.querySelector('[data-filter-count]');
          if (countNode) countNode.textContent = String(count);
        }
      }
    };

    const setUrl = state => {
      const params = new URLSearchParams(location.search);
      params.delete('year');
      params.delete('sort');
      params.delete('match');
      params.delete('topic');
      params.delete('page');
      if (state.year) params.set('year', state.year);
      if (state.sort !== 'newest') params.set('sort', state.sort);
      if (state.topics.length) {
        state.topics.forEach(topic => params.append('topic', topic));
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
      const top = make('p', 'post-card-top');
      const time = make('time');
      time.className = 'supplementary-info';
      time.dateTime = post.date;
      time.textContent = formatDate(post.date);
      top.append(time);
      copy.append(top, make('p', 'card-title', post.title));
      if (post.digest) copy.append(make('p', 'post-card-digest', post.digest));
      const tags = make('ul', 'card-categories');
      tags.setAttribute('aria-label', '标签');
      for (const category of post.categories || []) tags.append(make('li', 'category-tag', category.label));
      if (tags.children.length) copy.append(tags);
      link.append(banner, copy);
      article.append(link);
      item.append(article);
      return item;
    };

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
        const topics = (post.categories || []).map(category => category.label || '').join(' ').toLocaleLowerCase();
        const rank = title.startsWith(query) ? 0 : title.includes(query) ? 1 : digest.includes(query) ? 2 : topics.includes(query) ? 3 : 99;
        return { post, rank };
      }).filter(match => match.rank < 99)
        .sort((a, b) => a.rank - b.rank || b.post.date.localeCompare(a.post.date))
        .slice(0, 8);
      if (!matches.length) {
        const empty = make('div', 'archive-search-empty', '没有找到匹配文章');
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
          for (const category of post.categories || []) meta.append(make('span', 'category-tag archive-search-tag', category.label));
          option.append(title, meta);
          searchResults.append(option);
        });
      }
      searchResults.hidden = false;
      searchInput.setAttribute('aria-expanded', 'true');
    };

    const render = (posts, state) => {
      const baseUrl = forms[0].dataset.baseUrl || '';
      const selected = new Set(state.topics);
      const filtered = posts.filter(post => {
        if (state.year && !post.date.startsWith(`${state.year}-`)) return false;
        if (!selected.size) return true;
        const postTopics = new Set((post.categories || []).map(category => category.slug));
        return state.match === 'all'
          ? [...selected].every(topic => postTopics.has(topic))
          : [...selected].some(topic => postTopics.has(topic));
      });
      if (state.sort === 'oldest') filtered.sort((a, b) => a.date.localeCompare(b.date));
      else if (state.sort === 'title') filtered.sort((a, b) => a.title.localeCompare(b.title));
      else filtered.sort((a, b) => b.date.localeCompare(a.date));
      const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
      state.page = Math.min(state.page, pages);
      const shown = filtered.slice((state.page - 1) * pageSize, state.page * pageSize);
      grid.replaceChildren();
      if (shown.length) {
        shown.forEach(post => grid.append(card(post, baseUrl)));
      } else {
        const conditions = [];
        if (state.year) conditions.push(`年份 ${state.year}`);
        if (selected.size) {
          const topicNames = controls(forms[0]).topics
            .filter(button => selected.has(button.value))
            .map(button => button.childNodes[0]?.textContent.trim() || button.textContent.trim());
          const rule = state.match === 'all' ? '全部满足' : '任一满足';
          conditions.push(`主题 ${topicNames.join('、')} (${rule})`);
        }
        const message = conditions.length
          ? `没有符合条件的文章：${conditions.join('；')}`
          : '没有文章';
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
        previous.setAttribute('aria-label', '上一页');
        previous.title = '\u4e0a\u4e00\u9875';
        previous.addEventListener('click', () => changePage(state.page - 1));
        const jump = make('select', 'page-jump');
        jump.setAttribute('aria-label', `当前第${state.page}页，共${pages}页，跳转列表页`);
        jump.setAttribute('aria-label', '跳至列表页');
        for (let page = 1; page <= pages; page++) {
          const option = make('option', '', `第${page}页`);
          option.value = String(page);
          option.selected = page === state.page;
          jump.append(option);
        }
        jump.addEventListener('change', () => changePage(Number(jump.value)));
        const label = make('span', 'pagination-total', `，共${pages}页`);
        const next = make('button', 'nav-arrow');
        const nextIcon = make('span', 'ui-icon');
        nextIcon.setAttribute('aria-hidden', 'true');
        nextIcon.style.setProperty('--icon', `url("${baseUrl}/assets/icons/arrow-right.svg")`);
        next.append(nextIcon);
        next.type = 'button';
        next.disabled = state.page === pages;
        next.setAttribute('aria-label', '下一页');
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

    forms.forEach(form => {
      form.addEventListener('click', event => {
        const target = event.target instanceof Element ? event.target : event.target.parentElement;
        const yearButton = target?.closest('[data-filter-year]');
        const topicButton = target?.closest('[data-filter-topic]');
        const matchButton = target?.closest('[data-filter-match]');
        if (!yearButton && !topicButton && !matchButton) return;
        if (yearButton) state.year = state.year === yearButton.value ? '' : yearButton.value;
        if (matchButton) state.match = state.match === 'any' ? 'all' : 'any';
        if (topicButton) {
          state.topics = state.topics.includes(topicButton.value)
            ? state.topics.filter(topic => topic !== topicButton.value)
            : [...state.topics, topicButton.value];
        }
        state.page = 1;
        apply(true);
      });
      form.querySelector('[data-filter-reset-year]')?.addEventListener('click', () => {
        state.year = '';
        state.page = 1;
        apply(true);
      });
      form.querySelector('[data-filter-reset-topics]')?.addEventListener('click', () => {
        state.topics = [];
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
        if (status) status.textContent = '文章索引暂时无法加载，请稍后重试。';
        else {
          const notice = make('p', 'listing-status', '文章索引暂时无法加载，请稍后重试。');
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
      image.setAttribute('aria-label', `${image.alt || '图片'}，点击放大查看`);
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
      if (event.target === imageViewer) imageViewer.close();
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
        const [first, second] = [...pointers.values()];
        pinchStartDistance = pointDistance(first, second);
        pinchStartScale = scale;
      } else {
        lastPointer = { x: event.clientX, y: event.clientY };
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
      pointers.delete(event.pointerId);
      lastPointer = pointers.size === 1 ? [...pointers.values()][0] : null;
      if (pointers.size < 2) pinchStartDistance = 0;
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
    const activationLine = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) || 72;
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
    let id;
    try { id = decodeURIComponent(link.hash.slice(1)); } catch { return; }
    const heading = headingById.get(id);
    if (!heading) return;
    event.preventDefault();
    const activationLine = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) || 72;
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
