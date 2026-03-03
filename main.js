// main.js — Entry point for Maya Portfolio
// Orchestrates Three.js WebGL hero, GSAP ScrollTrigger, scrub engine, and grid animations.

import { ScrubEngine } from './scrubEngine.js';
import { vertexShader, fragmentShader } from './tunnelShader.js';

// ── Wait for DOM ─────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', init);

function init() {
    const canvas = document.getElementById('hero-canvas');
    const loader = document.getElementById('loader');
    const loaderBar = document.getElementById('loader-bar');
    const loaderPercent = document.getElementById('loader-percent');
    const header = document.getElementById('site-header');

    // ─────────────────────────────────────────────────────────────────────────────
    // 1. Three.js Setup
    // ─────────────────────────────────────────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x0B0B0D, 1);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 1;

    // Full-screen quad — simple plane that fills the NDC square
    const geo = new THREE.PlaneGeometry(2, 2);

    // Shader material (uniforms initialised safe defaults)
    const uniforms = {
        uTexture: { value: new THREE.Texture() },
        uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
        uImageResolution: { value: new THREE.Vector2(1, 1) },
        uProgress: { value: 0.0 },
        uZoom: { value: 1.0 },
        uFocalPoint: { value: new THREE.Vector2(0.5, 0.51) }, // face-centre
    };

    const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
    });

    const mesh = new THREE.Mesh(geo, material);
    scene.add(mesh);

    // ─────────────────────────────────────────────────────────────────────────────
    // 2. Resize handler
    // ─────────────────────────────────────────────────────────────────────────────
    function onResize() {
        renderer.setSize(window.innerWidth, window.innerHeight);
        uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
    }
    window.addEventListener('resize', onResize);

    // ─────────────────────────────────────────────────────────────────────────────
    // 3. Animation loop
    // ─────────────────────────────────────────────────────────────────────────────
    let raf;
    function render() {
        raf = requestAnimationFrame(render);
        renderer.render(scene, camera);
    }

    // ─────────────────────────────────────────────────────────────────────────────
    // 4. ScrubEngine — preload 152 frames
    // ─────────────────────────────────────────────────────────────────────────────
    let siteBooted = false;

    function bootSite() {
        if (siteBooted) return;
        siteBooted = true;
        // Hide loader with a smooth fade
        if (loader) loader.classList.add('hidden');
        // Wire up GSAP + IntersectionObserver animations
        // (render loop is always started by onFirstFrame before bootSite is called)
        setupScrollTrigger();
        setupGridAnimations();
        setupHeaderScroll();
    }

    const engine = new ScrubEngine({
        material,
        totalFrames: 152,   // frame_000 … frame_151

        onProgress(ratio) {
            const pct = Math.round(ratio * 100);
            if (loaderBar) loaderBar.style.width = `${pct}%`;
            if (loaderPercent) loaderPercent.textContent = `${pct}%`;
        },

        // Fires the instant frame 0 is applied to the shader
        onFirstFrame() {
            render();                                   // start the WebGL loop
            requestAnimationFrame(() => bootSite());    // hide loader next frame
        },

        // All 152 frames done — nothing extra needed
        onReady() { },
    });

    engine.preload();

    // Hard fallback: if frames never arrive, boot after 1.5 s
    setTimeout(() => {
        if (!siteBooted) {
            render();          // start loop even if canvas is blank
            bootSite();
        }
    }, 1500);

    // ─────────────────────────────────────────────────────────────────────────────
    // 5. GSAP ScrollTrigger — pin hero and scrub frames
    // ─────────────────────────────────────────────────────────────────────────────
    function setupScrollTrigger() {
        gsap.registerPlugin(ScrollTrigger);

        // Hero pin — lasts 200% of viewport height so the 152-frame zoom feels
        // cinematic and unhurried. scrub:1.5 adds a small lag for smoothness.
        ScrollTrigger.create({
            trigger: '#hero',
            start: 'top top',
            end: '+=200%',
            pin: true,
            pinSpacing: true,
            scrub: 1.5,
            onUpdate(self) {
                const p = self.progress;

                // Update shader uniforms
                uniforms.uProgress.value = p;
                uniforms.uZoom.value = 1 + p * 0.35;

                // tell ScrubEngine which frame to show
                engine.update(p);
            },
        });

        // Parallax on hero text block
        // Text fades out over the first ~40% of the pin so the full zoom
        // sequence is unobstructed for the rest of the scroll.
        gsap.to('.hero-text-block', {
            yPercent: -30,
            opacity: 0,
            ease: 'none',
            scrollTrigger: {
                trigger: '#hero',
                start: 'top top',
                end: '+=40%',
                scrub: true,
            },
        });

        gsap.to('.hero-services', {
            yPercent: -20,
            opacity: 0,
            ease: 'none',
            scrollTrigger: {
                trigger: '#hero',
                start: 'top top',
                end: '+=35%',
                scrub: true,
            },
        });

        gsap.to('.hero-top-badge', {
            y: -20,
            opacity: 0,
            ease: 'none',
            scrollTrigger: {
                trigger: '#hero',
                start: 'top top',
                end: '+=20%',
                scrub: true,
            },
        });
    }

    // ─────────────────────────────────────────────────────────────────────────────
    // 6. Work grid — staggered fade-in on scroll via IntersectionObserver
    // ─────────────────────────────────────────────────────────────────────────────
    function setupGridAnimations() {
        const cards = document.querySelectorAll('.project-card');

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        const el = entry.target;
                        const index = parseInt(el.dataset.index ?? '0', 10);
                        const delay = index * 120; // stagger ms
                        setTimeout(() => el.classList.add('visible'), delay);
                        observer.unobserve(el);
                    }
                });
            },
            { threshold: 0.12 }
        );

        cards.forEach(c => observer.observe(c));

        // Work header entrance
        const workHeader = document.querySelector('.work-header');
        if (workHeader) {
            workHeader.style.opacity = '0';
            workHeader.style.transform = 'translateY(30px)';
            workHeader.style.transition = 'opacity 0.9s cubic-bezier(0.19,1,0.22,1), transform 0.9s cubic-bezier(0.19,1,0.22,1)';

            const headerObs = new IntersectionObserver((entries) => {
                if (entries[0].isIntersecting) {
                    workHeader.style.opacity = '1';
                    workHeader.style.transform = 'translateY(0)';
                    headerObs.disconnect();
                }
            }, { threshold: 0.2 });
            headerObs.observe(workHeader);
        }

        // About section stagger
        const aboutEls = document.querySelectorAll('.about-tagline, .about-bio, .about-stats');
        aboutEls.forEach((el, i) => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(24px)';
            el.style.transition = `opacity 0.8s ${0.1 + i * 0.12}s cubic-bezier(0.19,1,0.22,1), transform 0.8s ${0.1 + i * 0.12}s cubic-bezier(0.19,1,0.22,1)`;

            const aObs = new IntersectionObserver((entries) => {
                if (entries[0].isIntersecting) {
                    el.style.opacity = '1';
                    el.style.transform = 'translateY(0)';
                    aObs.disconnect();
                }
            }, { threshold: 0.15 });
            aObs.observe(el);
        });
    }

    // ─────────────────────────────────────────────────────────────────────────────
    // 7. Header scroll state
    // ─────────────────────────────────────────────────────────────────────────────
    function setupHeaderScroll() {
        const toggle = () => {
            header.classList.toggle('scrolled', window.scrollY > 50);
        };
        toggle();
        window.addEventListener('scroll', toggle, { passive: true });
    }

    // ─────────────────────────────────────────────────────────────────────────────
    // 8. Cleanup
    // ─────────────────────────────────────────────────────────────────────────────
    window.addEventListener('beforeunload', () => {
        engine.dispose();
        if (raf) cancelAnimationFrame(raf);
        renderer.dispose();
    });
}
