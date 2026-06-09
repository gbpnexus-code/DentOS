/* ========================================
   DentOS — Dental Practice Website Templates
   JavaScript — Navigation, Forms, Scroll Effects
   ======================================== */

document.addEventListener('DOMContentLoaded', function () {

  // ===================================================================
  // 1. MOBILE MENU TOGGLE
  // ===================================================================
  const menuToggle = document.getElementById('menuToggle');
  const mainNav   = document.getElementById('mainNav');
  const overlay   = document.getElementById('menuOverlay');

  if (menuToggle && mainNav) {
    function toggleMenu() {
      mainNav.classList.toggle('open');
      if (overlay) overlay.classList.toggle('show');
      document.body.style.overflow = mainNav.classList.contains('open') ? 'hidden' : '';
    }

    function closeMenu() {
      mainNav.classList.remove('open');
      if (overlay) overlay.classList.remove('show');
      document.body.style.overflow = '';
    }

    menuToggle.addEventListener('click', toggleMenu);
    if (overlay) overlay.addEventListener('click', closeMenu);

    // Close menu when any nav link is clicked (on mobile)
    mainNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });

    // Close menu on escape key
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && mainNav.classList.contains('open')) {
        closeMenu();
      }
    });
  }

  // ===================================================================
  // 2. HEADER SCROLL EFFECT
  // ===================================================================
  const header = document.getElementById('header');
  if (header) {
    window.addEventListener('scroll', function () {
      header.classList.toggle('scrolled', window.scrollY > 10);
    }, { passive: true });
  }

  // ===================================================================
  // 3. ACTIVE NAV LINK HIGHLIGHTING
  // ===================================================================
  const currentPath = window.location.pathname.split('/').pop() || 'index.html';
  const navLinks = document.querySelectorAll('.nav a:not(.btn)');
  navLinks.forEach(function (link) {
    const href = link.getAttribute('href');
    if (href === currentPath) {
      link.classList.add('active');
    }
  });

  // ===================================================================
  // 4. CONTACT FORM HANDLING
  // ===================================================================
  const contactForm = document.getElementById('contactForm');
  const formSuccess = document.getElementById('formSuccess');

  if (contactForm) {
    contactForm.addEventListener('submit', function (e) {
      e.preventDefault();

      // Simple validation
      const name  = document.getElementById('name');
      const email = document.getElementById('email');
      let valid = true;

      // Reset previous error states
      contactForm.querySelectorAll('.form-group input, .form-group textarea, .form-group select').forEach(function (el) {
        el.style.borderColor = '';
      });

      if (!name.value.trim()) {
        name.style.borderColor = 'var(--color-error)';
        valid = false;
      }

      if (!email.value.trim() || !email.value.includes('@')) {
        email.style.borderColor = 'var(--color-error)';
        valid = false;
      }

      if (!valid) {
        // Focus first invalid field
        const firstInvalid = contactForm.querySelector('[style*="border-color: var(--color-error)"]');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      // Simulate form submission (in production, POST to backend)
      const submitBtn = contactForm.querySelector('button[type="submit"]');
      const originalText = submitBtn.textContent;
      submitBtn.textContent = 'Sending...';
      submitBtn.disabled = true;

      // Simulate network request
      setTimeout(function () {
        contactForm.reset();
        contactForm.style.display = 'none';
        if (formSuccess) {
          formSuccess.classList.add('show');
        }
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
      }, 1200);
    });
  }

  // ===================================================================
  // 5. SMOOTH SCROLL FOR ANCHOR LINKS
  // ===================================================================
  document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;
      const target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        const headerOffset = 90;
        const elementPosition = target.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
        window.scrollTo({
          top: offsetPosition,
          behavior: 'smooth'
        });
      }
    });
  });

  // ===================================================================
  // 6. FADE-IN ON SCROLL (Intersection Observer)
  // ===================================================================
  const fadeElements = document.querySelectorAll('.fade-in');

  if (fadeElements.length > 0 && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.15,
      rootMargin: '0px 0px -50px 0px'
    });

    fadeElements.forEach(function (el) {
      observer.observe(el);
    });
  }

  // ===================================================================
  // 7. PHONE NUMBER FORMATTING
  // ===================================================================
  const phoneInput = document.getElementById('phone');
  if (phoneInput) {
    phoneInput.addEventListener('input', function () {
      let value = this.value.replace(/\D/g, '');
      if (value.length > 10) value = value.slice(0, 10);
      if (value.length > 6) {
        this.value = '(' + value.slice(0, 3) + ') ' + value.slice(3, 6) + '-' + value.slice(6);
      } else if (value.length > 3) {
        this.value = '(' + value.slice(0, 3) + ') ' + value.slice(3);
      } else if (value.length > 0) {
        this.value = value;
      }
    });
  }

  // ===================================================================
  // 8. CURRENT YEAR IN FOOTER
  // ===================================================================
  const yearSpans = document.querySelectorAll('.footer-bottom span:first-child');
  yearSpans.forEach(function (span) {
    span.textContent = span.textContent.replace('2025', new Date().getFullYear());
  });

});