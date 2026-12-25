(async () => {
// Used when the page is opened without the server
let content = {
  "whatsapp": "",
  "businessWhatsApp": "917032554637",
  "businessEmail": "manojpinnika@gmail.com",
  "phone": "",
  "services": [
    {"spot": "Terrace", "name": "Terrace and roof waterproofing", "info": "Cracks and poor slope let rain soak into the ceiling. We seal cracks and apply a waterproof coat."},
    {"spot": "Road", "name": "Road crack sealing and waterproofing", "info": "Water entering cracks weakens the base and leads to potholes. We clean and seal cracks and protect the surface."},
    {"spot": "Wall", "name": "Wall dampness treatment", "info": "Damp walls cause peeling paint and a musty smell. We find the source and treat the wall."}
  ]
};
try {
  const r = await fetch('/api/content');
  if (r.ok) content = await r.json();
} catch {}

const {services: SERVICES} = content;
const phone = content.phone || '7032554637';
const phoneDigits = phone.replace(/\D/g, '');
const BUSINESS_EMAIL = content.businessEmail || 'manojpinnika@gmail.com';
const WHATSAPP = content.businessWhatsApp || content.whatsapp || (phoneDigits.length === 10 ? '91' + phoneDigits : phoneDigits);
const $ = id => document.getElementById(id);
const icons = $('icons').content.children;

// Mobile navigation
const menu = $('site-nav'), menuToggle = $('menuToggle');
function setMenuOpen(open) {
  menu.classList.toggle('open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
}
menuToggle.onclick = () => setMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true');
menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenuOpen(false)));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
    setMenuOpen(false);
    menuToggle.focus();
  }
});

// Populate services, interactive spots, project cards, and enquiry dropdown
SERVICES.forEach((s, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = s.spot;
  b.onclick = () => pick(i);
  $('spots').append(b);

  const card = document.createElement('article');
  card.className = 'service-card';
  const badge = document.createElement('span');
  badge.className = 'card-badge';
  badge.textContent = s.spot;
  const cardTitle = document.createElement('h3');
  cardTitle.textContent = s.name;
  const cardInfo = document.createElement('p');
  cardInfo.textContent = s.info;
  const cardLink = document.createElement('a');
  cardLink.href = '#services';
  cardLink.textContent = 'Explore service →';
  card.append(badge, cardTitle, cardInfo, cardLink);
  $('homeServices').append(card);

  const project = document.createElement('article');
  project.className = 'service-card';
  const pBadge = document.createElement('span');
  pBadge.className = 'card-badge';
  pBadge.textContent = s.spot;
  const projectTitle = document.createElement('h3');
  projectTitle.textContent = s.name;
  const projectInfo = document.createElement('p');
  projectInfo.textContent = s.info;
  const projectLink = document.createElement('a');
  projectLink.href = '#contact';
  projectLink.textContent = 'Discuss this project type →';
  projectLink.onclick = () => $('area').selectedIndex = i;
  project.append(pBadge, projectTitle, projectInfo, projectLink);
  $('projectCards').append(project);

  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = `${icons[i % 3].innerHTML}<div><h2></h2><p></p><a class="btn" href="#contact">Request a quote</a></div>`;
  row.querySelector('h2').textContent = s.name;
  row.querySelector('p').textContent = s.info;
  row.querySelector('a').onclick = () => $('area').selectedIndex = i;
  $('list').append(row);

  $('area').add(new Option(s.name));
});

function pick(i) {
  $('name').textContent = SERVICES[i].name;
  $('info').textContent = SERVICES[i].info;
  [...$('spots').children].forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
}
if (SERVICES.length) pick(0);

// Contact details
['navPhoneNumber','headerPhoneNumber','footerPhoneNumber'].forEach(id => $(id).textContent = phone);
['navPhone','headerPhone','footerPhone'].forEach(id => $(id).href = 'tel:' + phoneDigits);
$('headerPhone').setAttribute('aria-label', 'Call ' + phone);
$('contactPhone').textContent = phone;
$('contactPhone').href = 'tel:' + phoneDigits;
$('contactEmail').textContent = BUSINESS_EMAIL;
$('contactEmail').href = 'mailto:' + BUSINESS_EMAIL;
$('contactWhatsApp').textContent = '+' + WHATSAPP;
$('contactWhatsApp').href = 'https://wa.me/' + WHATSAPP;
$('year').textContent = new Date().getFullYear();
if (WHATSAPP) {
  const link = 'https://wa.me/' + WHATSAPP;
  ['wa','waFooter'].forEach(id => {
    $(id).href = link;
    $(id).target = '_blank';
    $(id).rel = 'noopener';
  });
}

// Protection toggle in interactive scene
$('protect').onclick = e => {
  const on = $('scene').classList.toggle('safe');
  e.target.setAttribute('aria-pressed', String(on));
  e.target.textContent = on ? 'Show leak' : 'Show protection';
};

// Responsive Testimonials Carousel (Mobile: 1, Tablet: 2, Laptop/Desktop: 3)
// Auto-scrolls every 3 seconds with seamless looping
function initTestimonialsCarousel() {
  const carousel = $('testimonialCarousel');
  const track = $('testimonialTrack');
  const dotsWrap = $('testimonialDots');
  const prevBtn = $('testiPrev');
  const nextBtn = $('testiNext');
  if (!carousel || !track || !dotsWrap) return;

  const originalSlides = [...track.querySelectorAll('.testimonial-slide')];
  const total = originalSlides.length;
  if (!total) return;

  // Clone first 3 slides so looping forward on desktop (3 visible) is seamless
  const cloneCount = Math.min(3, total);
  for (let i = 0; i < cloneCount; i++) {
    const clone = originalSlides[i].cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    track.append(clone);
  }

  let index = 0;
  let timer = null;
  let isTransitioning = false;
  const INTERVAL_MS = 3000;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function getPerView() {
    if (window.innerWidth <= 640) return 1;
    if (window.innerWidth <= 1024) return 2;
    return 3;
  }

  // Create pagination dots for each original slide
  dotsWrap.textContent = '';
  const dots = originalSlides.map((_, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'carousel-dot';
    dot.setAttribute('role', 'tab');
    dot.setAttribute('aria-label', `Show testimonial ${i + 1}`);
    dot.setAttribute('aria-selected', String(i === 0));
    dot.onclick = () => {
      goTo(i);
      restartTimer();
    };
    dotsWrap.append(dot);
    return dot;
  });

  function updateDots() {
    const active = ((index % total) + total) % total;
    dots.forEach((dot, i) => dot.setAttribute('aria-selected', String(i === active)));
  }

  function applyTransform(instant = false) {
    const perView = getPerView();
    if (instant) track.classList.add('no-transition');
    else track.classList.remove('no-transition');
    track.style.transform = `translate3d(-${index * (100 / perView)}%, 0, 0)`;
    if (instant) {
      // Force reflow before re-enabling transitions
      void track.offsetWidth;
      track.classList.remove('no-transition');
    }
    updateDots();
  }

  function goTo(newIndex) {
    if (isTransitioning) return;
    index = newIndex;
    if (index < 0) {
      index = total - 1;
      applyTransform(false);
      return;
    }
    isTransitioning = true;
    applyTransform(false);
    // Fallback reset in case transitionend doesn't fire (e.g. hidden tab or reduced motion)
    if (reduceMotion) {
      if (index >= total) {
        index = index % total;
        applyTransform(true);
      }
      isTransitioning = false;
    }
  }

  track.addEventListener('transitionend', () => {
    isTransitioning = false;
    if (index >= total) {
      index = index % total;
      applyTransform(true);
    }
  });

  function stopTimer() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function startTimer() {
    stopTimer();
    if (reduceMotion) return;
    timer = setInterval(() => {
      if (!document.hidden && carousel.closest('.page.on')) {
        goTo(index + 1);
      }
    }, INTERVAL_MS);
  }

  function restartTimer() {
    stopTimer();
    startTimer();
  }

  prevBtn.onclick = () => {
    goTo(index - 1);
    restartTimer();
  };

  nextBtn.onclick = () => {
    goTo(index + 1);
    restartTimer();
  };

  carousel.addEventListener('mouseenter', stopTimer);
  carousel.addEventListener('mouseleave', startTimer);
  carousel.addEventListener('focusin', stopTimer);
  carousel.addEventListener('focusout', startTimer);
  carousel.addEventListener('touchstart', stopTimer, {passive: true});
  carousel.addEventListener('touchend', startTimer, {passive: true});
  carousel.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { goTo(index - 1); restartTimer(); }
    if (e.key === 'ArrowRight') { goTo(index + 1); restartTimer(); }
  });

  window.addEventListener('resize', () => {
    if (index >= total) index = 0;
    applyTransform(true);
  });

  applyTransform(true);
  startTimer();
}

// Client-side hash router
function route() {
  const hash = location.hash.slice(1);
  const homeAnchor = hash === 'home-process' || hash === 'testimonials';
  const name = ['about','services','projects','process','contact'].includes(hash) && !homeAnchor ? hash : 'home';
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('on', p.dataset.page === name));
  const activeHash = homeAnchor ? '#' + hash : '#' + name;
  document.querySelectorAll('nav a').forEach(a => a.hash === activeHash ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
  if (homeAnchor && $(hash)) requestAnimationFrame(() => $(hash).scrollIntoView({block: 'start'}));
  else scrollTo(0, 0);
}
addEventListener('hashchange', route);
route();
initTestimonialsCarousel();

// Enquiry form submission
$('form').onsubmit = async e => {
  e.preventDefault();
  const f = new FormData(e.target), out = $('result');
  const formData = Object.fromEntries(f);
  formData.whatsappConsent = f.get('whatsappConsent') === 'on';
  const msg = `Name: ${formData.who}\nPhone: ${formData.phone}\nEmail: ${formData.email}\nService: ${formData.area}\n${formData.details || ''}`;
  let r;
  try {
    r = await fetch('/api/enquiry', {method:'POST', body: JSON.stringify(formData)});
  } catch (error) {
    out.textContent = 'Could not reach the server. Your enquiry was not submitted. Please try again or contact us directly.';
    return;
  }
  if (!r.ok) {
    out.textContent = r.status === 400 ? 'Please check your details and try again.' : 'Your enquiry could not be submitted. Please try again or contact us directly.';
    return;
  }
  const result = await r.json();
  const notifications = result.notifications || {};
  const pending = Object.entries(notifications).filter(([, status]) => status.status === 'failed' || status.status === 'not_configured');
  const skipped = notifications.customerWhatsApp && notifications.customerWhatsApp.status === 'skipped';
  out.textContent = pending.length
    ? 'Your enquiry was saved, but some notifications need setup or attention: ' + pending.map(([name]) => name).join(', ') + '.'
    : 'Your enquiry was saved and notifications were sent.';
  if (skipped) out.append(document.createTextNode(' Customer WhatsApp updates were skipped because you did not opt in.'));
  if (notifications.businessEmail && notifications.businessEmail.status !== 'accepted') {
    const email = document.createElement('a');
    email.className = 'btn';
    email.href = `mailto:${BUSINESS_EMAIL}?subject=${encodeURIComponent('Waterproofing enquiry from ' + formData.who)}&body=${encodeURIComponent(msg)}`;
    email.textContent = 'Send by email';
    out.append(document.createTextNode(' '), email);
  }
  if (notifications.businessWhatsApp && notifications.businessWhatsApp.status !== 'accepted') {
    const a = document.createElement('a');
    a.className = 'btn';
    a.target = '_blank';
    a.rel = 'noopener';
    a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
    a.textContent = 'Send on WhatsApp';
    out.append(a);
  }
};
})();
