/**
 * Widesolution Seasonal Events & Celebrations Widget
 * Zero-dependency plug-and-play script for any website.
 * Supports automatic Gregorian & Islamic (Umm al-Qura) calendar detection.
 */
(function (global) {
  'use strict';

  const DEFAULT_CONFIG = {
    lang: 'auto', // 'ar', 'en', or 'auto' (reads <html lang>)
    enableEffects: true,
    enableBanner: true,
    bannerPosition: 'bottom', // 'top' or 'bottom'
    intensity: 'medium', // 'low', 'medium', 'high'
    defaultDurationDays: 7, // 7 (week) or 30 (month)
    forceEvent: null, // Set to event id to preview (e.g., 'new_year', 'uae_national_day', 'ramadan')
    customEvents: [], // Add your own custom events
    eventsOverrides: {} // Override durationDays or enabled per event id
  };

  // Built-in UAE, Islamic (Hijri), and International Events
  const BUILTIN_EVENTS = [
    {
      id: 'new_year',
      calendar: 'gregorian',
      month: 12,
      day: 25, // Starts Dec 25 (or Dec 20) through early Jan
      durationDays: 14,
      effect: 'snow_gifts',
      theme: { bg: '#0f2749', accent: '#38bdf8', text: '#ffffff' },
      title: {
        ar: 'كل عام وأنتم بخير بمناسبة العام الميلادي الجديد ❄️🎁',
        en: 'Happy New Year! Wishing you joy and prosperity ❄️🎁'
      }
    },
    {
      id: 'uae_national_day',
      calendar: 'gregorian',
      month: 11,
      day: 28,
      durationDays: 7, // Nov 28 - Dec 4 (covers Dec 2 Eid Al Etihad)
      effect: 'uae_confetti',
      theme: { bg: '#00732f', accent: '#ef4444', text: '#ffffff' },
      title: {
        ar: 'دام عزك يا وطن — كل عام والإمارات بخير بمناسبة عيد الاتحاد 🇦🇪',
        en: 'Happy UAE National Day (Eid Al Etihad) 🇦🇪'
      }
    },
    {
      id: 'uae_flag_day',
      calendar: 'gregorian',
      month: 11,
      day: 1,
      durationDays: 5, // Covers Nov 3
      effect: 'uae_confetti',
      theme: { bg: '#111827', accent: '#00732f', text: '#ffffff' },
      title: {
        ar: 'يوم العلم الإماراتي — علمنا رمز وحدتنا وفخرنا 🇦🇪',
        en: 'UAE Flag Day — Proudly United 🇦🇪'
      }
    },
    {
      id: 'ramadan',
      calendar: 'hijri',
      month: 9,
      day: 1,
      durationDays: 30, // Full month of Ramadan
      effect: 'ramadan_lanterns',
      theme: { bg: '#1e1b4b', accent: '#f59e0b', text: '#fef3c7' },
      title: {
        ar: 'رمضان مبارك — تقبل الله منا ومنكم صالح الأعمال 🌙✨',
        en: 'Ramadan Mubarak — Wishing you a blessed month 🌙✨'
      }
    },
    {
      id: 'eid_al_fitr',
      calendar: 'hijri',
      month: 10,
      day: 1,
      durationDays: 7,
      effect: 'gold_sparkles',
      theme: { bg: '#064e3b', accent: '#fbbf24', text: '#ffffff' },
      title: {
        ar: 'عيد فطر مبارك — كل عام وأنتم بخير ✨🎉',
        en: 'Eid Al-Fitr Mubarak! ✨🎉'
      }
    },
    {
      id: 'eid_al_adha',
      calendar: 'hijri',
      month: 12,
      day: 9,
      durationDays: 7,
      effect: 'gold_sparkles',
      theme: { bg: '#064e3b', accent: '#fbbf24', text: '#ffffff' },
      title: {
        ar: 'عيد أضحى مبارك — عساكم من عواده ✨🌙',
        en: 'Eid Al-Adha Mubarak! ✨🌙'
      }
    },
    {
      id: 'hijri_new_year',
      calendar: 'hijri',
      month: 1,
      day: 1,
      durationDays: 7,
      effect: 'gold_sparkles',
      theme: { bg: '#0f172a', accent: '#eab308', text: '#fef9c3' },
      title: {
        ar: 'عام هجري سعيد — كل عام وأنتم إلى الله أقرب 🌙',
        en: 'Happy Islamic New Year! 🌙'
      }
    },
    {
      id: 'mawlid',
      calendar: 'hijri',
      month: 3,
      day: 12,
      durationDays: 3,
      effect: 'gold_sparkles',
      theme: { bg: '#065f46', accent: '#fcd34d', text: '#ffffff' },
      title: {
        ar: 'ذكرى المولد النبوي الشريف — عليه أفضل الصلاة والسلام ✨',
        en: 'Blessed Mawlid Al-Nabi ✨'
      }
    }
  ];

  // Get Hijri (Umm al-Qura) date parts for a given JS Date
  function getHijriParts(date) {
    try {
      const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric'
      });
      const parts = fmt.formatToParts(date);
      const map = {};
      parts.forEach(p => {
        if (p.type !== 'literal') map[p.type] = parseInt(p.value, 10);
      });
      return { year: map.year, month: map.month, day: map.day };
    } catch (e) {
      return null;
    }
  }

  // Check if today falls within [startDate, startDate + durationDays)
  function isEventActiveToday(ev, today, defaultDuration) {
    const duration = ev.durationDays || defaultDuration || 7;

    if (ev.calendar === 'gregorian') {
      const y = today.getFullYear();
      // Check both current year and previous year (for events spanning Dec -> Jan)
      for (const year of [y, y - 1]) {
        const start = new Date(year, ev.month - 1, ev.day, 0, 0, 0);
        const end = new Date(start.getTime() + duration * 86400000);
        if (today >= start && today < end) return true;
      }
      return false;
    }

    if (ev.calendar === 'hijri') {
      // Walk back up to `duration` days to see if any day in the window was the Hijri start date
      for (let offset = 0; offset < duration; offset++) {
        const checkDate = new Date(today.getTime() - offset * 86400000);
        const h = getHijriParts(checkDate);
        if (h && h.month === ev.month && h.day === ev.day) {
          return true;
        }
      }
      return false;
    }

    return false;
  }

  function detectLang(config) {
    if (config.lang && config.lang !== 'auto') return config.lang;
    const htmlLang = (document.documentElement.lang || '').toLowerCase();
    return htmlLang.startsWith('en') ? 'en' : 'ar';
  }

  // Particle Canvas Engine
  let animationId = null;
  let canvasEl = null;

  function stopEffects() {
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
    if (canvasEl && canvasEl.parentNode) {
      canvasEl.parentNode.removeChild(canvasEl);
      canvasEl = null;
    }
  }

  function startEffects(effectType, intensity) {
    stopEffects();
    if (!effectType || effectType === 'none') return;

    canvasEl = document.createElement('canvas');
    canvasEl.id = 'ws-seasonal-canvas';
    Object.assign(canvasEl.style, {
      position: 'fixed',
      top: '0',
      left: '0',
      width: '100vw',
      height: '100vh',
      pointerEvents: 'none',
      zIndex: '99998'
    });
    document.body.appendChild(canvasEl);

    const ctx = canvasEl.getContext('2d');
    let width = (canvasEl.width = window.innerWidth);
    let height = (canvasEl.height = window.innerHeight);

    const onResize = () => {
      if (!canvasEl) return;
      width = canvasEl.width = window.innerWidth;
      height = canvasEl.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const countMap = { low: 28, medium: 55, high: 95 };
    const count = countMap[intensity] || 55;

    const uaeColors = ['#EF4444', '#00732F', '#FFFFFF', '#111827'];
    const goldColors = ['#FBBF24', '#FDE68A', '#F59E0B', '#FFFFFF'];

    const particles = Array.from({ length: count }, (_, i) => {
      let kind = 'circle';
      let color = '#ffffff';
      if (effectType === 'snow_gifts') {
        kind = i % 9 === 0 ? 'gift' : 'snow';
        color = '#ffffff';
      } else if (effectType === 'uae_confetti') {
        kind = 'ribbon';
        color = uaeColors[i % uaeColors.length];
      } else if (effectType === 'ramadan_lanterns') {
        kind = i % 6 === 0 ? 'crescent' : 'star';
        color = goldColors[i % goldColors.length];
      } else if (effectType === 'gold_sparkles') {
        kind = i % 3 === 0 ? 'star' : 'circle';
        color = goldColors[i % goldColors.length];
      }

      return {
        x: Math.random() * width,
        y: Math.random() * height,
        size: kind === 'gift' ? 16 : kind === 'crescent' ? 14 : Math.random() * 5 + 3,
        speedY: Math.random() * 1.4 + 0.6,
        speedX: Math.random() * 0.8 - 0.4,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.04,
        opacity: Math.random() * 0.5 + 0.45,
        kind,
        color
      };
    });

    function drawParticle(p) {
      ctx.save();
      ctx.globalAlpha = p.opacity;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);

      if (p.kind === 'snow' || p.kind === 'circle') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ribbon') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8);
      } else if (p.kind === 'gift') {
        ctx.font = `${p.size}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎁', 0, 0);
      } else if (p.kind === 'crescent') {
        ctx.font = `${p.size}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🌙', 0, 0);
      } else if (p.kind === 'star') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          ctx.lineTo(Math.cos(((18 + i * 72) / 180) * Math.PI) * p.size, -Math.sin(((18 + i * 72) / 180) * Math.PI) * p.size);
          ctx.lineTo(Math.cos(((54 + i * 72) / 180) * Math.PI) * (p.size * 0.45), -Math.sin(((54 + i * 72) / 180) * Math.PI) * (p.size * 0.45));
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    function loop() {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.y += p.speedY;
        p.x += p.speedX + Math.sin(p.y * 0.01) * 0.3;
        p.angle += p.spin;
        if (p.y > height + 20) {
          p.y = -20;
          p.x = Math.random() * width;
        }
        if (p.x > width + 20) p.x = -20;
        if (p.x < -20) p.x = width + 20;
        drawParticle(p);
      }
      animationId = requestAnimationFrame(loop);
    }

    loop();
  }

  // Banner UI
  let bannerEl = null;

  function removeBanner() {
    if (bannerEl && bannerEl.parentNode) {
      bannerEl.parentNode.removeChild(bannerEl);
      bannerEl = null;
    }
  }

  function showBanner(ev, lang, position) {
    removeBanner();
    const dismissKey = `ws_seasonal_dismissed_${ev.id}`;
    if (sessionStorage.getItem(dismissKey) === '1' && !global.__wsForcePreview) return;

    bannerEl = document.createElement('div');
    bannerEl.id = 'ws-seasonal-banner';
    const isTop = position === 'top';
    Object.assign(bannerEl.style, {
      position: 'fixed',
      [isTop ? 'top' : 'bottom']: '16px',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: '99999',
      background: ev.theme?.bg || '#0f172a',
      color: ev.theme?.text || '#ffffff',
      border: `2px solid ${ev.theme?.accent || '#38bdf8'}`,
      borderRadius: '999px',
      padding: '10px 20px',
      display: 'flex',
      alignItems: 'center',
      gap: '14px',
      boxShadow: '0 12px 32px rgba(0, 0, 0, 0.25)',
      fontFamily: 'system-ui, -apple-system, Cairo, sans-serif',
      fontSize: '14px',
      fontWeight: '700',
      maxWidth: '92vw',
      direction: lang === 'ar' ? 'rtl' : 'ltr'
    });

    const textSpan = document.createElement('span');
    textSpan.textContent = (ev.title && (ev.title[lang] || ev.title.ar || ev.title.en)) || '';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Close');
    Object.assign(closeBtn.style, {
      background: 'rgba(255,255,255,0.16)',
      color: '#ffffff',
      border: 'none',
      borderRadius: '50%',
      width: '24px',
      height: '24px',
      cursor: 'pointer',
      fontSize: '12px',
      flexShrink: '0'
    });
    closeBtn.addEventListener('click', () => {
      sessionStorage.setItem(dismissKey, '1');
      removeBanner();
    });

    bannerEl.appendChild(textSpan);
    bannerEl.appendChild(closeBtn);
    document.body.appendChild(bannerEl);
  }

  function init(userConfig) {
    const config = Object.assign({}, DEFAULT_CONFIG, global.SeasonalEventsConfig || {}, userConfig || {});
    const overrides = config.eventsOverrides || {};
    const allEvents = [...BUILTIN_EVENTS, ...(config.customEvents || [])].map(ev => {
      const ov = overrides[ev.id] || {};
      return Object.assign({}, ev, ov);
    });

    let activeEvent = null;
    if (config.forceEvent) {
      global.__wsForcePreview = true;
      activeEvent = allEvents.find(e => e.id === config.forceEvent) || null;
    } else {
      global.__wsForcePreview = false;
      const today = new Date();
      activeEvent = allEvents.find(e => e.enabled !== false && isEventActiveToday(e, today, config.defaultDurationDays)) || null;
    }

    if (!activeEvent) {
      stopEffects();
      removeBanner();
      return null;
    }

    const lang = detectLang(config);
    if (config.enableEffects) {
      startEffects(activeEvent.effect, config.intensity);
    } else {
      stopEffects();
    }

    if (config.enableBanner) {
      showBanner(activeEvent, lang, config.bannerPosition);
    } else {
      removeBanner();
    }

    return activeEvent;
  }

  global.SeasonalEvents = {
    init,
    stop: () => {
      stopEffects();
      removeBanner();
    },
    getEvents: () => BUILTIN_EVENTS,
    getHijriDate: () => getHijriParts(new Date())
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => init());
  } else {
    init();
  }
})(window);
